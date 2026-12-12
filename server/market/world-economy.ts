import { randomUUID } from 'node:crypto';
import type { GuildItem } from '../../src/market/guildProtocol';
import type { ExpediteShipment, WorldEconomySnapshot } from '../../src/market/worldEconomy';
import { MarketError, type MarketBook } from './book';
import { guildJournal } from './guild-book';
import { craftFilters } from './guild-fills';
import { matchPracticeOrders } from './guild-matching';
import type { MarketStore } from './store';
import { balanceCounters, priceShelf, purchase, receive, replenishBids, shelf, shelfDemand, type Economy } from './world-market';
import { createEconomy, event, goods, inputs, interval, itemName, lanes, weather, recordCraft } from './world-routes';

function arrival(ctx: Economy, item: GuildItem) {
  const { world, at } = ctx;
  const route = world.routes[item];
  const lane = lanes[item];
  const cargo = route.shipment;
  if (!cargo || cargo.arrivesAt > at) return;
  const { quantity, id } = cargo;
  if (item !== 'storm-filter' && !receive(ctx, item, quantity, id)) return;
  route.delivered += quantity;
  route.arrival = at;
  route.shipment = undefined;
  event(world, at, item, 'arrived', quantity, `${lane.destination} received ${quantity} × ${itemName(item)}.`);
  if (item === 'storm-filter') {
    route.consumed += quantity;
    event(world, at, item, 'consumed', quantity, 'Canyon crews fitted fresh filters to the cistern intakes.');
  }
}

function dispatch(ctx: Economy, item: GuildItem, quantity: number) {
  const { world, at } = ctx;
  const lane = lanes[item];
  const duration = lane.duration + (weather(world.sequence) === 'Ridge dust storm' ? 2 : 0);
  world.routes[item].shipment = {
    id: randomUUID(), departedAt: at, arrivesAt: at + duration * interval, quantity, expedited: false,
  };
  event(world, at, item, 'dispatched', quantity, `${lane.source} sent ${quantity} × ${itemName(item)} via ${lane.via}.`);
}

function produce(ctx: Economy, item: Exclude<GuildItem, 'storm-filter'>) {
  const { world, at } = ctx;
  const route = world.routes[item];
  const lane = lanes[item];
  const index = goods.indexOf(item);
  if ((world.sequence + index) % 2 === 0 && route.ready < lane.load * 2) {
    const capacity = weather(world.sequence) === 'Ridge dust storm' ? 1 : 2;
    const produced = Math.min(lane.load * 2 - route.ready, capacity);
    route.ready += produced;
    event(world, at, item, 'produced', produced, `${lane.source} packed ${produced} × ${itemName(item)}.`);
  }
  const outstanding = lane.target + 1 - shelf(ctx, item);
  if (route.shipment || outstanding <= 0 || route.ready < Math.min(outstanding, lane.load - 1)) return;
  const quantity = Math.min(lane.load, outstanding, route.ready);
  route.ready -= quantity;
  dispatch(ctx, item, quantity);
}

function workshop(ctx: Economy) {
  const { guild, book, world, at } = ctx;
  const shop = guild.shops.glasswind;
  const road = weather(world.sequence);
  const rush = road !== 'Clear passes';
  if (!shop.mandate.paused && book.stock['storm-filter'] < (rush ? 7 : 5)) {
    const offset = (world.sequence - 1) % inputs.length;
    for (let index = 0; index < inputs.length; index++) {
      const item = inputs[(offset + index) % inputs.length];
      const required = (item === 'rough-hide' ? 1 : 2) * (rush ? 2 : 1);
      const need = required - (shop.stock[item] ?? 0);
      if (need > 0 && purchase(ctx, item, need, shop.name, shop)) break;
    }
    const before = book.stock['storm-filter'];
    craftFilters(book, shop.stock);
    recordCraft(world, at, book.stock['storm-filter'] - before);
  }
  if (!world.routes['storm-filter'].shipment) {
    const filters = purchase(ctx, 'storm-filter', rush ? 2 : 1, 'Amber Cistern crews');
    if (filters) dispatch(ctx, 'storm-filter', filters);
  }
  if (world.sequence % 2 !== 0) return;
  const salt = purchase(ctx, 'salt-crate', rush ? 2 : 1, 'West Spring kitchens');
  if (salt) {
    world.routes['salt-crate'].consumed += salt;
    event(world, at, 'salt-crate', 'consumed', salt, 'West Spring packed salted provisions for departing caravans.');
  }
}

