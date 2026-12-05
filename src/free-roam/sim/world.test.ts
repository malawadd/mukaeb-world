import { describe, expect, it } from 'vitest';
import { blocked, canLand, dismountPoint, distance, fitsVehicle } from './collision';
import { ATTACK_CONTACT_TICK, ATTACK_TICKS } from './combat';
import { POINTS, ROADS, SHUTTLE_STOPS, ZONE_BLOCKS } from './layout';
import { BASIN_HALF, CHUNK_SIZE, FLIGHT_CEILING, groundHeight, heightAt, RIDGE_TRAIL } from './terrain';
import { shuttleAt, SHUTTLE_CYCLE_TICKS } from './traffic';
import type { Point, RoamInput, RoamSnapshot } from './types';
import { createRoam, EMPTY_INPUT, stepRoam } from './world';

const run = (world: RoamSnapshot, ticks = 1, controls: Partial<RoamInput> = {}) => {
  for (let i = 0; i < ticks; i++) world = stepRoam(world, { ...EMPTY_INPUT, ...controls });
  return world;
};

function place(world: RoamSnapshot, point: Point, yaw = Math.PI) {
  return { ...world, player: { ...world.player, ...point, y: heightAt(world.zone, point.x, point.z), yaw } };
}

function swing(world: RoamSnapshot) {
  return run(run(world, 1, { attack: true }), ATTACK_TICKS);
}

function prop(world: RoamSnapshot, id: string) {
  return world.breakables.find((object) => object.id === id)!;
}

