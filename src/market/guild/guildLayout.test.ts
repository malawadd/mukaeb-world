import { describe, expect, it } from 'vitest';
import { marketSegmentWalkable } from '../marketCollision';
import { guildCourtDoor, guildCrossing, guildDesks, guildGoodsLane, guildHall, guildPitches, guildPitchWaypoint } from './guildLayout';

describe('Traders Guild circulation', () => {
  it('keeps two independent footpaths clear between the gate and the archive', () => {
    for (const offset of [-2, -1, 0, 1, 2]) {
      const x = guildHall.x + offset;
      expect(marketSegmentWalkable({ x, z: guildCrossing.z }, { x, z: -28.1 }, .55)).toBe(true);
    }
  });

  it('leaves room for opposing carts at the crossroads and a clear turn to the six shops', () => {
    for (const offset of [-1, 0, 1]) {
      const z = guildCourtDoor.z + offset;
      expect(marketSegmentWalkable({ x: 7.3, z }, { x: guildGoodsLane.x, z }, .52)).toBe(true);
    }
    expect(marketSegmentWalkable({ x: guildGoodsLane.x, z: guildCourtDoor.z }, guildGoodsLane, .57)).toBe(true);
    for (const place of guildPitches.slice(0, 6)) {
      const waypoint = guildPitchWaypoint(place.pitch!)!;
      const bend = { x: waypoint.x, z: guildGoodsLane.z };
      expect(marketSegmentWalkable(guildGoodsLane, bend, .51)).toBe(true);
      expect(marketSegmentWalkable(bend, waypoint, .51)).toBe(true);
    }
  });

  it('separates service counters and leaves clear paths between the two pairs of clerks', () => {
    for (const a of guildDesks) {
      const visitor = a.publicPoint;
      expect(marketSegmentWalkable({ x: guildHall.x, z: visitor.z }, visitor, .53), a.name).toBe(true);
      for (const b of guildDesks) {
        if (a.id === b.id) continue;
        expect(Math.hypot(b.x - a.x, b.z - a.z)).toBeGreaterThan(9);
        expect(Math.hypot(b.publicPoint.x - visitor.x, b.publicPoint.z - visitor.z)).toBeGreaterThan(6);
      }
    }
  });
});
