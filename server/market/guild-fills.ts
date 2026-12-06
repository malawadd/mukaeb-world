import type { GuildCommand, GuildFill } from '../../src/market/guildProtocol';
import type { MarketHex, MarketMode, MarketReceipt } from '../../src/market/protocol';
import { MarketError, offerLife, player, type MarketBook } from './book';
import { guildJournal, guildNpcOwner, ownedShop, requestOnce, type GuildJournal, type GuildReservation } from './guild-book';
import { grantInventory, moveInventory, moveStock } from './guild-inventory';
import { heldUnits, orderOpen, policy, spendBudget, termAmount } from './guild-orders';

type Fill = Omit<Extract<GuildCommand, { type: 'fill' }>, 'type'>;

function fillTerms(guild: GuildJournal, reservation: GuildReservation) {
  const order = guild.orders[reservation.orderId];
  const shop = guild.shops[order.shopId];
  return { reservation, order, shop };
}

export function ownedGuildFill(guild: GuildJournal, owner: string, id: string) {
  const reservation = guild.reservations[id];
  if (reservation?.actor !== owner) throw new MarketError('This fill belongs to another buyer or seller.');
  return fillTerms(guild, reservation);
}

export function reserveGuildFill(book: MarketBook, mode: MarketMode, owner: string, action: Fill, now = Date.now()) {
  const guild = guildJournal(book, mode, now);
  const { id, orderId, quantity, fromShop } = action;
  if (!requestOnce(guild, owner, id, { type: 'fill', orderId, quantity, fromShop: Boolean(fromShop) })) {
    const existing = ownedGuildFill(guild, owner, id);
    if (existing.reservation.phase === 'expired' || existing.reservation.phase === 'reserved' && existing.reservation.expiresAt <= now) {
      throw new MarketError('That reservation expired. Ask for a fresh offer.');
    }
    return existing;
  }
  const order = guild.orders[orderId];
  if (!order || !orderOpen(order, now)) throw new MarketError('That order is closed or expired.');
  const shop = guild.shops[order.shopId];
  if (shop.owner === owner) throw new MarketError('Choose goods from another stall.');
  if (mode === 'testnet' && order.side === 'bid' && shop.mandate.paused) throw new MarketError('This shop’s clerk is paused.');
  termAmount(order.price, quantity);
  if (quantity > order.remaining - heldUnits(guild, orderId, now)) throw new MarketError('Another adventurer reserved those units.');
  if (mode === 'testnet' && (!shop.vault || !shop.signer)) throw new MarketError('This stall is awaiting a verified vault and clerk.');
  if (mode === 'testnet' && fromShop && order.side === 'ask') throw new MarketError('Live purchases use the adventurer’s connected wallet.');
  const actorShop = fromShop ? ownedShop(guild, owner) : null;
  if (mode === 'testnet' && actorShop && !actorShop.vault) throw new MarketError('The seller’s shop has no verified payout vault.');
  if (actorShop) policy(guild, actorShop, { ...order, side: order.side === 'ask' ? 'bid' : 'ask', quantity }, mode, now);
  const expiresAt = Math.min(now + offerLife, order.expiresAt);
  const reservation: GuildReservation = { id, actor: owner, orderId, quantity, expiresAt, phase: 'reserved',
    ...(actorShop ? { actorShopId: actorShop.id } : {}) };
  guild.reservations[id] = reservation;
  return { reservation, order, shop };
}

export function issueGuildFill(book: MarketBook, owner: string, id: string, recipient?: MarketHex, now = Date.now()) {
  const guild = guildJournal(book, 'testnet', now);
  const { reservation, order, shop } = ownedGuildFill(guild, owner, id);
  if (reservation.phase === 'issued' || reservation.phase === 'settled') return reservation;
  if (reservation.phase !== 'reserved' || reservation.expiresAt <= now || order.closed || order.releaseId) {
    throw new MarketError('The order closed before it could be sent to your wallet.');
  }
  const actorShop = reservation.actorShopId ? guild.shops[reservation.actorShopId] : null;
  const target = order.side === 'ask' ? shop.vault : actorShop?.vault ?? owner;
  if (!target || recipient && target.toLowerCase() !== recipient.toLowerCase()) {
    throw new MarketError('This payment must go to the order’s verified recipient.');
  }
  if (order.side === 'bid') {
    if (actorShop) {
      policy(guild, actorShop, { ...order, side: 'ask', quantity: reservation.quantity }, 'testnet', now);
      moveStock(actorShop.stock, order.item, -reservation.quantity);
    } else moveInventory(book, guild, owner, 'testnet', order.item, -reservation.quantity);
  }
  reservation.payment = { recipient: target as MarketHex };
  reservation.phase = 'issued';
  return reservation;
}

