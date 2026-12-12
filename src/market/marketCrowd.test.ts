import { describe, expect, it } from 'vitest';
import type { GuildFill } from './guildProtocol';
import { cargos, createMarketCrowd } from './marketCrowd';
import { exchangeAt, type StreetBook } from './marketGatherings';
import { marketCanWalk, marketSegmentWalkable } from './marketCollision';
import { commons, promenades, stopAt } from './marketPromenades';
import { gap } from './marketSteering';
import { allMarketPlaces, marketSpawn } from './marketWorld';

const post: GuildFill = {
  id: 'supply', at: 1_000, price: 2, quantity: 4, source: 'world', item: 'glass-sand', coin: 'GLASS',
  orderId: 'sand-shelf', shopId: 'glass-cutter', sellerName: 'Safa', buyerName: 'Glasswind', side: 'ask',
};
const book: StreetBook = { asOf: 2_000, fills: [post], orders: [], shops: [],
  world: { now: 2_000, nextTickAt: 10_000, weather: 'Clear passes', routes: [], events: [] },
};

describe('Street life', () => {
  it('keeps both sides of every meeting and the walking routes clear of walls and furniture', () => {
    for (const [index, resident] of promenades.entries()) {
      for (const [leg, stop] of resident.stops.entries()) {
        const goal = resident.stops[(leg + 1) % resident.stops.length];
        expect(marketSegmentWalkable(stopAt(stop), stopAt(goal), .78), index + ' leg ' + leg).toBe(true);
      }
    }
  });

  it('handles crossing freight, every staffed pitch and return trips through the same square', () => {
    const crowd = createMarketCrowd();
    const stations = allMarketPlaces.map(s => ({ ...s, vacant: false }));
    crowd.setStations(stations);
    const seen = new Set<string>();
    const left = new Set<number>();
    let separation = Infinity;
    let fromMerchant = Infinity;
    let inWalls = 0;
    for (let frame = 0; frame < 30 * 48; frame++) {
      const start = Math.floor(frame / 900) * 30_000;
      if (frame % 900 === 0) crowd.sync(book, { offset: 0, loads: cargos.map(item =>
        ({ id: item + start, item, start, end: start + (item === 'salt-crate' ? 11 : item === 'storm-filter' ? 17 : 27) * 1000 })) });
      crowd.advance(marketSpawn, 1 / 30, frame / 30 * 1000);
      for (const index of crowd.social.departures) left.add(index);
      const bodies = [...crowd.residents];
      for (const [item, { actor }] of crowd.porters) {
        seen.add(item);
        bodies.push(actor);
      }
      for (const [i, p] of bodies.entries()) {
        if (!marketCanWalk(p.x, p.z, .77)) inWalls++;
        for (let j = i + 1; j < bodies.length; j++) separation = Math.min(separation, gap(p, bodies[j]));
        for (const merchant of stations) fromMerchant = Math.min(fromMerchant, gap(p, merchant));
      }
    }
    expect(seen.size).toBe(5);
    expect(left.size).toBe(commons.length * 2);
    expect(inWalls).toBe(0);
    expect(separation).toBeGreaterThan(1.73);
    expect(fromMerchant).toBeGreaterThan(1.86);
    expect(crowd.schedules.every(s => s.visits >= 3)).toBe(true);
  });

  it('voices both halves of one real sale and never stages a duplicate payment', () => {
    const crowd = createMarketCrowd();
    const original = structuredClone(book);
    crowd.sync(book);
    const spoken = new Set<string>();
    const changes = new Set<string>();
    let last = '';
    for (let i = 0; i < 900; i++) {
      crowd.advance(marketSpawn, 1 / 30, i * 1000 / 30);
      const line = crowd.line;
      if (line) spoken.add(line.text);
      const sale = crowd.social.deals[0]?.fill.id ?? '';
      if (sale && sale !== last) changes.add(sale + ':' + i);
      last = sale;
    }
    expect([...spoken].some(s => s.includes('4 sacks of sand'))).toBe(true);
    expect([...spoken].some(s => s.includes('8 GLASS'))).toBe(true);
    expect(changes.size).toBe(1);
    expect(book).toEqual(original);
  });

  it('ignores stale sales, wallet receipts and unwitnessed deals in other modes', () => {
    const seen = new Set<string>();
    expect(exchangeAt(0, 0, { ...book, asOf: 60_000 }, seen).fill).toBeUndefined();
    expect(exchangeAt(0, 0, { ...book, world: undefined }, seen).fill).toBeUndefined();
    expect(exchangeAt(0, 0, { ...book, fills: [{ ...post, source: 'market' }] }, seen).fill).toBeUndefined();
    expect(exchangeAt(0, 0, book, seen).fill?.id).toBe('supply');
    expect(exchangeAt(2, 2, book, seen).fill).toBeUndefined();
    const crowd = createMarketCrowd();
    crowd.sync(book);
    for (let i = 0; i < 100; i++) crowd.advance(marketSpawn, 1 / 30);
    expect(crowd.social.deals).toHaveLength(1);
    crowd.sync({ ...book, world: undefined });
    expect(crowd.social.deals).toHaveLength(0);
    expect(crowd.line).toBeUndefined();
  });

  it('keeps speech and stationary poses with reduced motion', () => {
    const crowd = createMarketCrowd();
    crowd.sync(book);
    for (let i = 0; i < 40; i++) crowd.advance(marketSpawn, 1 / 30, i * 1000 / 30, true);
    expect(crowd.residents.every(p => !p.walking && p.distance === 0)).toBe(true);
    expect(crowd.line?.speaker).toBe('Safa');
  });
});
