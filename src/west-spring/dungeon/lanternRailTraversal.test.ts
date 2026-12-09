import { expect, it } from 'vitest';
import type { Point, RoamInput } from '../../free-roam/sim/types';
import { lanternScenery } from './lanternArt';
import { lanternRailLength } from './lanternRail';
import { createLantern, lanternGuide, stepLantern } from './lanternSimulation';

const neutral: RoamInput = { x: 0, z: 0, run: false, interact: false, attack: false, launch: false, ascend: false, descend: false };
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

it('carries two strapped packages from the yard through both actual rail chambers and restores the lock checkpoint', () => {
  let world = createLantern(false, 'reserve');
  function step(input: Partial<RoamInput> = {}) {
    world = stepLantern(world, { ...neutral, ...input }, lanternScenery(world.room));
  }
  function walk(...points: Point[]) {
    for (const point of points) {
      for (let frame = 0; frame < 460 && distance(world.player, point) > .1; frame++) {
        step({ x: point.x - world.player.x, z: point.z - world.player.z });
      }
      expect(distance(world.player, point), `next point ${point.x},${point.z}; player ${world.player.x},${world.player.z}`).toBeLessThanOrEqual(.1);
    }
  }
  function use(label: string) {
    expect(lanternGuide(world).prompt).toContain(label);
    step({ interact: true });
  }
  function drive(room: 'yard' | 'gallery') {
    let ordered = false;
    for (let frame = 0; world.room === room && frame < 1700; frame++) {
      const rail = world.rail;
      expect(rail.tram.stalled, rail.notice).toBeNull();
      if (rail.tram.progress >= lanternRailLength(room, rail.tram.branch) - .06) step({ interact: true });
      else if (lanternGuide(world).objective.includes('Glassbacks') && !ordered) { step({ cast: true }); ordered = true; }
      else step({ z: rail.tram.speed < 3.12 ? -1 : 0 });
    }
    expect(world.room).not.toBe(room);
  }

  walk({ x: -4.08, z: 13.14 }, { x: -4.08, z: 12.24 });
  use('Lift kiln seals');
  walk({ x: -1.71, z: 12.24 }, { x: -1.71, z: 11.65 });
  use('Set kiln seals');
  walk({ x: -1.71, z: 13.22 }, { x: 4.11, z: 13.22 }, { x: 4.11, z: 12.24 });
  use('Lift rootstock tray');
  walk({ x: 1.73, z: 12.24 }, { x: 1.73, z: 11.65 });
  use('Set rootstock tray');
  expect(lanternGuide(world).attack).toBe('Lash the trays');
  step({ attack: true });
  use('Board the tram');
  expect(world.player.ride).toBe('driver');
  drive('yard');
  expect(world).toMatchObject({ room: 'gallery', player: { x: 0, z: 13, ride: 'foot' },
    checkpoint: { room: 'gallery', cargo: { shipment: 'light', yard: 'bank', integrity: 100 } } });
  use('Board the tram');
  drive('gallery');
  expect(world).toMatchObject({ room: 'matron', player: { x: 0, z: 13, ride: 'foot' },
    checkpoint: { room: 'matron', cleared: 0, cargo: { shipment: 'light', yard: 'bank', gallery: 'quiet', integrity: 100 } } });
  expect(createLantern(true, 'reserve', world.checkpoint)).toMatchObject({ room: 'matron', dry: false, player: { x: 0, z: 13 } });
});
