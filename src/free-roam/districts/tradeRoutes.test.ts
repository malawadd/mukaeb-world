import { expect, it } from 'vitest';
import type { GuildItem } from '../../market/guildProtocol';
import type { WorldRoute } from '../../market/worldEconomy';
import { createRoam } from '../sim/world';
import type { DistrictId, DistrictMode } from './model';
import { currentDistrict, dispatchAccess, localRoute } from './tradeRoutes';

function visit(id: DistrictMode) {
  return createRoam('settlement', { preview: { id, variant: 0, changed: false } });
}

function route(item: GuildItem, district: DistrictId): WorldRoute {
  return {
    item, district, shopId: 'store', source: 'Field', via: 'Road', destination: 'Shelf',
    production: 'Sifting', use: 'Filtering', coin: 'GLASS', stock: 1, ready: 2, demand: 4, price: 3,
    previousPrice: 2, delivered: 0, consumed: 0, reason: 'Late courier',
    shipment: { id: 'now', quantity: 2, departedAt: 1000, arrivesAt: 25_000, expedited: false },
  };
}

const copper = route('copper-ore', 'northwatch');
const sand = route('glass-sand', 'flats');
const salt = route('salt-crate', 'flats');
const hide = route('rough-hide', 'spring');
const filter = route('storm-filter', 'court');
const routes = [copper, sand, salt, hide, filter];

it('supports source dispatch at each actual district arrival and tracks the existing shipment', () => {
  for (const lane of routes) {
    const { district, item } = lane;
    const origin = visit(district);
    expect(dispatchAccess(origin, lane, 2000).command).toEqual({
      type: 'expedite-shipment', item, shipmentId: lane.shipment!.id, district,
    });
  }
});

it('requires a nearby office and a passing route, including in a joined world', () => {
  const joined = visit('joined');
  const traveler = { ...joined, player: visit('east').player };
  expect(joined.district!.focus).toBe('court');
  expect(currentDistrict(traveler)).toBe('east');
  expect(dispatchAccess(traveler, copper, 2000).command).toBeUndefined();
  expect(dispatchAccess(traveler, salt, 2000).command?.district).toBe('east');
  const away = { ...traveler, player: { ...traveler.player, x: 98 } };
  expect(currentDistrict(away)).toBe('east');
  expect(dispatchAccess(away, sand, 2000).command).toBeUndefined();
  expect(dispatchAccess(visit('ridge'), sand, 2000).command).toBeUndefined();
  expect(dispatchAccess({ ...traveler, zone: 'cistern' }, filter, 2000).command).toBeUndefined();
  expect(dispatchAccess({ ...traveler, player: { ...traveler.player, ride: 'flight' } }, hide, 2000).command).toBeUndefined();
});

it('does not expedite twice or after arrival', () => {
  const origin = visit('flats');
  expect(dispatchAccess(origin, { ...salt, shipment: undefined }, 2000).command).toBeUndefined();
  expect(dispatchAccess(origin, { ...salt, shipment: { ...salt.shipment!, expedited: true } }, 2000).command).toBeUndefined();
  expect(dispatchAccess(origin, salt, salt.shipment!.arrivesAt).command).toBeUndefined();
});

it('tracks the district commodity, the consuming waterworks and explicit source links', () => {
  expect(localRoute(routes, 'canyon')).toBe(filter);
  expect(localRoute(routes, 'northwatch')).toBe(copper);
  expect(localRoute(routes, 'east')).toBe(sand);
  expect(localRoute(routes, 'flats', 'salt-crate')).toBe(salt);
  expect(localRoute([{ ...sand, shipment: undefined }, salt], 'flats')).toBe(salt);
});
