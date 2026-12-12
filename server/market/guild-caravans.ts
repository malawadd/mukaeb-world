import { isMarketSpecialist } from '../../src/market/marketSpecialists';
import { unit, type MarketBook } from './book';
import type { GuildJournal, GuildOrderState } from './guild-book';
import { maxGoalTrades, type GuildGoalRecord } from './guild-goals';
import { heldUnits } from './guild-orders';
import { shiftUnavailable } from './guild-payroll';
import { publicGuildOrders } from './guild-read';
import { strategyTrade } from './guild-strategy';
import type { MarketStore } from './store';

export const caravanInterval = 180_000;
const lotLife = 90_000;

function workingClerks(guild: GuildJournal, now: number) {
  return Object.values(guild.shops).flatMap((shop) => {
    const record = shop.clerkGoalId ? guild.clerkGoals?.[shop.clerkGoalId] : undefined;
    const goal = record?.goal;
    return record && !record.pending && record.attempts < maxGoalTrades && goal?.kind === 'strategy'
      && goal.strategy === 'profit' && goal.status === 'running' && goal.expiresAt > now
      && shop.status === 'active' && !shop.packed && !shop.mandate.paused && !shiftUnavailable(shop, now)
      ? [record] : [];
  });
}

function interestedBuyer(book: MarketBook, guild: GuildJournal, clerks: GuildGoalRecord[], lot: GuildOrderState, now: number) {
  // Check the same approved goods, capital, resale demand and limits as the real worker.
  const preview = { ...guild, orders: { ...guild.orders, [lot.id]: lot } };
  for (const record of clerks) {
    const goal = record.goal!;
    if (goal.kind !== 'strategy' || !goal.scope.some((entry) => entry.item === lot.item && entry.coin === lot.coin)) continue;
    const choice = strategyTrade(book, preview, guild.shops[record.shopId], record, goal, 'fixture', now, 'preview');
    if ('action' in choice && choice.action.type === 'bid' && choice.action.item === lot.item
      && choice.action.coin === lot.coin && choice.action.price === lot.price) return goal;
  }
}

function remainingLot(guild: GuildJournal, now: number) {
  const prior = guild.caravan && guild.orders[guild.caravan.lotId];
  return prior && prior.expiresAt <= now && prior.remaining > 0 ? prior : undefined;
}

function returnUnsold(guild: GuildJournal, lot: GuildOrderState, now: number) {
  const shelf = guild.orders[guild.caravan!.sourceId];
  const unheld = lot.remaining - heldUnits(guild, lot.id, now);
  if (unheld > 0) {
    shelf.quantity += unheld;
    shelf.remaining += unheld;
    lot.quantity -= unheld;
    lot.remaining -= unheld;
  }
  // A previously reserved offer can still settle against its original lot ID.
  return lot.remaining > 0;
}

function moveWholesaleLot(book: MarketBook, now: number) {
  const guild = book.guild!;
  const previous = remainingLot(guild, now);
  if (previous && returnUnsold(guild, previous, now)) return;
  if (book.world) return;
  if (guild.caravan && now - guild.caravan.openedAt < caravanInterval) return;
  const clerks = workingClerks(guild, now);
  if (!clerks.length) return;
  const glasswind = guild.shops.glasswind;
  if (glasswind?.status !== 'active' || glasswind.packed || glasswind.mandate.paused) return;
  const orders = publicGuildOrders(book, guild, now);
  const demand = orders.filter((entry) => entry.shopId === 'glasswind' && entry.side === 'bid'
    && entry.coin === 'GLASS' && entry.available > 0 && entry.price > 1
    && glasswind.funds.GLASS >= entry.price * entry.remaining * unit);
  for (const ask of orders) {
    if (!isMarketSpecialist(ask.shopId) || ask.id !== `opening-lot-${ask.shopId}` || ask.available <= 0) continue;
    const bid = demand.find((entry) => entry.item === ask.item && entry.coin === ask.coin);
    if (!bid || ask.price < bid.price) continue;
    const quantity = Math.min(2, ask.available, bid.available);
    const lot: GuildOrderState = { ...ask, id: `caravan-${ask.shopId}-${now}`, price: bid.price - 1,
      quantity, available: quantity, remaining: quantity, expiresAt: now + lotLife };
    const buyer = interestedBuyer(book, guild, clerks, lot, now);
    if (!buyer) continue;
    // Split a real, unreserved shelf lot. This reprice moves neither cash nor inventory.
    const source = guild.orders[ask.id];
    source.remaining -= quantity;
    source.quantity -= quantity;
    guild.orders[lot.id] = lot;
    guild.caravan = { openedAt: now, lotId: lot.id, sourceId: source.id };
    buyer.nextRunAt = now;
    return;
  }
}

export function dispatchPracticeCaravan(store: MarketStore, now: number) {
  const due = store.read('fixture', ({ guild, world }) => guild && (remainingLot(guild, now)
    || (!world && (!guild.caravan || now - guild.caravan.openedAt >= caravanInterval) && workingClerks(guild, now).length > 0)));
  if (due) store.change('fixture', (book) => moveWholesaleLot(book, now));
}
