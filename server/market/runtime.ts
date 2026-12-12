import { isAddress, formatUnits } from 'viem';
import { marketDefinition, type MarketCommand, type MarketHex, type MarketMode, type MarketResponse } from '../../src/market/protocol';
import type { OperationStore } from '../integrations/store';
import { bankBalances, bankReadiness } from './bank';
import { assignClerk, claimStall, deliver, listItem, MarketError, offerSale, snapshot } from './book';
import { MarketCredit } from './credit';
import { GuildService } from './guild-service';
import { legacyShiftIssue, requireLegacyClerk } from './guild-legacy-clerk';
import { marketWorkerReadiness } from './hedera';
import { MerchantDialogue } from './merchant-model';
import { isMarketSpecialist } from '../../src/market/marketSpecialists';
import { MarketSettlements } from './settlements';
import type { MarketStore } from './store';
import { MarketWorker } from './worker';
import { freightSnapshot, updateWindscarFreight } from './windscar-freight';
import { expedite, runWorld } from './world-economy';

type Session = ReturnType<MarketStore['session']>['session'];
type Readiness = Awaited<ReturnType<typeof bankReadiness>>;
type Reply = Omit<MarketResponse, 'state'>;

export class MarketRuntime {
  readonly #settlements: MarketSettlements;
  readonly #worker: MarketWorker;
  readonly #credit: MarketCredit;
  readonly #guild: GuildService;
  #bank: { expires: number; result: Promise<Readiness> } | null = null;
  readonly #dialogue = new MerchantDialogue();

  constructor(readonly store: MarketStore, journal: OperationStore, readonly options: { testnet: boolean; origin: string }) {
    this.#settlements = new MarketSettlements(store);
    this.#worker = new MarketWorker(store, journal, options.testnet);
    this.#credit = new MarketCredit(store);
    this.#guild = new GuildService(store, journal, options);
  }

  startGoalWorker() {
    const stopWorld = process.env.MUKAEB_STATIC_MARKET === '1' ? undefined : runWorld(this.store);
    const stopGoals = this.#guild.startGoalWorker();
    return () => { stopWorld?.(); stopGoals(); };
  }

