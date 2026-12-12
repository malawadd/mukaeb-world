import type { GuildFill, GuildItem } from '../../src/market/guildProtocol';
import type { MarketCoin } from '../../src/market/protocol';
import { reserved, unit, type MarketBook } from './book';
import { guildAvailableCash } from './guild-authority';
import type { GuildJournal, GuildShopState } from './guild-book';
import { moveListedStock } from './guild-fills';
import { moveStock } from './guild-inventory';
import { heldUnits, orderOpen, termAmount } from './guild-orders';
import { recordWorldFill } from './world-history';
import { goods, inputs, interval, itemName, lanes, weather, type WorldState } from './world-routes';
import { goalProgress } from './guild-goal-market';
import { recordGoalLog } from './guild-goals';

export type Economy = { book: MarketBook; guild: GuildJournal; world: WorldState; at: number };

function shelfId(item: GuildItem) {
  return item === 'salt-crate' || item === 'storm-filter' ? 'counter-' + lanes[item].shopId : 'opening-lot-' + lanes[item].shopId;
}

export function shelf({ book, guild, at }: Economy, item: GuildItem) {
  if (item === 'storm-filter' || item === 'salt-crate') {
    return Math.max(0, book.stock[item] - reserved(book, item === 'storm-filter' ? 'glasswind' : 'windscar', at));
  }
  const ask = guild.orders[shelfId(item)];
  return Math.max(0, ask.remaining - heldUnits(guild, ask.id, at));
}

// The dispatch office and five public counters share a finite operating fund.
// Set aside existing bid obligations before collecting or issuing working capital.
export function balanceCounters({ guild, world, at }: Economy) {
  for (const item of goods) {
    const { shopId, coin } = lanes[item];
    const shop = guild.shops[shopId];
    const available = guildAvailableCash(guild, shop, coin, 'fixture', at);
    const target = (shopId === 'glasswind' ? 52 : 20) * unit;
    const transfer = Math.min(world.treasury[coin], target - available);
    world.treasury[coin] -= transfer;
    shop.funds[coin] += transfer;
  }
}

export function shelfDemand({ guild, at }: Economy, item: GuildItem) {
  return Object.values(guild.orders).reduce((total, order) =>
    order.side === 'bid' && order.coin === lanes[item].coin && order.item === item && orderOpen(order, at)
    && !guild.shops[order.shopId].mandate.paused ? total + order.remaining - heldUnits(guild, order.id, at) : total, 0);
}

export function priceShelf(ctx: Economy, item: GuildItem) {
  const { world, at, guild } = ctx;
  const route = world.routes[item];
  const lane = lanes[item];
  const ask = guild.orders[shelfId(item)];
  // A held order's original unit price is part of the player's payment agreement.
  if (ask && heldUnits(guild, ask.id, at)) return;
  const stock = shelf(ctx, item);
  const demand = shelfDemand(ctx, item);
  const road = weather(world.sequence);
  const fresh = route.arrival && at - route.arrival < 2 * interval && item !== 'storm-filter';
  const [adjust, reason] = stock <= Math.floor(lane.target / 4) ? [2, 'Low stock at the counter']
    : fresh && stock >= lane.target * .65 ? [-1, 'Fresh cargo has reached the counter']
    : road === 'Ridge dust storm' ? [1, 'Dust is slowing incoming freight']
    : demand > stock * 1.75 ? [1, 'Funded demand exceeds supply']
    : stock > lane.target * 1.25 ? [-1, 'Surplus stock on the shelf']
    : road === 'East road rush' ? [1, 'Eastbound caravans need supplies']
    : [0, 'Stock is near its usual level'];
  const next = Math.max(1, lane.base + adjust);
  if (next !== route.price) {
    route.previousPrice = route.price;
    route.price = next;
  }
  route.reason = reason;
  if (ask) ask.price = next;
}

// Replenish only the public orders. Player bids, held quantities and agreed prices stay intact.
export function replenishBids(ctx: Economy) {
  const { guild, at, world } = ctx;
  for (const item of inputs) {
    for (const shopId of [lanes[item].shopId, 'glasswind']) {
      const bid = guild.orders[shopId === 'glasswind' ? 'glasswind-' + item : 'freight-call-' + shopId];
      const shop = guild.shops[shopId];
      if (!bid || shop.mandate.paused || bid.pending || bid.closed || heldUnits(guild, bid.id, at)) continue;
      const target = shopId === 'glasswind' ? 8 : 5;
      // Glasswind budgets for missing ingredients at the assembly bench. The merchant's
      // own shelf can undercut that bid when a caravan arrives with inexpensive stock.
      const missing = (shop.stock[item] ?? 0) < (item === 'rough-hide' ? 1 : 2);
      const price = shopId === 'glasswind'
        ? Math.max(1, lanes[item].base + (missing ? 0 : -1) + (weather(world.sequence) === 'Ridge dust storm' ? 1 : 0))
        : Math.max(1, world.routes[item].price - 1);
      const free = guildAvailableCash(guild, shop, 'GLASS', 'fixture', at);
      const funded = Math.floor((free / unit + (orderOpen(bid, at) ? bid.price * bid.remaining : 0)) / price);
      const size = Math.min(target, funded);
      if (size < 1) continue;
      const added = Math.max(0, size - bid.remaining);
      if (size < bid.remaining && orderOpen(bid, at)) continue;
      Object.assign(bid, { price, remaining: size, quantity: bid.quantity + added, expiresAt: at + 86_400_000 });
    }
  }
}

