import { createHash } from 'node:crypto';
import { getAddress, type Hex } from 'viem';
import type { GuildCommand } from '../../src/market/guildProtocol';
import { isMarketSpecialist } from '../../src/market/marketSpecialists';
import type { MarketSettlement } from '../../src/market/protocol';
import { OperationPending, ProviderFailure } from '../integrations/provider';
import type { OperationStore } from '../integrations/store';
import { checkoutOffer, checkoutStatus, verifyCheckout } from './bank-checkout';
import type { CheckoutInput } from './bank-types';
import { MarketError, recordBalanceBlock } from './book';
import { chooseGuildAgentOrder, guildAgentCandidates } from './guild-agent';
import { verifiedVault } from './guild-bid-chain';
import { GuildBidLive } from './guild-bid-live';
import { guildJournal, guildNpcOwner, requestOnce } from './guild-book';
import { guildChain } from './guild-chain';
import { confirmGuildFill, issueGuildFill, ownedGuildFill, releaseGuildFill, reserveGuildFill } from './guild-fills';
import { guildReceipt, saveWalletTicket, walletTicket, writeGuildSettlement } from './guild-operations';
import { postGuildOrder, termAmount } from './guild-orders';
import { GuildTreasury } from './guild-treasury';
import type { MarketStore } from './store';

type Fill = Extract<GuildCommand, { type: 'fill' }>;
type Post = Extract<GuildCommand, { type: 'list' | 'bid' }>;
type Cancel = Extract<GuildCommand, { type: 'cancel' }>;
type Reserved = ReturnType<typeof ownedGuildFill>;

function checkoutInput({ reservation, order, shop }: Reserved): CheckoutInput {
  if (order.side !== 'ask' || !shop.vault) throw new MarketError('This is not a wallet-paid listing.');
  return { orderId: reservation.id, buyer: getAddress(reservation.actor), seller: shop.vault,
    currency: order.coin === 'WIND' ? 'wind' : 'glass', amount: String(termAmount(order.price, reservation.quantity)),
    expiresAt: reservation.expiresAt };
}

