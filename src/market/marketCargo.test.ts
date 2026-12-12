import { describe, expect, it } from 'vitest';
import { cargoStreets, sampleStreetFreight, syncStreetFreight } from './marketCargo';
import { marketSegmentWalkable } from './marketCollision';
import { marketSpecialists } from './marketSpecialists';
import { marketDefinition } from './protocol';
import type { GuildItem } from './guildProtocol';

function snapshot(item: GuildItem, now: number, arrivesAt = 60_000) {
  const shipment = { id: 'batch-17', departedAt: 0, arrivesAt, quantity: 3, expedited: arrivesAt < 60_000 };
  return { now, routes: [{ item, shipment }] };
}

describe('Street freight', () => {
  it('passes complete loads through clear lanes to the actual receiving shops', () => {
    const counters = { 'copper-ore': marketSpecialists['copper-factor'], 'rough-hide': marketSpecialists['loom-broker'],
      'glass-sand': marketSpecialists['glass-cutter'], 'salt-crate': marketDefinition.positions.windscar };
    for (const [item, points] of Object.entries(cargoStreets)) {
      for (const [i, [x, z]] of points.entries()) {
        if (i === 0) continue;
        const [px, pz] = points[i - 1];
        expect(marketSegmentWalkable({ x: px, z: pz }, { x, z }, .9), item + ' bend ' + i).toBe(true);
      }
      const outbound = item === 'storm-filter';
      const [x, z] = outbound ? points[0] : points.at(-1)!;
      const stop = outbound ? marketDefinition.positions.glasswind : counters[item as keyof typeof counters];
      expect(Math.hypot(x - stop.x, z - stop.z)).toBeLessThan(2.1);
    }
  });

  it('uses server time and only displays the visible part of an active shipment', () => {
    const incoming = syncStreetFreight(snapshot('rough-hide', 10_000), undefined, 0);
    expect(sampleStreetFreight(incoming, 0)).toEqual([]);
    expect(sampleStreetFreight(incoming, 27_000)).toHaveLength(1);
    expect(sampleStreetFreight(incoming, 50_000)).toEqual([]);
    const outgoing = syncStreetFreight(snapshot('storm-filter', 10_000), undefined, 0);
    expect(sampleStreetFreight(outgoing, 0)).toHaveLength(1);
    expect(sampleStreetFreight(outgoing, 20_000)).toEqual([]);
    expect(syncStreetFreight(undefined, incoming).loads).toEqual([]);
  });

  it('accelerates without teleporting on priority dispatch and retains progress across polls', () => {
    const onRoad = syncStreetFreight(snapshot('glass-sand', 35_000), undefined, 0);
    const before = sampleStreetFreight(onRoad, 5_000);
    const fast = syncStreetFreight(snapshot('glass-sand', 40_000, 50_000), onRoad, 5_000);
    expect(sampleStreetFreight(fast, 5_000)).toEqual(before);
    const refreshed = syncStreetFreight(snapshot('glass-sand', 45_000, 50_000), fast, 10_000);
    expect(sampleStreetFreight(refreshed, 10_000)).toEqual(sampleStreetFreight(fast, 10_000));
    expect(sampleStreetFreight(refreshed, 10_000)[0].distance).toBeGreaterThan(sampleStreetFreight(onRoad, 10_000)[0].distance);
    expect(sampleStreetFreight(refreshed, 15_000)).toEqual([]);
  });
});
