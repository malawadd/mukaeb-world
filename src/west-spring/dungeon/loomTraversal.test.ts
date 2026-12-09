import { expect, it } from 'vitest';
import type { Point, RoamInput } from '../../free-roam/sim/types';
import { loomScenery } from './loomArt';
import { createLoomScene, loomSceneGuide, stepLoomScene } from './loomSimulation';

const neutral: RoamInput = { x: 0, z: 0, run: false, interact: false, attack: false, launch: false, ascend: false, descend: false };

it('walks the real workshop from the entry through proof, freight latch, split decision and sealed export', () => {
  const scene = loomScenery();
  let world = createLoomScene('crew', 85);
  function step(input: Partial<RoamInput> = {}) {
    world = stepLoomScene(world, { ...neutral, ...input }, scene);
  }
  function walk(...points: Point[]) {
    for (const point of points) {
      const distance = () => Math.hypot(world.player.x - point.x, world.player.z - point.z);
      for (let frame = 0; frame < 460 && distance() > .1; frame++) {
        step({ x: point.x - world.player.x, z: point.z - world.player.z });
      }
      expect(distance(), `next point ${point.x},${point.z}; player ${world.player.x},${world.player.z}`).toBeLessThanOrEqual(.1);
    }
  }
  function use(prompt: string) {
    expect(loomSceneGuide(world).prompt).toContain(prompt);
    step({ interact: true });
  }
  function wait(ticks: number) {
    for (let frame = 0; frame < ticks; frame++) step();
  }

  walk({ x: 7.25, z: 7.5 }, { x: 7.25, z: 3.8 }, { x: 8.42, z: 2.65 });
  use('Fit the amber test tile');
  wait(85);
  expect(world.loom.phase).toBe('lift');
  walk({ x: 7, z: 4 });
  use('Grip mirror');
  walk({ x: 7, z: .24 });
  use('Set mirror into the lift turn');
  walk({ x: 7, z: -9.5 });
  wait(145);
  use('Lock the raised freight tray');
  expect(world.loom.latch).toBe(true);
  walk({ x: 7, z: .24 });
  use('Grip mirror');
  walk({ x: 7, z: 4 });
  use('Set mirror into the east cradle');
  walk({ x: -5, z: 6.1 });
  use('Brace the crew screen');
  expect(world.loom.marks.amber).toBe(true);
  walk({ x: 0, z: 4 });
  use('Grip mirror');
  walk({ x: 0, z: .25 });
  use('Set mirror into the blue turn');
  wait(190);
  expect(world.loom.marks).toEqual({ amber: true, blue: true });
  walk({ x: 7.27, z: 5.7 });
  use('Release the paired blank');
  use('Inspect and seal the export lot');
  expect(world.loom.grade).toBe('paired');
  expect(world.cleared).toBe(true);
});
it('keeps a high camera boom inside the sidewalls near the shutter', () => {
  const chamber = loomScenery('workshop');
  expect(chamber.blocked({ x: -13.2, y: 7.5, z: 2.2 }, .22, .44)).toBe(true);
  expect(chamber.blocked({ x: -12.22, y: 0, z: 2.2 }, .39, 2.66)).toBe(false);
});

