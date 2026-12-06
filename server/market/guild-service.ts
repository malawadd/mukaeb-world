import type { GuildCommand } from '../../src/market/guildProtocol';
import type { MarketHex, MarketMode, MarketResponse } from '../../src/market/protocol';
import { OperationPending, ProviderFailure } from '../integrations/provider';
import type { OperationStore } from '../integrations/store';
import { draftGuildMandate } from './guild-agent';
import { emptyMandate } from './guild-book';
import { guildChainConfig } from './guild-chain';
import { buyGuildFreightQuote, practiceFreightQuote } from './guild-freight';
import { GuildLicenseLive } from './guild-license-live';
import { GuildGoalRunner } from './guild-goal-runner';
import { runLiveGuildGoal } from './guild-goal-live';
import { controlGuildGoal, isGuildGoalCommand, proposeGuildGoal } from './guild-goals';
import { guildMigrationPitch, migrateLegacyGuildShop } from './guild-migration';
import { guildWalletReceipt, writeGuildSettlement } from './guild-operations';
import { GuildOrdersLive } from './guild-orders-live';
import { executeGuildAction, readGuild } from './guild-runtime';
import { postGuildSalePlan, previewGuildOrder, proposeGuildSale } from './guild-sale';
import { GuildTreasury } from './guild-treasury';
import type { MarketStore } from './store';

type Reply = Omit<MarketResponse, 'state'>;

export class GuildService {
  readonly #license: GuildLicenseLive;
  readonly #orders: GuildOrdersLive;
  readonly #treasury: GuildTreasury;
  readonly #goals: GuildGoalRunner;
  #refreshing = new Map<string, number>();

  constructor(readonly store: MarketStore, readonly journal: OperationStore, readonly options: { testnet: boolean; origin: string }) {
    this.#license = new GuildLicenseLive(store, journal);
    this.#orders = new GuildOrdersLive(store, journal);
    this.#treasury = new GuildTreasury(store);
    this.#goals = new GuildGoalRunner(store, {
      enabled: () => options.testnet && Boolean(guildChainConfig()),
      sync: async (owner) => {
        await this.#orders.reconcile(owner);
        await this.#treasury.sync(owner);
      },
      execute: (owner, action, expiresAt) => runLiveGuildGoal(store, journal, owner, action, () => action.type === 'fill'
        ? this.#orders.fill(owner, action) : this.#orders.bid(owner, action, expiresAt)),
    });
  }

  startGoalWorker() { return this.#goals.start(); }

  snapshot(owner: string, mode: MarketMode) {
    const state = this.store.change(mode, (book) => readGuild(book, mode, owner));
    state.live = mode === 'testnet' && this.options.testnet && Boolean(guildChainConfig());
    if (mode === 'testnet' && !state.live) state.reason = 'The Guild registrar and ENS issuer are awaiting Sepolia setup.';
    return state;
  }

  refresh(owner: string, recoverLegacy: () => Promise<void>) {
    const now = Date.now();
    if (!guildChainConfig() || (this.#refreshing.get(owner) ?? 0) > now) return;
    this.#refreshing.set(owner, now + 10_000);
    void Promise.allSettled([this.#treasury.sync(owner), this.#orders.reconcile(owner), recoverLegacy()]).finally(() => {
      const cutoff = Date.now() - 10_000;
      for (const [key, until] of this.#refreshing) if (until < cutoff) this.#refreshing.delete(key);
    });
  }

  async command(mode: MarketMode, owner: string, action: GuildCommand): Promise<Reply> {
    if (action.type === 'preview-order') return this.store.change(mode, (book) => ({ guildOrderPreview: previewGuildOrder(book, mode, owner, action) }));
    if (isGuildGoalCommand(action)) {
      if (action.type === 'propose-goal') return proposeGuildGoal(this.store, mode, owner, action);
      return this.store.change(mode, (book) => controlGuildGoal(book, mode, owner, action));
    }
    if (action.type === 'propose-sale') return this.store.change(mode, (book) => proposeGuildSale(book, mode, owner, action));
    if (action.type === 'post-sale-plan') return this.store.change(mode, (book) => postGuildSalePlan(book, mode, owner, action.id));
    if (action.type === 'draft') {
      const shop = this.snapshot(owner, mode).own;
      return draftGuildMandate(shop?.mandate ?? emptyMandate(), action.message);
    }
    if (action.type === 'freight-quote') {
      const quote = mode === 'testnet' ? await buyGuildFreightQuote(this.store, owner, action.id, this.options.origin)
        : this.store.change(mode, (book) => practiceFreightQuote(book, owner, action.id));
      return { message: quote.estimate };
    }
    if (mode === 'fixture' || action.type === 'freight' || action.type === 'deposit' || action.type === 'list') {
      return this.store.change(mode, (book) => ({ message: executeGuildAction(book, mode, owner, action) }));
    }
    switch (action.type) {
      case 'license': return { settlement: await this.#license.buy(owner, action) };
      case 'migrate': return { settlement: await migrateLegacyGuildShop(this.store, this.journal, owner, action.id, action.pitch) };
      case 'registration': {
        const pitch = guildMigrationPitch(this.store, owner, action.id);
        return { settlement: pitch === null ? await this.#license.resume(owner, action.id)
          : await migrateLegacyGuildShop(this.store, this.journal, owner, action.id, pitch) };
      }
      case 'refund': return { settlement: await this.#license.refund(owner, action.id) };
      case 'fund':
      case 'withdraw':
      case 'mandate': return { settlement: await this.#treasury.prepare(owner, action) };
      case 'bid': return { settlement: await this.#orders.bid(owner, action) };
      case 'cancel': return { settlement: await this.#orders.cancel(owner, action) };
      case 'fill': return { settlement: await this.#orders.fill(owner, action) };
      case 'agent': return this.agent(owner, action.id);
    }
  }

  private async agent(owner: string, id: string): Promise<Reply> {
    await this.#treasury.sync(owner);
    const result = await this.#orders.agent(owner, id);
    return { message: result };
  }

  async receipt(owner: string, id: string, hash: MarketHex) {
    const prior = this.store.change('testnet', (book) => book.operations[id]);
    if (prior?.owner === owner && prior.settlement.status === 'confirmed') return prior.settlement;
    const { ticket, result } = await guildWalletReceipt(this.store, owner, id, hash);
    if (!result) return writeGuildSettlement(this.store, owner, id, {
      status: 'pending', hash, message: 'The Guild is waiting for the Sepolia receipt.',
    });
    const action = ticket.action;
    switch (action.type) {
      case 'license':
        try { return await this.#license.resume(owner, id, undefined, hash); }
        catch (error) {
          if (!(error instanceof OperationPending) && !(error instanceof ProviderFailure && error.status === 'blocked')) throw error;
          const recorded = this.store.change('testnet', (book) => book.operations[id]?.settlement.receipts);
          return writeGuildSettlement(this.store, owner, id, { status: 'pending', hash, message: error.message, receipts: recorded });
        }
      case 'refund': return this.#license.completeRefund(owner, action.licenseId, id, result.receipt);
      case 'mandate':
      case 'withdraw':
      case 'fund': return this.#treasury.complete(owner, action, result.receipt);
      case 'fill': return this.#orders.receipt(owner, id, hash);
    }
  }
}