function pay(guild: GuildJournal, world: WorldState, at: number, coin: MarketCoin, amount: number,
  from?: GuildShopState, to?: GuildShopState) {
  const funds = from ? guildAvailableCash(guild, from, coin, 'fixture', at) : world.treasury[coin];
  if (funds < amount) return false;
  (from?.funds ?? world.treasury)[coin] -= amount;
  (to?.funds ?? world.treasury)[coin] += amount;
  return true;
}

// Incoming cargo changes hands only on receipt. The producing district receives the wholesale price.
export function receive(ctx: Economy, item: Exclude<GuildItem, 'storm-filter'>, quantity: number, id: string) {
  const { world, guild, book, at } = ctx;
  const { shopId, coin, source, base } = lanes[item];
  const shop = guild.shops[shopId];
  const price = Math.max(1, Math.min(base, world.routes[item].price - 1));
  if (!pay(guild, world, at, coin, termAmount(price, quantity), shop)) return false;
  if (item === 'salt-crate') moveStock(book.stock, item, quantity);
  else {
    const ask = guild.orders[shelfId(item)];
    moveStock(shop.stock, item, quantity);
    ask.quantity += quantity;
    ask.remaining += quantity;
  }
  recordWorldFill(guild, { id, orderId: id, at, item, shopId, side: 'bid', coin, price, quantity,
    buyerName: shop.name, buyerShopId: shopId, sellerName: source });
  return true;
}

function recordSale({ guild, at }: Economy, fill: GuildFill, seller: GuildShopState) {
  if (seller.owner.startsWith('guild:')) return recordWorldFill(guild, fill);
  // Keep player receipts indefinitely, even after the public ticker rolls over.
  guild.fills[fill.id] = { ...fill, source: 'world' };
  const record = seller.clerkGoalId && guild.clerkGoals?.[seller.clerkGoalId];
  if (!record || !record.goal || !record.listings.includes(fill.orderId)
    || (record.goal.status !== 'running' && record.goal.status !== 'paused')) return;
  const goal = record.goal;
  goal.progress = goalProgress(guild, seller, record);
  recordGoalLog(goal, 'sold', `Sold ${fill.quantity} ${itemName(fill.item)} to ${fill.buyerName} for ${fill.quantity * fill.price} ${fill.coin}.`,
    at, { operationId: fill.id });
}

// Compete with retail customers for the cheapest available supply, including player listings.
export function purchase(ctx: Economy, item: GuildItem, requested: number, buyerName: string, buyer?: GuildShopState) {
  const { guild, at, book, world } = ctx;
  const { coin, shopId } = lanes[item];
  const price = world.routes[item].price;
  const remaining = Math.max(0, shelf(ctx, item) - (item === 'salt-crate' || item === 'storm-filter' ? 1 : 0));
  const offers = Object.values(guild.orders).filter(order => {
    const shop = guild.shops[order.shopId];
    return order.item === item && order.side === 'ask' && order.coin === coin && order.price <= price
      && !shop.owner.startsWith('guild:') && shop.status === 'active' && !shop.packed && orderOpen(order, at)
      && (!buyer || shop.id !== buyer.id && !order.excludedBuyers?.includes(buyer.id));
  }).map(order => ({ ...order, available: order.remaining - heldUnits(guild, order.id, at) }));
  const best = offers.filter(order => order.available > 0).sort((a, b) => a.price - b.price)[0]
    ?? { shopId, price, available: remaining, id: shelfId(item) };
  const seller = guild.shops[best.shopId];
  const quantity = Math.min(requested, best.available);
  if (quantity < 1) return 0;
  if (!pay(guild, world, at, coin, termAmount(best.price, quantity), buyer, seller)) return 0;
  const id = `town-${world.sequence}-${item}`;
  moveListedStock(book, guild, { id, orderId: best.id, matchedAskId: best.id, phase: 'settled',
    actor: seller.owner, quantity, expiresAt: at }, -quantity);
  if (buyer) moveStock(buyer.stock, item, quantity);
  recordSale(ctx, { id, at, orderId: best.id, item, coin, price: best.price, quantity,
    side: 'ask', shopId: seller.id, sellerName: seller.name, sellerShopId: seller.id, buyerName, buyerShopId: buyer?.id }, seller);
  return quantity;
}