  private readiness() {
    if (!this.options.testnet) return Promise.resolve({ live: false, reason: 'Start the Lab with --testnet for on-chain trading.' });
    if (!this.#bank || this.#bank.expires < Date.now()) this.#bank = { expires: Date.now() + 12_000, result: bankReadiness() };
    return this.#bank.result;
  }

  private async state(session: Session, mode: MarketMode, reconcile = true) {
    const wallet = mode === 'testnet' ? session.wallet : null;
    const identity = wallet ?? `fixture:${session.key}`;
    const { state, balanceFloor } = this.#guild.view(identity, mode, (book, guild) => {
      const state = snapshot(book, identity, mode, wallet);
      state.guild = guild;
      if (state.stall?.clerk && legacyShiftIssue(book, mode)) state.stall.clerk = false;
      return { state,
        balanceFloor: wallet ? BigInt(book.balanceBlocks?.[wallet] ?? '0') : 0n,
      };
    });
    if (wallet && reconcile) this.#guild.refresh(wallet, () => this.#settlements.releaseExpired());
    if (mode === 'fixture') {
      state.credit = await this.#credit.status(mode, null);
      state.live.enabled = this.options.testnet;
      if (!this.options.testnet) state.live.reason = 'Start the Lab with --testnet for on-chain trading.';
      return state;
    }
    const [bank, credit, balance] = await Promise.all([
      this.readiness(),
      this.#credit.status(mode, wallet),
      wallet ? bankBalances(wallet, balanceFloor).catch(() => null) : null,
    ]);
    state.credit = credit;
    state.live = { enabled: this.options.testnet, bank: bank.live, checkout: 'checkout' in bank && Boolean(bank.checkout),
      worker: this.options.testnet && marketWorkerReadiness(), pools: 'pools' in bank ? bank.pools ?? [] : [],
      reason: 'reason' in bank ? bank.reason : undefined };
    state.balances = balance ? { WIND: formatUnits(BigInt(balance.wind), 6), GLASS: formatUnits(BigInt(balance.glass), 6) }
      : { WIND: '—', GLASS: '—' };
    if (balance) state.balanceBlock = balance.block;
    return state;
  }

  async handle(session: Session, mode: MarketMode, command: MarketCommand): Promise<MarketResponse> {
    if (command.type === 'expedite-shipment' && mode !== 'fixture') throw new MarketError('Priority dispatch is available in Practice.');
    if (command.type === 'windscar-freight' && mode !== 'fixture') throw new MarketError('Windscar freight is available in Practice.');
    if (mode === 'testnet' && !this.options.testnet) throw new MarketError('The market is in fixture mode.');
    let result: Reply = {};
    if (command.type === 'challenge') {
      if (mode !== 'testnet') throw new MarketError('Wallet sign-in is for testnet trades.');
      result.challenge = this.store.challenge(session, command.address, this.options.origin);
    } else if (command.type === 'authenticate') {
      if (mode !== 'testnet') throw new MarketError('Wallet sign-in is for testnet trades.');
      await this.store.authenticate(session, command.challengeId, command.signature);
    } else if (command.type === 'disconnect') this.store.disconnect(session);
    else if (command.type === 'talk') {
      const current = await this.state(session, mode, !isMarketSpecialist(command.station));
      return { state: current, ...await this.#dialogue.reply(current, command) };
    } else if (command.type !== 'snapshot') {
      if (mode === 'testnet' && !session.wallet) throw new MarketError('Connect and sign in with your Sepolia wallet first.');
      const owner = mode === 'testnet' ? session.wallet! : `fixture:${session.key}`;
      result = await this.command(mode, owner, command);
    }
    return { ...result, state: await this.state(session, mode) };
  }

  private async command(mode: MarketMode, owner: string, command: MarketCommand): Promise<Reply> {
    switch (command.type) {
      case 'expedite-shipment':
        return this.store.change('fixture', (book) => ({ message: expedite(book, command, Date.now()) }));
      case 'guild': return this.#guild.command(mode, owner, command.action);
      case 'windscar-freight': {
        const action = command.action;
        const windscarFreight = action.type === 'status'
          ? this.store.read('fixture', (book) => freightSnapshot(book, owner))
          : this.store.change('fixture', (book) => updateWindscarFreight(book, owner, action));
        return { windscarFreight };
      }
      case 'restock': return { settlement: await this.#worker.restock(mode, owner, command.id) };
      case 'claim-credit': return { settlement: await this.#credit.claim(mode, owner, command.id) };
      case 'quote': return { quote: await this.#settlements.quote(mode, owner, command.pool, command.from, command.amount) };
      case 'exchange': return { settlement: await this.#settlements.exchange(mode, owner, command.quoteId) };
      case 'buy': return { settlement: await this.#settlements.buy(mode, owner, command.offerId) };
      case 'receipt':
        if (mode !== 'testnet') throw new MarketError('Testnet evidence requires a testnet order.');
        if (this.store.change(mode, (book) => book.operations[command.id]?.settlement.kind) === 'guild') {
          return { settlement: await this.#guild.receipt(owner, command.id, command.hash) };
        }
        return { settlement: await this.#settlements.receipt(owner, command.id, command.hash) };
      case 'offer': {
        if (mode === 'testnet') await this.#settlements.releaseExpired();
        let seller = `fixture:${command.station}`;
        if (mode === 'testnet') {
          const bank = await this.readiness();
          if (!('checkout' in bank) || !bank.checkout || !bank.treasury) throw new MarketError('The testnet checkout is awaiting deployment.');
          const named = command.station === 'glasswind' ? process.env.MARKET_GLASSWIND_SELLER : process.env.MARKET_WINDSCAR_SELLER;
          if (named && !isAddress(named)) throw new MarketError('The merchant payment account is invalid.');
          seller = (named || bank.treasury).toLowerCase();
        }
        return this.store.change(mode, (book) => {
          if (command.station === 'stall' && book.guild?.shops['legacy-stall']?.pitch) {
            throw new MarketError('The stall moved to the Guild Court. New sales are handled at its registered pitch.');
          }
          if (mode === 'testnet' && command.station !== 'stall') {
            seller = book.guild?.shops[command.station]?.vault ?? seller;
          }
          if (command.station === 'stall') {
            const previous = Object.values(book.sales).some((sale) => sale.buyer === owner && sale.station === 'stall'
              && (sale.phase === 'issued' || sale.phase === 'offered' && sale.expiresAt > Date.now()));
            if (!previous) requireLegacyClerk(book, mode);
          }
          const { id, item, coin, price, expiresAt, seller: recipient } = offerSale(book, owner, command.station, seller);
          return { offer: { id, item, coin, price, expiresAt, seller: recipient } };
        });
      }
      case 'claim-stall': return this.store.change(mode, (book) => {
        if (book.stall?.owner !== owner) throw new MarketError('The Guild Registrar issues licenses for new stalls.');
        claimStall(book, owner); return { message: 'The stall is yours. Bring a good to list.' };
      });
      case 'list-item': return this.store.change(mode, (book) => {
        if (book.guild?.shops['legacy-stall']?.pitch) throw new MarketError('Manage the stock at your Guild pitch.');
        listItem(book, owner, mode, command.item, command.price);
        return { message: `${marketDefinition.goods[command.item].name} is listed for ${command.price} Glasswind Seals.` };
      });
      case 'assign-clerk': return this.store.change(mode, (book) => {
        if (book.guild?.shops['legacy-stall']?.pitch) throw new MarketError('Manage the clerk at your Guild pitch.');
        requireLegacyClerk(book, mode);
        assignClerk(book, owner); return { message: 'The clerk is ready to speak with shoppers.' };
      });
      case 'deliver': return this.store.change(mode, (book) => ({ message: deliver(book, owner, mode) }));
      default: throw new MarketError('The market did not recognize this action.');
    }
  }

}
