import { guildFillCap, type GuildCommand, type GuildItem, type GuildRule } from '../../src/market/guildProtocol';
import type { MarketCoin, MarketMode } from '../../src/market/protocol';
import { MarketError, unit, type MarketBook } from './book';
import { day, emptyFunds, guildJournal, ownedShop, requestOnce,
  type GuildJournal, type GuildOrderState, type GuildShopState } from './guild-book';

type Post = Extract<GuildCommand, { type: 'list' | 'bid' }>;
type Cancel = Extract<GuildCommand, { type: 'cancel' }>;
export const orderLife = 24 * 60 * 60_000;

export function orderOpen(order: GuildOrderState, now: number) {
  return !order.closed && !order.pending && !order.releaseId && order.remaining > 0 && order.expiresAt > now;
}

export function reservesBalance(order: GuildOrderState, mode: MarketMode, now: number) {
  return !order.closed && order.side === 'bid' && order.remaining > 0 && (mode === 'testnet' || order.expiresAt > now);
}

export function reservedFunds(guild: GuildJournal, shopId: string, mode: MarketMode, now: number) {
  const output = emptyFunds();
  for (const order of Object.values(guild.orders)) {
    if (order.shopId === shopId && reservesBalance(order, mode, now)) output[order.coin] += order.price * order.remaining * unit;
  }
  return output;
}

export function heldUnits(guild: GuildJournal, orderId: string, now: number) {
  return Object.values(guild.reservations).filter((entry) => entry.orderId === orderId
    && (entry.phase === 'issued' || entry.phase === 'reserved' && entry.expiresAt > now))
    .reduce((total, entry) => total + entry.quantity, 0);
}

export function freeStock(guild: GuildJournal, shop: GuildShopState, item: GuildItem, now: number) {
  const allocated = Object.values(guild.orders).filter((order) => order.shopId === shop.id && order.side === 'ask' && order.item === item)
    .reduce((total, order) => total + (orderOpen(order, now) ? order.remaining : heldUnits(guild, order.id, now)), 0);
  return (shop.stock[item] ?? 0) - allocated;
}

export function termAmount(price: number, quantity: number) {
  const total = price * quantity;
  if (!Number.isSafeInteger(price) || price < 1 || !Number.isSafeInteger(quantity) || quantity < 1 || total > guildFillCap) {
    throw new MarketError(`Each fill must be between 1 and ${guildFillCap} town coins.`);
  }
  return total * unit;
}

export function policy(guild: GuildJournal, shop: GuildShopState, terms: GuildRule, mode: MarketMode, now: number) {
  if (shop.mandate.paused) throw new MarketError('The clerk is paused. Review its mandate at your stall.');
  const rule = shop.mandate.rules.find((entry) => entry.item === terms.item && entry.side === terms.side && entry.coin === terms.coin);
  if (!rule || (terms.side === 'bid' ? terms.price > rule.price : terms.price < rule.price)) {
    throw new MarketError('These terms are outside the clerk’s approved price or currency.');
  }
  const alreadyOffered = Object.values(guild.orders).filter((order) => order.shopId === shop.id && order.side === terms.side
    && order.item === terms.item && order.coin === terms.coin && (orderOpen(order, now) || reservesBalance(order, mode, now)))
    .reduce((sum, order) => sum + order.remaining, 0);
  if (terms.quantity + alreadyOffered > rule.quantity) throw new MarketError('This order exceeds the quantity in the mandate.');
  if (!Number.isSafeInteger(terms.price) || terms.price < 1 || terms.price > guildFillCap
    || !Number.isSafeInteger(terms.quantity) || terms.quantity < 1 || terms.quantity > 100) {
    throw new MarketError('Choose a whole price and quantity within the exchange limits.');
  }
  const total = terms.price * terms.quantity * unit;
  if (terms.side === 'ask') {
    if (terms.quantity > freeStock(guild, shop, terms.item, now)) throw new MarketError('Deposit enough unlisted stock into the stall.');
    return;
  }
  const reserved = reservedFunds(guild, shop.id, mode, now)[terms.coin];
  if (shop.funds[terms.coin] - reserved < total) throw new MarketError('Fund the stall treasury before posting the bid.');
  const spent = shop.mandateDay === Math.floor(now / day) ? shop.usedBudget[terms.coin] : 0;
  if (shop.mandate.budget[terms.coin] * unit - spent - reserved < total) throw new MarketError('The clerk’s approved budget is reserved or spent.');
}

export function spendBudget(shop: GuildShopState, coin: MarketCoin, amount: number, now: number) {
  const today = Math.floor(now / day);
  if (shop.mandateDay !== today) {
    shop.mandateDay = today;
    shop.usedBudget = emptyFunds();
  }
  shop.usedBudget[coin] += amount;
}

export function postGuildOrder(book: MarketBook, mode: MarketMode, owner: string, action: Post, now = Date.now(),
  expiresAt = now + orderLife) {
  const guild = guildJournal(book, mode, now);
  if (!requestOnce(guild, owner, action.id, action)) return guild.orders[action.id];
  const shop = ownedShop(guild, owner);
  const { id, item, coin, price, quantity } = action;
  const side = action.type === 'list' ? 'ask' : 'bid';
  if (mode === 'testnet' && (!shop.vault || !shop.signer)) throw new MarketError('This shop is awaiting a verified vault and clerk.');
  const terms = { item, coin, price, quantity, side } as const;
  policy(guild, shop, terms, mode, now);
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= now || expiresAt > now + orderLife) throw new MarketError('The bid mandate has expired.');
  return guild.orders[id] = { ...terms, id, shopId: shop.id, remaining: quantity, available: quantity,
    expiresAt, pending: mode === 'testnet' && side === 'bid' };
}

export function confirmGuildBid(book: MarketBook, owner: string, id: string, block: bigint) {
  const guild = guildJournal(book, 'testnet');
  const shop = ownedShop(guild, owner);
  const order = guild.orders[id];
  if (order?.shopId !== shop.id || order.side !== 'bid' || order.closed) throw new MarketError('This bid could not be confirmed.');
  order.pending = false;
  order.fundedBlock = block.toString();
  return order;
}

export function cancelGuildOrder(book: MarketBook, mode: MarketMode, owner: string, action: Cancel) {
  const guild = guildJournal(book, mode);
  const shop = ownedShop(guild, owner);
  const order = guild.orders[action.orderId];
  if (order?.shopId !== shop.id) throw new MarketError('Only this stall’s owner can close that order.');
  if (!requestOnce(guild, owner, action.id, action)) return order;
  if (mode === 'testnet' && order.side === 'bid' && !order.closed && order.remaining) {
    order.releaseId ??= action.id;
    return order;
  }
  order.closed = true;
  return order;
}

export function confirmGuildCancel(book: MarketBook, owner: string, id: string, releaseId: string) {
  const guild = guildJournal(book, 'testnet');
  const shop = ownedShop(guild, owner);
  const order = guild.orders[id];
  if (order?.shopId !== shop.id || order.releaseId !== releaseId) throw new MarketError('This release is not in the stall’s journal.');
  order.closed = true;
  return order;
}
