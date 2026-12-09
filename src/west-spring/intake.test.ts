import { expect, it } from 'vitest';
import type { Point, RoamInput } from '../free-roam/sim/types';
import { intakeConnector, intakePaths, intakeReservoir, intakeSites } from './intakeLayout';
import { springBlocked } from './scenery';
import { canLandAt, createSpring, stepSpring } from './simulation';
import { springHeightAt } from './terrain';

const idle: RoamInput = { x: 0, z: 0, run: false, interact: false, launch: false, ascend: false, descend: false, attack: false, cast: false };

function follow(start: Point, route: readonly Point[]) {
  const base = createSpring();
  let world = { ...base, player: { ...base.player, ...start, y: springHeightAt(start.x, start.z) } };
  for (const to of route) {
    for (let tick = 0; tick < 650; tick++) {
      const x = to.x - world.player.x, z = to.z - world.player.z;
      if (Math.hypot(x, z) <= .11) break;
      world = stepSpring(world, { ...idle, x, z });
    }
    expect(Math.hypot(to.x - world.player.x, to.z - world.player.z), `walk to ${to.x}, ${to.z}`).toBeLessThanOrEqual(.11);
  }
  return world.player.y;
}

it('walks from the village through the sluice and around both reservoir banks', () => {
  const upper = follow(intakeConnector[0], [...intakeConnector.slice(1), ...intakePaths.approach.slice(1),
    intakeSites.register, intakeSites.technician, ...intakePaths.switchback.slice(1), ...intakePaths.upperWalk.slice(1)]);
  expect(upper).toBeGreaterThan(12.5);
  const low = follow(intakeSites.refuge, [...intakePaths.southBank.slice(0, -1).reverse(),
    intakeSites.counterweight, intakePaths.switchback[1], intakeSites.technician]);
  expect(low).toBeLessThan(2.8);
});

it('keeps the five-meter walking approaches clear and prevents landing in the header pool', () => {
  for (const path of Object.values(intakePaths)) for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i], dx = b.x - a.x, dz = b.z - a.z;
    const len = Math.hypot(dx, dz), slices = Math.ceil(len / .16);
    for (let n = 0; n <= slices; n++) for (const side of [-2.27, 0, 2.27]) {
      const x = a.x + dx * n / slices + dz / len * side, z = a.z + dz * n / slices - dx / len * side;
      expect(springBlocked({ x, z, y: springHeightAt(x, z) }, .31, 2.70), `clear at ${x.toFixed(2)}, ${z.toFixed(2)}`).toBe(false);
    }
  }
  const { x, z } = intakeReservoir;
  expect(canLandAt({ x, z, y: springHeightAt(x, z) })).toBe(false);
});