export function releaseGuildFill(book: MarketBook, owner: string, id: string, now = Date.now(), reverted = false) {
  const guild = guildJournal(book, 'testnet', now);
  const { reservation, order } = ownedGuildFill(guild, owner, id);
  if (reservation.phase === 'settled' || reservation.phase === 'expired') return reservation;
  if (!reverted && now < reservation.expiresAt) throw new MarketError('The offer can still settle on Sepolia.');
  if (reservation.phase === 'issued' && order.side === 'bid') {
    const actorShop = reservation.actorShopId ? guild.shops[reservation.actorShopId] : null;
    if (actorShop) moveStock(actorShop.stock, order.item, reservation.quantity);
    else grantInventory(book, guild, owner, 'testnet', `expired-fill:${id}`, { [order.item]: reservation.quantity });
  }
  reservation.phase = 'expired';
  return reservation;
}

export function confirmGuildFill(book: MarketBook, mode: MarketMode, owner: string, id: string,
  receipt?: MarketReceipt, now = Date.now()) {
  const guild = guildJournal(book, mode, now);
  const { reservation, order, shop } = ownedGuildFill(guild, owner, id);
  if (reservation.phase === 'settled') return guild.fills[id];
  if (reservation.phase === 'expired') throw new MarketError('This reservation has already expired.');
  const { quantity, actorShopId } = reservation;
  const actorShop = actorShopId ? guild.shops[actorShopId] : null;
  const amount = termAmount(order.price, quantity);
  if (mode === 'testnet') {
    if (reservation.phase !== 'issued' || !receipt || !/^0x[\da-f]{64}$/i.test(receipt.reference)) {
      throw new MarketError('Verify the exact Sepolia payment before granting goods.');
    }
    const hash = receipt.reference.toLowerCase();
    if (book.usedHashes[hash] && book.usedHashes[hash] !== id) throw new MarketError('That receipt already settled another order.');
    book.usedHashes[hash] = id;
  } else {
    if (reservation.expiresAt <= now) throw new MarketError('The reservation expired. Ask for a fresh offer.');
    const purse = actorShop?.funds ?? player(book, owner, mode).coins;
    const payer = order.side === 'ask' ? purse : shop.funds;
    const payee = order.side === 'ask' ? shop.funds : purse;
    if (payer[order.coin] < amount) throw new MarketError('The payer has insufficient funds for this fill.');
    payer[order.coin] -= amount;
    payee[order.coin] += amount;
    if (order.side === 'bid') spendBudget(shop, order.coin, amount, now);
    if (order.side === 'ask' && actorShop) spendBudget(actorShop, order.coin, amount, now);
  }
  if (order.side === 'ask') {
    moveStock(shop.stock, order.item, -quantity);
    if (actorShop) moveStock(actorShop.stock, order.item, quantity);
    else grantInventory(book, guild, owner, mode, `fill:${id}`, { [order.item]: quantity });
  } else {
    if (mode === 'fixture') {
      if (actorShop) moveStock(actorShop.stock, order.item, -quantity);
      else moveInventory(book, guild, owner, mode, order.item, -quantity);
    } else spendBudget(shop, order.coin, amount, now);
    moveStock(shop.stock, order.item, quantity);
    if (shop.owner === guildNpcOwner) craftFilters(book, shop.stock);
  }
  order.remaining -= quantity;
  reservation.phase = 'settled';
  const fill: GuildFill = { id, orderId: order.id, shopId: shop.id, side: order.side, item: order.item,
    coin: order.coin, price: order.price, quantity, at: now, ...(receipt ? { receipt } : {}) };
  return guild.fills[id] = fill;
}

function craftFilters(book: MarketBook, materials: { 'copper-ore'?: number; 'rough-hide'?: number; 'glass-sand'?: number }) {
  const quantity = Math.min(Math.floor((materials['copper-ore'] ?? 0) / 2), materials['rough-hide'] ?? 0,
    Math.floor((materials['glass-sand'] ?? 0) / 2));
  if (!quantity) return;
  moveStock(materials, 'copper-ore', -2 * quantity);
  moveStock(materials, 'rough-hide', -quantity);
  moveStock(materials, 'glass-sand', -2 * quantity);
  book.stock['storm-filter'] += quantity;
}