function clerkOrderId(id: string) {
  const hex = createHash('sha256').update(`guild:agent:${id}`).digest('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

export class GuildOrdersLive {
  private readonly bids: GuildBidLive;

  constructor(readonly store: MarketStore, readonly journal: OperationStore) {
    this.bids = new GuildBidLive(store, journal);
  }

  bid(owner: string, action: Post, expiresAt?: number) { return this.bids.bid(owner, action, undefined, expiresAt); }

  cancel(owner: string, action: Cancel) { return this.bids.cancel(owner, action); }

  async match(owner: string, id: string) {
    return this.bids.fill(owner, id, await guildChain());
  }

  async agent(owner: string, id: string): Promise<string> {
    const chain = await guildChain();
    const prior = this.store.change('testnet', (book) => guildJournal(book, 'testnet').clerkOrders?.[id]);
    if (prior && prior.owner !== owner) throw new MarketError('The clerk request belongs to another wallet.');
    let order = prior?.order;
    if (order === undefined) {
      await new GuildTreasury(this.store).sync(owner, chain);
      const candidates = this.store.change('testnet', (book) => guildAgentCandidates(guildJournal(book, 'testnet'), owner, 'testnet', Date.now()));
      const chosen = await chooseGuildAgentOrder(candidates);
      order = this.store.change('testnet', (book) => {
        const guild = guildJournal(book, 'testnet');
        const plans = guild.clerkOrders ??= {};
        if (!requestOnce(guild, owner, id, { type: 'agent' })) return plans[id].order;
        const childId = clerkOrderId(id);
        const order = !chosen ? null : chosen.action === 'deliver'
          ? { id: childId, type: 'fill' as const, orderId: chosen.orderId, quantity: chosen.terms.quantity, fromShop: true }
          : { id: childId, item: chosen.terms.item, price: chosen.terms.price, quantity: chosen.terms.quantity,
            coin: chosen.terms.coin, type: chosen.terms.side === 'ask' ? 'list' as const : 'bid' as const };
        plans[id] = { owner, order };
        return order;
      });
    }
    if (!order) return 'The clerk waited. No offer was selected under the approved rules.';
    if (order.type === 'bid') return (await this.bids.bid(owner, order, chain)).message;
    if (order.type === 'fill') return (await this.fill(owner, order)).message;
    this.store.change('testnet', (book) => postGuildOrder(book, 'testnet', owner, order));
    return 'The clerk posted stock to the Guild board.';
  }

  async fill(owner: string, action: Fill): Promise<MarketSettlement> {
    const initial = this.store.change('testnet', (book) => {
      const terms = reserveGuildFill(book, 'testnet', owner, action);
      return { terms, settlement: book.operations[action.id]?.settlement };
    });
    const { terms, settlement } = initial;
    if (settlement?.status === 'confirmed') return settlement;
    const chain = await guildChain();
    if (terms.order.side === 'bid') return this.bids.fill(owner, action.id, chain);
    const walletPayment = checkoutInput(terms);
    if (terms.reservation.phase === 'issued') {
      if (settlement?.hash) return this.receipt(owner, action.id, settlement.hash);
      const status = await this.recoverAsk(terms);
      if (status) return status;
      if (settlement) return settlement;
    }
    await verifiedVault(chain, terms.shop);
    const { transactions } = await checkoutOffer(walletPayment);
    this.store.change('testnet', (book) => issueGuildFill(book, owner, action.id, walletPayment.seller));
    return saveWalletTicket(this.store, owner, { type: 'fill', id: action.id, orderId: action.orderId, quantity: action.quantity },
      transactions, walletPayment.expiresAt);
  }

  async receipt(owner: string, id: string, hash: Hex): Promise<MarketSettlement> {
    const enteredHash = hash.toLowerCase() as Hex;
    const ticket = walletTicket(this.store, owner, id);
    if (ticket.action.type !== 'fill') throw new MarketError('The receipt belongs to another Guild action.');
    const { terms, settlement } = this.store.change('testnet', (book) => ({
      terms: ownedGuildFill(guildJournal(book, 'testnet'), owner, id), settlement: book.operations[id]?.settlement,
    }));
    if (settlement?.status === 'confirmed') return settlement;
    const input = checkoutInput(terms);
    try {
      const result = await verifyCheckout(input, enteredHash);
      const proof = guildReceipt(enteredHash);
      return writeGuildSettlement(this.store, owner, id, { status: 'confirmed', hash: enteredHash,
        receipts: [proof], message: 'The seller’s vault received payment and your goods are in the bag.' }, (book) => {
        recordBalanceBlock(book, owner, result.blockNumber);
        confirmGuildFill(book, 'testnet', owner, id, proof);
      });
    } catch (error) {
      if (!(error instanceof OperationPending)) throw error;
      return writeGuildSettlement(this.store, owner, id, { status: 'pending', hash: enteredHash,
        transactions: ticket.transactions, expiresAt: ticket.expiresAt, message: 'Watching your original payment on Sepolia.' });
    }
  }

  private async recoverAsk(terms: Reserved): Promise<MarketSettlement | undefined> {
    const { id, actor } = terms.reservation;
    let status: Awaited<ReturnType<typeof checkoutStatus>>;
    try { status = await checkoutStatus(checkoutInput(terms)); }
    catch { return undefined; }
    if (status.paid && status.hash) {
      // A ticket is normally persisted before the wallet ever sees the signed offer. Only a lost hash is recoverable here.
      return this.receipt(actor, id, status.hash).catch(() => undefined);
    }
    if (!status.pastDeadline || status.paid) return undefined;
    return writeGuildSettlement(this.store, actor, id, { status: 'failed', message: 'The original unpaid offer expired.' }, (book) => {
      releaseGuildFill(book, actor, id);
    });
  }

  async reconcile(owner: string) {
    const { due, cancellations, pendingBid } = this.store.change('testnet', (book) => {
      const guild = guildJournal(book, 'testnet');
      const now = Date.now();
      const clerkPending = new Set(Object.values(guild.clerkGoals ?? {}).map((goal) => goal.pending?.action.id));
      const candidates = Object.values(guild.reservations).filter((candidate) => candidate.phase === 'issued' && !candidate.matchedAskId
        && !clerkPending.has(candidate.id)
        && (candidate.actor === owner || candidate.expiresAt <= now && guild.orders[candidate.orderId]?.side === 'ask'));
      const bids = Object.values(guild.orders).filter((order) => order.side === 'bid' && !order.closed && order.remaining > 0);
      const owned = bids.filter((order) => guild.shops[order.shopId]?.owner === owner);
      const cancellations = bids.filter((order) => !clerkPending.has(order.id)).flatMap((order) => {
        const manager = guild.shops[order.shopId]?.owner;
        const expired = order.expiresAt <= now;
        const expiredNpc = expired && (manager === guildNpcOwner || manager === 'guild:windscar'
          || isMarketSpecialist(order.shopId) && manager === `guild:${order.shopId}`);
        return manager && (expiredNpc || manager === owner && (expired || order.releaseId)) ? [{ order, manager, expired }] : [];
      }).slice(0, 2);
      const pendingBid = owned.find((order) => order.pending && !order.releaseId && order.expiresAt > now && !clerkPending.has(order.id));
      return { due: candidates.slice(0, 4).map(({ actor, id }) => ownedGuildFill(guild, actor, id)), cancellations, pendingBid };
    });
    const passes = due.map((terms) => {
      if (terms.order.side === 'ask') return this.recoverAsk(terms);
      return guildChain().then((connection) => this.bids.fill(owner, terms.reservation.id, connection));
    });
    for (const { order, manager, expired } of cancellations) passes.push(this.bids.cancel(manager, { type: 'cancel', orderId: order.id,
      id: order.releaseId ?? clerkOrderId(`release:${order.id}`) }, undefined, expired));
    if (!cancellations.length && pendingBid) passes.push(this.bids.bid(owner, { type: 'bid', id: pendingBid.id, item: pendingBid.item,
      coin: pendingBid.coin, price: pendingBid.price, quantity: pendingBid.quantity, ...(pendingBid.manual ? { manual: true } : {}) }));
    await Promise.allSettled(passes);
  }
}
