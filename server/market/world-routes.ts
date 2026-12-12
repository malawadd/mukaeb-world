import { guildCatalog, type GuildItem } from '../../src/market/guildProtocol';
import type { MarketCoin } from '../../src/market/protocol';
import type { WorldEvent, WorldRoute } from '../../src/market/worldEconomy';
import { marketSpecialists } from '../../src/market/marketSpecialists';
import { marketDefinition } from '../../src/market/protocol';
import { unit } from './book';

type Origin = Pick<WorldRoute, 'district' | 'source' | 'shopId' | 'via' | 'destination' | 'use' | 'production' | 'coin'>;
export type Lane = Origin & { base: number; target: number; load: number; duration: number };

export const inputs = ['copper-ore', 'rough-hide', 'glass-sand'] as const;
export const goods = [...inputs, 'salt-crate', 'storm-filter'] as const;
export const interval = 10_000;
export const lanes: Record<GuildItem, Lane> = {
  'copper-ore': {
    district: 'northwatch', source: 'Northwatch mines', via: 'Halim’s pass', destination: marketSpecialists['copper-factor'].name,
    shopId: 'copper-factor', production: 'Miners sort copper at the Northwatch refuge.',
    use: 'Glasswind bends two ore units into each filter frame.', coin: 'GLASS',
    base: marketSpecialists['copper-factor'].price, target: 12, load: 5, duration: 5,
  },
  'rough-hide': {
    district: 'spring', source: 'West Spring yards', via: 'East Waystation', destination: marketSpecialists['loom-broker'].name,
    shopId: 'loom-broker', production: 'The spring yards cure hides from retired pack animals.',
    use: 'One hide seals a filter against the dust.', coin: 'GLASS',
    base: marketSpecialists['loom-broker'].price, target: 8, load: 3, duration: 4,
  },
  'glass-sand': {
    district: 'flats', source: 'Glasswind sieve beds', via: 'East Waystation', destination: marketSpecialists['glass-cutter'].name,
    shopId: 'glass-cutter', production: 'Workers sift quartz sand along the salt beds.',
    use: 'Two measures of clean sand make one filter core.', coin: 'GLASS',
    base: marketSpecialists['glass-cutter'].price, target: 14, load: 5, duration: 4,
  },
  'salt-crate': {
    district: 'flats', source: 'Glasswind salt pans', via: 'East Waystation', destination: 'Windscar Provisioner',
    shopId: 'windscar', production: 'The drying beds yield packed salt crystals.',
    use: 'West Spring kitchens buy salt for the pack trains.', coin: 'WIND',
    base: marketDefinition.goods['salt-crate'].price, target: 6, load: 4, duration: 3,
  },
  'storm-filter': {
    district: 'court', source: 'Glasswind Outfitter', via: 'East Waystation', destination: 'Amber Cistern',
    shopId: 'glasswind', production: 'One filter takes 2 copper ore, 1 rough hide and 2 glass sand.',
    use: 'Canyon crews fit filters to the water intakes.', coin: 'GLASS',
    base: marketDefinition.goods['storm-filter'].price, target: 4, load: 2, duration: 3,
  },
};
export type RouteState = Pick<WorldRoute, 'price' | 'previousPrice' | 'ready' | 'delivered' | 'consumed' | 'reason' | 'shipment'> & {
  arrival?: number;
};
export type WorldState = {
  sequence: number;
  nextTickAt: number;
  treasury: Record<MarketCoin, number>;
  routes: Record<GuildItem, RouteState>;
  events: WorldEvent[];
};

export function createEconomy(now: number): WorldState {
  const routes = Object.fromEntries(goods.map(item => {
    const { base } = lanes[item];
    return [item, { ready: 0, price: base, previousPrice: base, reason: 'Opening shelf price', consumed: 0, delivered: 0 }];
  })) as WorldState['routes'];
  return { sequence: 0, nextTickAt: now, routes, treasury: { WIND: 160 * unit, GLASS: 520 * unit }, events: [] };
}

export function weather(sequence: number) {
  const phase = (sequence - 1) % 30;
  if (phase >= 20 && phase < 26) return 'Ridge dust storm';
  if (phase >= 9 && phase < 15) return 'East road rush';
  return 'Clear passes';
}

export function event(world: WorldState, at: number, item: GuildItem, kind: WorldEvent['kind'], quantity: number,
  text: string, id = `dispatch-${world.sequence}-${item}-${kind}`) {
  world.events.unshift({ id, at, item, kind, quantity, text });
  if (world.events.length > 48) world.events.length = 48;
}

export function itemName(item: GuildItem) { return guildCatalog[item].name.toLowerCase(); }

export function recordCraft(world: WorldState, at: number, count: number, fillId?: string) {
  if (count <= 0) return;
  for (const item of inputs) world.routes[item].consumed += count * (item === 'rough-hide' ? 1 : 2);
  event(world, at, 'storm-filter', 'crafted', count, `Glasswind used ore, hide and sand to build ${count} × storm filter.`,
    fillId ? 'crafted-' + fillId : undefined);
}
