import { describe, expect, it } from 'vitest';
import { canLand, distance } from '../collision';
import { ROADS } from '../layout';
import { groundHeight, nearestSegment } from '../terrain';
import type { Point, RoamSnapshot } from '../types';
import { createRoam, stepRoam } from '../world';
import { advanceFrontier, FRONTIER_POCKETS, frontierCombat } from './frontier';

function position(world: RoamSnapshot, point: Point): RoamSnapshot {
  return { ...world, player: { ...world.player, ...point, y: groundHeight(point.x, point.z) } };
}

function advance(world: RoamSnapshot, ticks: number) {
  let next = world;
  for (let index = 0; index < ticks; index++) next = stepRoam(next);
  return next;
}

describe('Windscar wildlife and frontier', () => {
  it('gives dawn skitters and night moths deterministic habitat and sighting rules', () => {
    const skitterBank = position(createRoam(), { x: -25, z: 13 });
    const dawn = stepRoam(skitterBank);
    expect(dawn.wildlife.sightings).toContain('salt-skitter');
    expect(dawn.wildlife.actors.some(({ activity }) => activity === 'gather')).toBe(true);
    expect(dawn.wildlife.actors.some(({ species }) => species === 'lantern-moth')).toBe(false);

    const dusk = position(dawn, { x: -24, z: 17 });
    const night = stepRoam({ ...dusk, tick: 23_040 });
    expect(night.wildlife.sightings).toContain('lantern-moth');
    const actor = dawn.wildlife.actors.find(({ species }) => species === 'salt-skitter')!;
    const nearSkitter = position(dawn, actor);
    const reaction = advance(nearSkitter, 16);
    expect(reaction.wildlife.actors.some(({ activity }) => activity === 'scatter')).toBe(true);
    expect(createRoam().wildlife.sightings).toEqual([]);
  });

  it('preserves discoveries on a frontier defeat and keeps recovery camps safe', () => {
    const start = createRoam();
    const pack = FRONTIER_POCKETS.find(({ id }) => id === 'ridge-pack')!;
    const exposed = position(start, { x: pack.center.x, z: pack.center.z + 1.35 });
    expect(frontierCombat(exposed)).toBe(true);
    const found = { ...exposed, player: { ...exposed.player, health: 1 }, field: { ...exposed.field, finds: ['soft-print'] } };
    const recovered = advance(found, 76);
    expect(recovered.player.health).toBe(4);
    expect(distance(recovered.player, pack.shelter)).toBeLessThan(.01);
    expect(recovered.field.finds).toEqual(['soft-print']);
    expect(frontierCombat(recovered)).toBe(false);
    expect(canLand(recovered, recovered.player)).toBe(true);
  });

  it('keeps hostiles in their encounter grounds and protects mounted travelers', () => {
    const start = createRoam();
    const pack = FRONTIER_POCKETS.find(({ id }) => id === 'watch-pack')!;
    const near = position(start, pack.center);
    let mounted: RoamSnapshot = { ...near, player: { ...near.player, ride: 'horse' } };
    for (let tick = 1; tick < 601; tick++) mounted = advanceFrontier({ ...mounted, tick });
    expect(mounted.player.health).toBe(4);
    expect(mounted.frontier.engaged).toBe(false);
    for (const enemy of mounted.frontier.enemies) {
      const home = FRONTIER_POCKETS.find(({ id }) => id === enemy.pocket)!;
      expect(distance(enemy, home.center)).toBeLessThanOrEqual(home.radius);
    }
    expect(frontierCombat(position(start, { x: 63, z: 29 }))).toBe(false);
  });

  it('keeps the den off the canyon shortcut and gives it a clear entrance', () => {
    const world = createRoam();
    const den = FRONTIER_POCKETS.find(({ id }) => id === 'canyon-den')!;
    const trail = ROADS.find(({ id }) => id === 'canyon-cut')!;
    expect(canLand(world, { ...den.center, y: groundHeight(den.center.x, den.center.z) })).toBe(true);
    for (let index = 1; index < trail.points.length; index++) {
      expect(nearestSegment(den.center.x, den.center.z, trail.points[index - 1], trail.points[index]).distance)
        .toBeGreaterThan(den.radius + trail.width * .5);
    }
  });
});
