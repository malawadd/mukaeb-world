import { guildCatalog, type GuildFill, type GuildItem, type GuildOrder, type GuildShop, type GuildSnapshot,
  type GuildVolume } from '../../src/market/guildProtocol';
import { marketDefinition, type MarketMode } from '../../src/market/protocol';
import { reserved, unit, type MarketBook } from './book';
import { guildAuthorityView, guildAvailableCash } from './guild-authority';
import { day, guildCoins, guildJournal, initialGuildMandate, sevenDays, type GuildJournal, type GuildShopState } from './guild-book';
import { inventory } from './guild-inventory';
import { heldUnits, orderOpen } from './guild-orders';
import { syncLegacyStall, transferLegacyStock } from './guild-registration';

function publicShop(shop: GuildShopState, owner: string): GuildShop {
  const { owner: identity, stock: _stock, funds: _funds, mandate: _mandate, mandateDay: _day, usedBudget: _budget,
    mandateApproved: _approved, legacy: _legacy, balanceBlock: _block, registrationId: _id, mandateReceipt: _mandateProof,
    vaultAuthority: _authority, clerkGoalId: _goal, ...info } = shop;
  return { ...info, mine: identity === owner };
}

function counterOrders(book: MarketBook, now: number): GuildOrder[] {
  const orders: GuildOrder[] = Object.entries(marketDefinition.goods).map(([key, goods]) => {
    const item = key as keyof typeof marketDefinition.goods;
    const remaining = book.stock[item];
    return { id: `counter-${goods.seller}`, shopId: goods.seller, side: 'ask', item, coin: goods.coin,
      price: goods.price, quantity: remaining, remaining, available: Math.max(0, remaining - reserved(book, goods.seller, now)),
      expiresAt: 0 };
  });
  const stall = book.stall;
  if (stall?.clerk && stall.item && stall.price) orders.push({
    id: 'counter-stall', shopId: 'legacy-stall', side: 'ask', item: stall.item, coin: 'GLASS', price: stall.price,
    quantity: 1, remaining: 1, available: Math.max(0, 1 - reserved(book, 'stall', now)), expiresAt: 0,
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

function tradingVolume(fills: GuildFill[], now: number) {
  const volume: GuildVolume[] = [];
  for (const item of Object.keys(guildCatalog) as GuildItem[]) for (const coin of guildCoins) {
    const totals: GuildVolume = { item, coin, units24h: 0, units7d: 0, value24h: 0, value7d: 0 };
    for (const fill of fills) {
      if (fill.item !== item || fill.coin !== coin || fill.at > now || fill.at < now - sevenDays) continue;
      totals.units7d += fill.quantity;
      totals.value7d += fill.price * fill.quantity;
      if (fill.at < now - day) continue;
      totals.units24h += fill.quantity;
      totals.value24h += fill.price * fill.quantity;
    }
    volume.push(totals);
  }
  return volume;
}

export function publicGuildOrders(book: MarketBook, guild: GuildJournal, now: number) {
  const listings = Object.values(guild.orders).filter((order) => orderOpen(order, now));
  const orders: GuildOrder[] = listings.map(({ closed: _closed, pending: _pending, releaseId: _release, fundedBlock: _block,
    manual: _manual, ...order }) => ({
    ...order, available: Math.max(0, order.remaining - heldUnits(guild, order.id, now)),
  }));
  orders.push(...counterOrders(book, now).filter((order) => Object.hasOwn(guild.shops, order.shopId)));
  return orders;
}

export function confirmedGuildFills(book: MarketBook, guild: GuildJournal) {
  return [...Object.values(guild.fills), ...counterFills(book)].sort((a, b) => b.at - a.at);
}

export function readGuild(book: MarketBook, mode: MarketMode, owner: string, now = Date.now()): GuildSnapshot {
  const guild = guildJournal(book, mode, now);
  syncLegacyStall(book, guild);
  transferLegacyStock(book, mode, now);
  const orders = publicGuildOrders(book, guild, now);
  const fills = confirmedGuildFills(book, guild);
  const shops = Object.values(guild.shops);
  const mine = shops.find((shop) => shop.owner === owner);
  const registration = mine && guild.registrations[mine.registrationId ?? mine.id];
  const cash = mine && { WIND: guildAvailableCash(guild, mine, 'WIND', mode, now), GLASS: guildAvailableCash(guild, mine, 'GLASS', mode, now) };
  return {
    shops: shops.filter((shop) => shop.status === 'active' || shop.pitch !== null).map((shop) => publicShop(shop, owner)),
    own: mine && cash ? { ...publicShop(mine, owner), stock: mine.stock, mandate: mine.mandate,
      clerkGoal: mine.clerkGoalId ? guild.clerkGoals?.[mine.clerkGoalId]?.goal : undefined,
      saleReviewAvailable: mine.status === 'active' && (!mine.mandate.paused || initialGuildMandate(mine)),
      funded: { WIND: mine.funds.WIND / unit, GLASS: mine.funds.GLASS / unit },
      authority: guildAuthorityView(guild, mine, mode, now), available: { WIND: cash.WIND / unit, GLASS: cash.GLASS / unit },
      reserved: { WIND: (mine.funds.WIND - cash.WIND) / unit, GLASS: (mine.funds.GLASS - cash.GLASS) / unit },
      ...(registration ? { licenseId: registration.id, refundableAt: registration.expiresAt } : {}) } : null,
    orders, fills: fills.slice(0, 100), volume: tradingVolume(fills, now), inventory: inventory(book, guild, owner, mode),
    freightClaimed: Object.hasOwn(guild.sources, `inventory:freight:${owner}`),
    live: false, freightQuote: mine && guild.freightQuotes?.[mine.id],
  };
}
