import { labelGuildFill, tradingVolume } from './guild-tape';
import { worldRecent } from './world-history';
import { worldSnapshot } from './world-economy';
import type { GuildFill, GuildOrder, GuildShop, GuildSnapshot } from '../../src/market/guildProtocol';
import { shiftUnavailable } from './guild-payroll';
import { marketDefinition, type MarketMode } from '../../src/market/protocol';
import { reserved, unit, type MarketBook } from './book';
import { guildAuthorityView, guildAvailableCash } from './guild-authority';
import { guildJournal, initialGuildMandate, type GuildJournal, type GuildShopState } from './guild-book';
import { inventory } from './guild-inventory';
import { orderOpen } from './guild-orders';
import { syncLegacyStall, transferLegacyStock } from './guild-registration';

function publicShop(shop: GuildShopState, owner: string): GuildShop {
  const { id, name, slug, agent, pitch, location, status, appearance, packed, ens, clerkEns, vault, signer, receipts } = shop;
  return { id, name, slug, agent, pitch, location, status, appearance, packed, ens, clerkEns, vault, signer, receipts, mine: shop.owner === owner };
}

function counterOrders(book: MarketBook, now: number, includeWorld: boolean): GuildOrder[] {
  const routes = includeWorld ? book.world?.routes : undefined;
  const orders: GuildOrder[] = Object.entries(marketDefinition.goods).map(([key, goods]) => {
    const item = key as keyof typeof marketDefinition.goods;
    const remaining = book.stock[item];
    return { id: `counter-${goods.seller}`, shopId: goods.seller, side: 'ask', item, coin: goods.coin,
      price: routes?.[item]?.price ?? goods.price, quantity: remaining, remaining,
      available: Math.max(0, remaining - reserved(book, goods.seller, now)),
      expiresAt: 0 };
  });
  const stall = book.stall;
  const clerk = book.guild?.shops['legacy-stall'];
  if (stall?.clerk && stall.item && stall.price) orders.push({
    id: 'counter-stall', shopId: 'legacy-stall', side: 'ask', item: stall.item, coin: 'GLASS', price: stall.price,
    quantity: 1, remaining: 1, available: clerk && !shiftUnavailable(clerk, now) ? Math.max(0, 1 - reserved(book, 'stall', now)) : 0, expiresAt: 0,
  });
  return orders;
}

function counterFills(book: MarketBook): GuildFill[] {
  return Object.values(book.sales).flatMap((sale): GuildFill[] => {
    if (sale.phase !== 'paid' || !sale.fulfilledAt) return [];
    return [{ id: sale.id, orderId: `counter-${sale.station}`, shopId: sale.station === 'stall' ? 'legacy-stall' : sale.station,
      side: 'ask', item: sale.item, coin: sale.coin, price: sale.price, quantity: 1, at: sale.fulfilledAt,
      receipt: book.operations[sale.id]?.settlement.receipts?.[0] }];
  });
}

export function publicGuildOrders(book: MarketBook, guild: GuildJournal, now: number, includeWorld = true) {
  const listings = Object.values(guild.orders).filter((order) => orderOpen(order, now));
  const held = new Map<string, number>();
  for (const fill of Object.values(guild.reservations)) {
    if (fill.phase === 'issued' || fill.phase === 'reserved' && fill.expiresAt > now) {
      held.set(fill.orderId, (held.get(fill.orderId) ?? 0) + fill.quantity);
    }
  }
  const orders: GuildOrder[] = listings.map(({ closed: _closed, pending: _pending, releaseId: _release, fundedBlock: _block,
    manual: _manual, excludedBuyers: _excludedBuyers, ...order }) => ({
    ...order, available: Math.max(0, order.remaining - (held.get(order.id) ?? 0)),
  }));
  orders.push(...counterOrders(book, now, includeWorld).filter((order) => Object.hasOwn(guild.shops, order.shopId)));
  return orders;
}

export function confirmedGuildFills(book: MarketBook, guild: GuildJournal, includeWorld = true) {
  const district = includeWorld ? worldRecent(guild.worldHistory) : [];
  return [...Object.values(guild.fills).reverse(), ...counterFills(book).reverse(), ...district].sort((a, b) => b.at - a.at);
}

function ownTrades(fills: GuildFill[], guild: GuildJournal, mine: GuildShopState, label: (f: GuildFill) => GuildFill) {
  const own: GuildFill[] = [];
  for (const fill of fills) {
    if (mine.id === fill.shopId || mine.id === fill.buyerShopId || mine.id === fill.sellerShopId
      || mine.id === guild.reservations[fill.id]?.actorShopId) own.push(label(fill));
    if (own.length === 5) break;
  }
  return own;
}

export function readGuild(book: MarketBook, mode: MarketMode, owner: string, now = Date.now()): GuildSnapshot {
  const guild = guildJournal(book, mode, now);
  syncLegacyStall(book, guild);
  transferLegacyStock(book, mode, now);
  const fixture = mode === 'fixture';
  const orders = publicGuildOrders(book, guild, now, fixture);
  const fills = confirmedGuildFills(book, guild, fixture).filter((fill) => fill.at <= now
    && (fixture || fill.source !== 'world' && /^0x[\da-f]{64}$/i.test(fill.receipt?.reference ?? '')));
  const labeled = new Map<string, GuildFill>();
  function label(fill: GuildFill) {
    if (!labeled.has(fill.id)) labeled.set(fill.id, labelGuildFill(fill, guild, book));
    return labeled.get(fill.id)!;
  }
  const shops = Object.values(guild.shops);
  const mine = shops.find((shop) => shop.owner === owner);
  const registration = mine && guild.registrations[mine.registrationId ?? mine.id];
  const cash = mine && { WIND: guildAvailableCash(guild, mine, 'WIND', mode, now), GLASS: guildAvailableCash(guild, mine, 'GLASS', mode, now) };
  return {
    shops: shops.filter((shop) => shop.status === 'active' || shop.pitch !== null).map((shop) => publicShop(shop, owner)),
    own: mine && cash ? { ...publicShop(mine, owner), stock: mine.stock, mandate: mine.mandate, payroll: mine.payroll,
      clerkGoal: mine.clerkGoalId ? guild.clerkGoals?.[mine.clerkGoalId]?.goal : undefined,
      saleReviewAvailable: mine.status === 'active' && !shiftUnavailable(mine, now) && (!mine.mandate.paused || initialGuildMandate(mine)),
      funded: { WIND: mine.funds.WIND / unit, GLASS: mine.funds.GLASS / unit },
      authority: guildAuthorityView(guild, mine, mode, now), available: { WIND: cash.WIND / unit, GLASS: cash.GLASS / unit },
      reserved: { WIND: (mine.funds.WIND - cash.WIND) / unit, GLASS: (mine.funds.GLASS - cash.GLASS) / unit },
      ...(registration ? { licenseId: registration.id, refundableAt: registration.expiresAt } : {}) } : null,
    asOf: now, world: fixture ? worldSnapshot(book, now) : undefined,
    orders, fills: fills.slice(0, 100).map(label), ownFills: mine ? ownTrades(fills, guild, mine, label) : undefined,
    volume: tradingVolume(fills, now, label, fixture ? guild.worldHistory : undefined), inventory: inventory(book, guild, owner, mode),
    freightClaimed: Object.hasOwn(guild.sources, `inventory:freight:${owner}`),
    live: false, freightQuote: mine && guild.freightQuotes?.[mine.id],
  };
}
