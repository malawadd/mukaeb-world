import { expect, it } from 'vitest';
import type { Point, RoamInput } from '../free-roam/sim/types';
import { guesthouse } from './livingArchitecture';
import { createSpring, stepSpring, type SpringWorld } from './simulation';
import { springHeightAt } from './terrain';

const idle: RoamInput = { x: 0, z: 0, run: false, interact: false, launch: false, ascend: false, descend: false, attack: false, cast: false };

function walk(from: Point, ...route: Point[]) {
  const start = createSpring();
  let world: SpringWorld = { ...start, player: { ...start.player, ...from, y: springHeightAt(from.x, from.z) } };
  for (const to of route) {
    for (let tick = 0; tick < 400; tick++) {
      const x = to.x - world.player.x, z = to.z - world.player.z;
      if (Math.hypot(x, z) < .1) break;
      world = stepSpring(world, { ...idle, x, z });
    }
    expect(Math.hypot(world.player.x - to.x, world.player.z - to.z), `walkable at (${to.x}, ${to.z})`).toBeLessThan(.1);
  }
}

it('walks from the guesthouse arch to both furnished rooms and leaves through the courtyard side door', () => {
  const { entrance, court, reception, sittingRoom, southernDoor } = guesthouse;
  const receptionThreshold = { x: -21.85, z: 39.45 };
  const sittingThreshold = { x: -26.45, z: 46 };
  const porch = { x: -23.4, z: 46 };
  walk({ x: -12, z: entrance.z }, entrance, court, { x: -21.85, z: 42.6 }, receptionThreshold, reception,
    receptionThreshold, { x: -21.85, z: 42.6 }, court, porch, sittingThreshold, sittingRoom, sittingThreshold, porch,
    { x: -23.4, z: 50.5 }, { x: -20.65, z: 52 }, southernDoor, { x: -20.65, z: 54.4 });
});

it('walks through the growers hall from the covered packing yard to the service lane', () => {
  walk({ x: 17.1, z: 15.65 }, { x: 18.4, z: 14.55 }, { x: 21.75, z: 14.55 }, { x: 24.6, z: 14.6 },
    { x: 25.6, z: 19.45 }, { x: 25.6, z: 21.1 });
});
