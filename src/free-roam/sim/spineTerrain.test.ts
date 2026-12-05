import { describe, expect, it } from 'vitest';
import { advanceFoot, blocked, canLand } from './collision';
import { beginFlight, fly } from './movement';
import { SPINE_SURFACES, supportBelow, type Surface } from './spineSurfaces';
import { SPINE_GRADED_PATHS } from './spineTerrain';
import { FLIGHT_CEILING, GROUND_TILE_SIZE, groundHeight } from './terrain';
import type { Position } from './types';
import { createRoam, EMPTY_INPUT } from './world';

function endOfRamp(ramp: Surface, high: boolean): Position {
  const axis = ramp.axis!;
  const direction = (ramp.toY! > ramp.y ? 1 : -1) * (high ? 1 : -1);
  const end = { x: ramp.x, y: high ? Math.max(ramp.y, ramp.toY!) : Math.min(ramp.y, ramp.toY!), z: ramp.z };
  end[axis] += direction * ((axis === 'x' ? ramp.w / 2 : ramp.d / 2) + 1);
  return end;
}

function walk(from: Position, to: Position) {
  const world = createRoam();
  let position = from;
  for (let tick = 0; tick < 450; tick++) {
    const dx = to.x - position.x, dz = to.z - position.z;
    const remaining = Math.hypot(dx, dz);
    if (remaining < .045) break;
    const scale = Math.min(remaining, .08) / remaining;
    position = advanceFoot(world, position, dx * scale, dz * scale);
  }
  return position;
}

describe('Wind and Water Spine terrain', () => {
  it('samples the same diagonal and vertices as the ground mesh', () => {
    const tile = GROUND_TILE_SIZE;
    for (const [x, z] of [[108, -126], [-130, 90], [-128, -92], [92, 132], [-44, 2]]) {
      const a = groundHeight(x, z), b = groundHeight(x, z + tile);
      const c = groundHeight(x + tile, z + tile), d = groundHeight(x + tile, z);
      expect(groundHeight(x + tile * .75, z + tile * .25)).toBeCloseTo(.25 * a + .5 * d + .25 * c, 7);
      expect(groundHeight(x + tile * .25, z + tile * .75)).toBeCloseTo(.25 * a + .5 * b + .25 * c, 7);
    }
  });

  for (const ramp of SPINE_SURFACES.filter(({ axis }) => axis)) {
    it(`walks both ways on ${ramp.id}`, () => {
      const low = endOfRamp(ramp, false), high = endOfRamp(ramp, true);
      low.y = groundHeight(low.x, low.z);
      const top = walk(low, high);
      expect(top.x, ramp.id).toBeCloseTo(high.x, 1);
      expect(top.z, ramp.id).toBeCloseTo(high.z, 1);
      expect(top.y, ramp.id).toBeCloseTo(high.y, 3);
      const bottom = walk(high, low);
      expect(bottom.x, ramp.id).toBeCloseTo(low.x, 1);
      expect(bottom.z, ramp.id).toBeCloseTo(low.z, 1);
      expect(bottom.y, ramp.id).toBeCloseTo(low.y, 3);
    });
  }

  for (const route of SPINE_GRADED_PATHS) {
    it(`reaches the next approach from ${route.id}`, () => {
      const [first, ...waypoints] = route.points;
      let position = { ...first, y: groundHeight(first.x, first.z) };
      for (const point of waypoints) {
        position = walk(position, point);
        expect(Math.hypot(position.x - point.x, position.z - point.z), route.id).toBeLessThan(.05);
      }
    });
  }

  it('keeps the lower canyon route open and distributes support by altitude', () => {
    const world = createRoam();
    const bridge = SPINE_SURFACES.find(({ id }) => id === 'canyon-skybridge')!;
    const { x, y, z } = bridge;
    expect(supportBelow('basin', x, z, 1)).toEqual({ id: null, y: 0 });
    expect(supportBelow('basin', x, z, y + .5)).toEqual({ id: bridge.id, y });
    expect(blocked(world, { x, y: 0, z })).toBe(false);
    expect(blocked(world, { x, y: y - .45, z })).toBe(true);
    expect(canLand(world, { x, y, z })).toBe(true);
    expect(canLand(world, { x, y, z: z + bridge.d / 2 - .08 })).toBe(false);
  });

  it('lands on the highest ridge roost and launches again below the flight ceiling', () => {
    const world = createRoam();
    const pad = SPINE_SURFACES.find(({ id }) => id === 'ridge-high-roost')!;
    const start = { ...world.player, x: pad.x, y: FLIGHT_CEILING, z: pad.z, ride: 'flight' } as const;
    let player = { ...start } as typeof world.player;
    for (let tick = 0; tick < 120 && player.ride === 'flight'; tick++) {
      player = fly({ ...world, player }, { ...EMPTY_INPUT, descend: true });
    }
    expect(player).toMatchObject({ ride: 'foot', y: pad.y });
    expect(beginFlight({ ...world, player })).toMatchObject({ ride: 'flight', y: pad.y + 1.25 });
  });
});
