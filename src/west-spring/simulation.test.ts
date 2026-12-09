import { expect, it } from 'vitest';
import type { Point, RoamInput } from '../free-roam/sim/types';
import { canLandAt, chooseSpring, createSpring, springPrompt, stepSpring, type SpringChoice, type SpringWorld } from './simulation';
import { springHeightAt } from './terrain';
import { freightArrived, freightPose, newVillage, villageTrade } from './village';
import { springBlocked } from './scenery';

const idle: RoamInput = { x: 0, z: 0, run: false, interact: false, launch: false, ascend: false, descend: false, attack: false, cast: false };
const point = (x: number, z: number): Point => ({ x, z });

function follow(start: SpringWorld, ...route: Point[]) {
  let world = start;
  for (const to of route) {
    for (let count = 0; count < 800; count++) {
      const x = to.x - world.player.x, z = to.z - world.player.z;
      if (Math.hypot(x, z) < .10) break;
      world = stepSpring(world, { ...idle, x, z });
    }
    expect(Math.hypot(to.x - world.player.x, to.z - world.player.z), `foot route at ${to.x}, ${to.z}`).toBeLessThan(.10);
  }
  return world;
}

function open(world: SpringWorld) {
  expect(springPrompt(world)).toBeTruthy();
  return stepSpring(world, { ...idle, interact: true });
}

function choose(world: SpringWorld, choice: SpringChoice) { return chooseSpring(open(world), choice); }

const arrival = [point(0, 22.2), point(3.4, 21.5)];
const west = [point(0, 17.2), point(-9.4, 16), point(-15.2, 12.9), point(-15.4, 7.9)];
const east = [point(3, 17.35), point(11, 16.4), point(16.4, 11), point(22.9, 8.6),
  point(26.4, 5.1), point(26.5, -14.8)];

it('carries a full kitchen harvest from the western shore back around the spring', () => {
  let world = choose(follow(createSpring(), ...arrival), 'garden');
  world = follow(world, ...west);
  world = choose(world, 'short');
  expect(world.stage).toBe('gate');
  expect(world.notice).toContain('first roots');
  world = chooseSpring(world, 'long');
  expect(world.stage).toBe('harvest');
  world = choose(follow(world, point(-15.4, 13.2), point(-16.2, 15.65)), 'pick');
  expect(world.units).toBe(5);
  world = stepSpring(world, { ...idle, launch: true });
  expect(world.player.ride).toBe('foot');
  world = choose(follow(world, point(-15.2, 16.2), point(1, 17.1), point(12.6, 16.3), point(17.1, 15.65)), 'pack');
  expect(world.stage).toBe('done');
  expect(world.notice).toContain('5 herb bundles');
});

it('climbs the eastern ramp under its own movement and recovers from an overdraw on the dry shift', () => {
  let world = choose(follow(createSpring(true), ...arrival), 'orchard');
  world = follow(world, ...east);
  expect(world.player.y).toBeGreaterThan(9.7);
  world = choose(world, 'long');
  expect(world.stage).toBe('gate');
  expect(world.notice).toContain('below the intake');
  world = chooseSpring(world, 'short');
  world = choose(follow(world, point(26.6, -21.8)), 'pick');
  world = choose(follow(world, ...[...east].reverse().slice(0, 5), point(16.8, 15.9)), 'pack');
  expect(world.stage).toBe('done');
  expect(world.notice).toContain('2 fruit baskets');
});

it('permits launching at the arrival and keeps the great basin unlandable', () => {
  const world = createSpring();
  expect(canLandAt(world.player)).toBe(true);
  const lake = { x: 0, z: 1.5, y: springHeightAt(0, 1.5) };
  expect(canLandAt(lake)).toBe(false);
  const launched = stepSpring(world, { ...idle, launch: true });
  expect(launched.player.ride).toBe('flight');
  let landing = launched;
  for (let frame = 0; frame < 20; frame++) landing = stepSpring(landing, { ...idle, descend: true });
  expect(landing.player).toMatchObject({ ride: 'foot', x: world.player.x, z: world.player.z, y: world.player.y });
});

it('walks packed goods down the freight lane before one sale can pay out', () => {
  const state = { ...newVillage(), crop: { kind: 'orchard' as const, count: 3 }, dispatched: 90 };
  expect(villageTrade(state, 'market', 'sell-crop', false, 90)).toBeNull();
  for (let tick = 90; !freightArrived(state, tick); tick += 6) {
    const at = freightPose(state, tick)!;
    expect(springBlocked({ ...at, y: springHeightAt(at.x, at.z) }, .37, 2.66), `freight lane at ${at.x}, ${at.z}`).toBe(false);
  }
  const sold = villageTrade(state, 'market', 'sell-crop', false, 1100)!;
  expect(sold.state).toMatchObject({ marks: 9, produceSold: true });
  expect(villageTrade(sold.state, 'market', 'sell-crop', false, 1101)).toBeNull();
});

it('lets a reed screen serve a guest or sell for freight with distinct outcomes', () => {
  const held = villageTrade(newVillage(), 'weaver', 'take-mat', false, 0)!.state;
  const sold = villageTrade(held, 'market', 'sell-mat', false, 0)!.state;
  expect(sold).toMatchObject({ mat: 'sold', marks: 3 });
  expect(villageTrade(sold, 'guest', 'hang-mat', false, 0)).toBeNull();
  const helped = villageTrade(held, 'guest', 'hang-mat', false, 0)!.state;
  expect(helped.mat).toBe('hung');
  const lot = { ...helped, crop: { kind: 'garden' as const, count: 3 }, dispatched: 0 };
  expect(villageTrade(lot, 'market', 'sell-crop', true, 900)?.state.marks).toBe(7);
});