describe('Windscar Basin simulation', () => {
  it('scales from walk to run and keeps diagonal motion normalized', () => {
    const start = createRoam();
    const walk = run(start, 60, { z: 1 });
    const running = run(start, 60, { z: 1, run: true });
    const diagonal = run(start, 60, { x: 1, z: 1 });
    expect(walk.player.z - start.player.z).toBeCloseTo(4.8);
    expect(running.player.z - start.player.z).toBeCloseTo(8.4);
    expect(distance(start.player, walk.player)).toBeCloseTo(distance(start.player, diagonal.player));
    expect(running.player.gait).toBe('run');
    expect(run(walk).player.gait).toBe('idle');
  });

  it('has a continuous ridge route, genuine elevation, and a bounded 24 × 24 outdoor chunk grid', () => {
    expect((BASIN_HALF * 2) / CHUNK_SIZE).toBe(24);
    const trail = RIDGE_TRAIL.at(-1)!;
    expect(groundHeight(trail.x, trail.z)).toBeCloseTo(36);
    const world = createRoam();
    for (let i = 1; i < RIDGE_TRAIL.length; i++) {
      const start = RIDGE_TRAIL[i - 1];
      const end = RIDGE_TRAIL[i];
      let y = groundHeight(start.x, start.z);
      for (let t = .05; t < 1; t += .05) {
        const x = start.x + (end.x - start.x) * t;
        const z = start.z + (end.z - start.z) * t;
        const next = groundHeight(x, z);
        expect(Math.abs(y - next)).toBeLessThan(.6);
        expect(blocked(world, { x, y: next, z })).toBe(false);
        y = next;
      }
    }

    const end = run(place(createRoam(), { x: 191, z: 0 }), 250, { x: 1, run: true });
    expect(end.player.x).toBeGreaterThan(191);
    expect(end.player.x).toBeLessThan(BASIN_HALF);
  });

  it('keeps the complete long wagon loop and canyon shortcut traversable', () => {
    const world = createRoam();
    for (const id of ['outer-road', 'canyon-cut']) {
      const { points } = ROADS.find((road) => road.id === id)!;
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1];
        const b = points[i];
        let previousY = groundHeight(a.x, a.z);
        for (let t = 0; t <= 1; t += .025) {
          const x = a.x + (b.x - a.x) * t;
          const z = a.z + (b.z - a.z) * t;
          const y = groundHeight(x, z);
          expect(blocked(world, { x, y, z }, id === 'outer-road' ? 1.06 : .37)).toBe(false);
          if (id === 'outer-road') expect(y).toBe(0);
          expect(Math.abs(y - previousY)).toBeLessThan(distance(a, b) * .025 * .91 + .01);
          previousY = y;
        }
      }
    }
  });

  it('blocks walking and landing inside new landmarks while leaving the cistern threshold clear', () => {
    const world = createRoam();
    for (const point of [{ x: 38.1, z: -56.7 }, { x: 66.5, z: -58.8 }, { x: 122.7, z: -124.6 }, { x: -23, z: 13 }]) {
      const position = { ...point, y: groundHeight(point.x, point.z) };
      expect(blocked(world, position)).toBe(true);
      expect(canLand(world, position)).toBe(false);
    }
    const threshold = place(world, { x: POINTS.portal.x, z: POINTS.portal.z + 1 });
    expect(canLand(threshold, threshold.player)).toBe(true);
    expect(run(threshold, 1, { interact: true }).zone).toBe('cistern');
  });

  it('talks to a landmark NPC, pauses the actor, then closes the conversation', () => {
    const atStablehand = place(createRoam(), { x: -1.8, z: 13 });
    const talking = run(atStablehand, 1, { interact: true });
    expect(talking.dialogue?.speaker).toContain('Nima');
    expect(run(talking, 30, { z: -1 }).player).toEqual(talking.player);
    expect(run(talking, 1, { interact: true }).dialogue).toBeNull();
  });

  it('attaches a rider, gallops, and only dismounts at a clear stop', () => {
    const start = place(createRoam(), { x: 3, z: 14 });
    const mounted = run(start, 1, { interact: true });
    expect(mounted.player.ride).toBe('horse');
    const fast = run(mounted, 90, { z: 1, run: true });
    expect(fast.player.speed).toBeCloseTo(16);
    expect(fast.player.y).toBeCloseTo(fast.vehicles.horse.y + 1.32);
    expect(fast.player.z).toBe(fast.vehicles.horse.z);
    const braking = run(fast, 1, { interact: true });
    expect(braking.player.dismountQueued).toBe(true);
    expect(braking.player.ride).toBe('horse');
    const dismounted = run(braking, 60);
    expect(dismounted.player.ride).toBe('foot');
    expect(blocked(dismounted, dismounted.player)).toBe(false);
    expect(dismounted.vehicles.horse.speed).toBe(0);
  });

  it('keeps the whole driven cart outside a solid building at approach speed', () => {
    let world = place(createRoam(), { x: 9, z: 15 });
    world = { ...world, vehicles: { ...world.vehicles, cart: { ...world.vehicles.cart, x: 8, yaw: Math.PI } } };
    const driven = run(world, 1, { interact: true });
    expect(driven.player.ride).toBe('driver');
    const collision = run(driven, 250, { z: -1 });
    const stable = ZONE_BLOCKS.basin.find(({ id }) => id === 'stable-wall')!;
    expect(collision.vehicles.cart.z).toBeGreaterThan(stable.z + stable.d / 2 + 1.65);
    expect(collision.vehicles.cart.z).toBeLessThan(driven.vehicles.cart.z);
    expect(collision.vehicles.cart.speed).toBe(0);
  });

  it('boards the autonomous cart at a stop and rejects exiting in transit', () => {
    const world = place(createRoam(), { x: -10, z: 14 });
    const aboard = run(world, 1, { interact: true });
    expect(aboard.player.ride).toBe('passenger');
    const transit = run(aboard, 520, { x: 1, z: -1 });
    expect(transit.vehicles.shuttle.stop).toBeNull();
    expect(transit.player.z).toBe(transit.vehicles.shuttle.z);
    expect(run(transit, 1, { interact: true }).player.ride).toBe('passenger');

    let arrival = transit;
    while (arrival.vehicles.shuttle.stop !== 1 && arrival.tick < 2000) arrival = run(arrival);
    expect(arrival.vehicles.shuttle.stop).toBe(1);
    expect(arrival.player.x).toBe(SHUTTLE_STOPS[1].x);
    expect(run(arrival, 1, { interact: true }).player.ride).toBe('foot');
  });

  it('keeps all parts of the shuttle outside the authored obstacles for its full loop', () => {
    const world = createRoam();
    const safeStops = new Set<number>();
    for (let tick = 0; tick < SHUTTLE_CYCLE_TICKS; tick++) {
      const vehicle = shuttleAt(tick);
      const next = shuttleAt(tick + 1);
      expect(Math.cos(next.yaw - vehicle.yaw)).toBeGreaterThan(.97);
      expect(fitsVehicle(world, vehicle, 'shuttle'), `shuttle at tick ${tick}`).toBe(true);
      if (vehicle.stop !== null && dismountPoint({ ...world, vehicles: { ...world.vehicles, shuttle: vehicle } }, vehicle)) {
        safeStops.add(vehicle.stop);
      }
    }
    expect(safeStops.size).toBe(SHUTTLE_STOPS.length);
  });

  it('launches, caps altitude, and descends onto a traversable mountain shelf', () => {
    const start = createRoam('ridge');
    const launched = run(start, 1, { launch: true });
    expect(launched.player.ride).toBe('flight');
    const raised = run(launched, 480, { ascend: true });
    expect(raised.player.y).toBe(FLIGHT_CEILING);
    const landed = run(raised, 440, { descend: true });
    expect(landed.player.ride).toBe('foot');
    expect(landed.player.y).toBeCloseTo(start.player.y);
    expect(landed.player.y).toBeGreaterThan(10);
    expect(run(createRoam('dungeon'), 1, { launch: true }).player.ride).toBe('foot');
  });

  it('only clears props at sword contact and retains the result through both portals', () => {
    const outside = place(createRoam(), { x: POINTS.portal.x, z: POINTS.portal.z + 1 });
    const indoors = run(outside, 1, { interact: true });
    expect(indoors.zone).toBe('cistern');
    const started = run(place(indoors, { x: 0, z: 13 }), 1, { attack: true });
    const windup = run(started, ATTACK_CONTACT_TICK - 1, { attack: true });
    expect(prop(windup, 'entry-pot').broken).toBe(false);
    const hit = run(windup, 1);
    expect(prop(hit, 'entry-pot').brokenTick).toBe(hit.tick);
    expect(prop(run(hit, ATTACK_TICKS - ATTACK_CONTACT_TICK), 'entry-pot').brokenTick).toBe(hit.tick);

    const ready = place(run(hit, ATTACK_TICKS), { x: 0, z: 1.65 });
    const twoSwings = swing(swing(ready));
    expect(prop(twoSwings, 'crumbly-gate').health).toBe(1);
    expect(blocked(twoSwings, { x: 0, y: 0, z: 0 })).toBe(true);
    const opened = swing(twoSwings);
    expect(prop(opened, 'crumbly-gate').broken).toBe(true);
    expect(blocked(opened, { x: 0, y: 0, z: 0 })).toBe(false);

    const exited = run(place(opened, { x: 0, z: 19 }), 1, { interact: true });
    expect(exited.zone).toBe('basin');
    const enteredAgain = run(place(exited, { x: 43, z: -49 }), 1, { interact: true });
    expect(enteredAgain.zone).toBe('cistern');
    expect(prop(enteredAgain, 'crumbly-gate').broken).toBe(true);
    expect(prop(enteredAgain, 'entry-pot').brokenTick).toBe(hit.tick);
  });

  it('applies one enemy hit per swing and retains defeated enemies when re-entering', () => {
    const start = createRoam('dungeon');
    const ready = place(start, { x: 2, z: 9 });
    const one = swing(ready);
    expect(one.monsters[0].health).toBe(2);
    const defeated = swing(swing(one));
    expect(defeated.monsters[0].mode).toBe('defeated');
    const exited = run(place(defeated, { x: 0, z: 19 }), 1, { interact: true });
    const entered = run(place(exited, { x: 43, z: -49 }), 1, { interact: true });
    expect(entered.monsters[0].health).toBe(0);
  });

  it('holds stable results across equivalent fixed-step input sequences', () => {
    const steps = Array.from({ length: 190 }, (_, i) => ({ ...EMPTY_INPUT, x: 1, z: i > 130 ? 1 : 0 }));
    const start = createRoam('road');
    const always = steps.reduce(stepRoam, start);
    const before = steps.slice(0, 90).reduce(stepRoam, start);
    const switched = steps.slice(90).reduce(stepRoam, JSON.parse(JSON.stringify(before)) as RoamSnapshot);
    expect(always).toEqual(switched);
  });
});