function step(ctx: Economy) {
  const { world, at, book } = ctx;
  world.sequence++;
  world.nextTickAt = at + interval;
  balanceCounters(ctx);
  for (const item of goods) arrival(ctx, item);
  for (const item of goods) priceShelf(ctx, item);
  replenishBids(ctx);
  // Existing player orders get first refusal on the new stock.
  matchPracticeOrders(book, at);
  workshop(ctx);
  for (const item of goods) if (item !== 'storm-filter') produce(ctx, item);
}

// One shared clock per journal. A restart completes outstanding journeys and catches up
// at most a minute of work. A long absence cannot consume a player's entire order book.
export function advanceWorld(book: MarketBook, now: number) {
  const world = book.world ??= createEconomy(now);
  if (world.nextTickAt > now) return;
  const guild = guildJournal(book, 'fixture', now);
  world.nextTickAt = Math.max(world.nextTickAt, now - 5 * interval);
  while (world.nextTickAt <= now) step({ world, book, guild, at: world.nextTickAt });
}

export function runWorld(store: MarketStore, now = Date.now) {
  const pulse = () => {
    const at = now();
    if (store.read('fixture', book => (book.world?.nextTickAt ?? 0) <= at)) {
      store.change('fixture', book => advanceWorld(book, at));
    }
  };
  pulse();
  const timer = setInterval(() => {
    try { pulse(); }
    catch (error) { console.error('Practice economy tick rolled back', error); }
  }, 2_000);
  timer.unref();
  return () => clearInterval(timer);
}

export function expedite(book: MarketBook, command: ExpediteShipment, now: number) {
  const { item, shipmentId, district } = command;
  const world = book.world;
  const lane = lanes[item];
  if (district !== lane.district && !(district === 'east' && lane.via === 'East Waystation')) {
    throw new MarketError('This cargo does not stop in that district.');
  }
  const cargo = world?.routes[item].shipment;
  if (!world || !cargo || cargo.id !== shipmentId || cargo.arrivesAt <= now) {
    throw new MarketError('That caravan has moved on. Check the new departure board.');
  }
  if (cargo.expedited) return 'This shipment already has priority.';
  cargo.expedited = true;
  cargo.arrivesAt = now + Math.ceil((cargo.arrivesAt - now) / 2);
  event(world, now, item, 'expedited', cargo.quantity, `A traveler secured priority passage for ${itemName(item)}.`, cargo.id);
  return 'The caravan has priority passage. Its remaining travel time is halved.';
}

export function worldSnapshot(book: MarketBook, now: number): WorldEconomySnapshot | undefined {
  const { world, guild } = book;
  if (!world || !guild) return;
  const ctx = { book, world, guild, at: now };
  const routes = goods.map(item => {
    const { shopId, district, source, via, destination, production, use, coin } = lanes[item];
    const { price, previousPrice, ready, reason, shipment, delivered, consumed } = world.routes[item];
    const stock = shelf(ctx, item);
    return { item, shopId, district, source, via, destination, production, use, coin, price, previousPrice, reason,
      stock, ready: item === 'storm-filter' ? stock : ready, demand: shelfDemand(ctx, item), shipment, delivered, consumed };
  });
  return { now, nextTickAt: world.nextTickAt, weather: weather(world.sequence), routes, events: world.events.slice(0, 30) };
}
