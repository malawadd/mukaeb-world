import { randomUUID } from 'node:crypto';
import { guildFillCap, type GuildOrder } from '../../src/market/guildProtocol';
import type { MarketMode, MarketSettlement } from '../../src/market/protocol';
import { offerLife, unit, type MarketBook } from './book';
import { requestOnce, type GuildJournal, type GuildReservation } from './guild-book';
import { confirmGuildFill, moveListedStock, reportMatchStatus } from './guild-fills';
import { publicGuildOrders } from './guild-read';
import type { MarketStore } from './store';

type LiveMatch = (owner: string, id: string) => Promise<MarketSettlement>;
type Pair = { bid: GuildOrder; ask: GuildOrder; quantity: number };
const maxPracticeFills = 80;
const reconcileDelay = 30_000;

function compatible(guild: GuildJournal, bid: GuildOrder, ask: GuildOrder) {
  const buyer = guild.shops[bid.shopId];
  const seller = guild.shops[ask.shopId];
  if (guild.orders[ask.id]?.excludedBuyers?.includes(buyer.id)) return false;
  if (buyer.owner === seller.owner || buyer.owner.startsWith('guild:') && seller.owner.startsWith('guild:')) return false;
  return !buyer.vault || !seller.vault || buyer.vault.toLowerCase() !== seller.vault.toLowerCase();
}

function pairs(book: MarketBook, mode: MarketMode, now: number) {
  const guild = book.guild;
  if (!guild) return [];
  const orders = publicGuildOrders(book, guild, now).filter((order) => {
    const shop = guild.shops[order.shopId];
    if (!shop || shop.status !== 'active' || shop.packed || order.available <= 0 || order.id === 'counter-stall') return false;
    if (mode === 'testnet' && (!shop.vault || !shop.signer)) return false;
    if (order.side === 'ask') return true;
    if (shop.mandate.paused) return false;
    return mode === 'fixture' ? shop.funds[order.coin] >= order.price * order.remaining * unit
      : Boolean(guild.orders[order.id].fundedBlock && !shop.vaultAuthority?.paused);
  });
  // Stable sorting preserves posting order at equal prices. The vault pays its funded bid price.
  const asks = orders.filter((order) => order.side === 'ask').sort((a, b) => a.price - b.price);
  const bids = orders.filter((order) => order.side === 'bid').sort((a, b) => b.price - a.price);
  const failed = new Set(Object.values(guild.reservations).filter((r) => r.matchedAskId && r.phase === 'expired')
    .map((r) => `${r.orderId}:${r.matchedAskId}`));
  const result: Pair[] = [];
  for (const bid of bids) {
    for (const ask of asks) {
      if (!bid.available || ask.price > bid.price) break;
      if (ask.item !== bid.item || ask.coin !== bid.coin || !ask.available || !compatible(guild, bid, ask)
        || failed.has(`${bid.id}:${ask.id}`)) continue;
      const quantity = Math.min(ask.available, bid.available, Math.floor(guildFillCap / bid.price));
      if (!quantity) continue;
      result.push({ bid, ask, quantity });
      ask.available -= quantity;
      bid.available -= quantity;
      if (mode === 'testnet' || result.length === maxPracticeFills) return result;
    }
  }
  return result;
}

function reservePair(book: MarketBook, mode: MarketMode, { bid, ask, quantity }: Pair, now: number) {
  const guild = book.guild!;
  const seller = guild.shops[ask.shopId];
  const id = randomUUID();
  requestOnce(guild, seller.owner, id, { type: 'matched-fill', bid: bid.id, ask: ask.id, quantity });
  const reservation: GuildReservation = {
    id, actor: seller.owner, actorShopId: seller.id, orderId: bid.id, matchedAskId: ask.id,
    quantity, phase: 'issued', expiresAt: Math.min(now + offerLife, bid.expiresAt),
  };
  guild.reservations[id] = reservation;
  moveListedStock(book, guild, reservation, -quantity);
  if (mode === 'fixture') confirmGuildFill(book, mode, seller.owner, id, undefined, now);
  else {
    reservation.payment = { recipient: seller.vault! };
    reportMatchStatus(guild, reservation, now);
  }
  return reservation;
}

function pendingMatch(book: MarketBook, now: number) {
  return Object.values(book.guild?.reservations ?? {}).find((entry) =>
    entry.matchedAskId && entry.phase === 'issued' && (entry.retryAt ?? 0) <= now);
}

export function matchPracticeOrders(book: MarketBook, now: number) {
  for (const pair of pairs(book, 'fixture', now)) reservePair(book, 'fixture', pair, now);
}

export async function matchGuildOrders(store: MarketStore, mode: MarketMode, now: number, settle?: LiveMatch) {
  if (mode === 'testnet' && !settle) return;
  // Avoid rewriting the whole SQLite book when there are no eligible pairs.
  const needed = store.read(mode, (book) => Boolean(pendingMatch(book, now)) || pairs(book, mode, now).length > 0);
  if (!needed) return;
  const pending = store.change(mode, (book) => {
    // Recheck both sides under the same lock as wallet holds and competing workers.
    if (mode === 'fixture') {
      matchPracticeOrders(book, now);
      return;
    }
    let match = pendingMatch(book, now);
    if (!match) {
      const [pair] = pairs(book, mode, now);
      if (!pair) return;
      match = reservePair(book, mode, pair, now);
    }
    match.retryAt = now + reconcileDelay;
    return match;
  });
  // An interrupted settlement always retries the persisted fill ID and its signer journal.
  if (pending && settle) await settle(pending.actor, pending.id);
}
