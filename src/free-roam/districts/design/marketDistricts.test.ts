import { describe, expect, it } from 'vitest';
import { advanceFoot, canLand, dismountPoint, fitsVehicle } from '../../sim/collision';
import { attachRider } from '../../sim/movement';
import type { Point, RoamSnapshot } from '../../sim/types';
import { createRoam, EMPTY_INPUT, stepRoam } from '../../sim/world';
import { crewPose } from '../crew';
import type { DistrictPreview } from '../model';
import { districtRun, stationPosition, workAt } from '../simulation';
import { marketDistrictLandmarks, marketDistrictOutput } from './marketDistrictArt';
import { marketDistricts } from './marketDistricts';

type MarketDistrict = 'court' | 'flats' | 'east';
const preview = (id: MarketDistrict, variant: DistrictPreview['variant'], changed: boolean) =>
  createRoam('settlement', { preview: { id, variant, changed } });

function choose(world: RoamSnapshot, ...choices: string[]) {
  for (const choice of choices) {
    const work = workAt(world.district!)!;
    const at = stationPosition(work.station);
    const player = { ...world.player, ...at, speed: 0, ride: 'foot' } as const;
    const cart = { ...world.vehicles.cart, ...at, speed: 0 };
    if (work.station.ride === 'driver') {
      world = { ...world, vehicles: { ...world.vehicles, cart }, player: attachRider(player, cart, 'driver') };
    } else {
      world = { ...world, player };
    }
    if (!world.district?.opened) world = stepRoam(world, { ...EMPTY_INPUT, interact: true });
    expect(world.district?.opened, work.stage.id).toBe(work.stage.id);
    const count = world.district!.steps;
    world = stepRoam(world, { ...EMPTY_INPUT, districtChoice: choice });
    expect(world.district?.steps, choice).toBe(count + 1);
  }
  return world;
}

function walk(world: RoamSnapshot, waypoints: readonly Point[], live = false) {
  for (const goal of waypoints) {
    for (let tick = 0; tick < 950; tick++) {
      const x = goal.x - world.player.x, z = goal.z - world.player.z;
      const length = Math.hypot(x, z);
      if (length < .062) break;
      if (live) world = stepRoam(world, { ...EMPTY_INPUT, x: x / length, z: z / length });
      else {
        const scale = Math.min(length, .075) / length;
        const position = advanceFoot(world, world.player, x * scale, z * scale);
        world = { ...world, player: { ...world.player, ...position } };
      }
    }
    expect(Math.hypot(goal.x - world.player.x, goal.z - world.player.z), `walking to ${goal.x}, ${goal.z}`).toBeLessThan(.1);
  }
  return world;
}

function operate(world: RoamSnapshot, choice: string) {
  expect(world.prompt?.kind).toBe('district');
  world = stepRoam(world, { ...EMPTY_INPUT, interact: true });
  expect(world.district?.opened).toBeTruthy();
  return stepRoam(world, { ...EMPTY_INPUT, districtChoice: choice });
}

describe('Windscar market district prototypes', () => {
  it('routes the standalone starts to each raised workspace and keeps all stations solid and clear', () => {
    for (const design of marketDistricts) {
      const world = preview(design.id as MarketDistrict, 0, false);
      expect(canLand(world, world.player)).toBe(true);
      for (const station of design.stations) expect(canLand(world, stationPosition(station)), station.id).toBe(true);
      const high = walk(world, design.route);
      expect(high.player.y).toBeCloseTo({ court: 5.4, flats: 4.8, east: 7.2 }[design.id as MarketDistrict]);
      expect(walk(high, [...design.route].reverse()).player.y).toBeCloseTo(world.player.y);
    }
  });

  it('gives every market crew distinct dawn and daytime work spaces clear of structures', () => {
    for (const design of marketDistricts) {
      const world = preview(design.id as MarketDistrict, 0, false);
      for (const crew of design.crew ?? []) {
        const dawn = crewPose(design, crew, 370, .2), day = crewPose(design, crew, 370, .65);
        expect(Math.hypot(dawn.x - day.x, dawn.z - day.z), crew.id).toBeGreaterThan(1);
        for (const phase of [.2, .65, .93]) for (const tick of [0, 150, 320, 430, 525, 680, 810]) {
          expect(canLand(world, crewPose(design, crew, tick, phase)), crew.id).toBe(true);
        }
      }
    }
  });

  it('takes actual walking and interaction inputs from Court entry to the reinforced canopy payoff', () => {
    let world = walk(preview('court', 0, true), [{ x: -34.3, z: 17.4 }, { x: -34.3, z: 17.2 }], true);
    world = operate(world, 'read');
    world = walk(world, [{ x: -37.5, z: 11.6 }], true);
    world = operate(world, 'doubled');
    world = walk(world, [{ x: -37.5, z: 20 }, { x: -39.8, z: 19.2 }, { x: -40, z: 3 }, { x: -41, z: 3 }], true);
    world = operate(world, 'weave');
    world = operate(world, 'roof');
    world = walk(world, [{ x: -40, z: 3 }, { x: -24, z: 3 }], true);
    world = operate(world, 'hang');
    expect(districtRun(world, 'court')).toMatchObject({ completed: true, attempts: 0,
      facts: { cloth: 'doubled', yarn: 2, path: 'roof', awning: 'storm-cover', delivered: 1 } });
  });

  it('recasts a light Court roll for the arcade and switches the second prototype’s correct fitting', () => {
    const light = choose(preview('court', 0, true), 'read', 'open', 'roof', 'arcade', 'hang');
    expect(districtRun(light, 'court')).toMatchObject({ completed: true, attempts: 1,
      facts: { cloth: 'open', yarn: 1, path: 'arcade', awning: 'market-shade' } });
    const arcade = choose(preview('court', 1, false), 'accept', 'ties', 'fit');
    const gust = choose(preview('court', 1, true), 'accept', 'ties', 'strap', 'fit');
    expect(districtRun(arcade, 'court')).toMatchObject({ completed: true, attempts: 0,
      facts: { awning: 'market-shade', rig: 'runner', fulfilled: 1 } });
    expect(districtRun(gust, 'court')).toMatchObject({ completed: true, attempts: 1,
      facts: { awning: 'storm-cover', rig: 'reefing', fulfilled: 1 } });
  });

  it('recovers a wet Glasswind batch, corrects the sort, and produces a smaller premium lot', () => {
    const coarse = choose(preview('flats', 0, false), 'coarse', 'sample', 'coarse', 'seal', 'dispatch');
    const fine = choose(preview('flats', 0, true), 'fine', 'sample', 'release', 'sample', 'coarse', 'fine', 'seal', 'dispatch');
    expect(districtRun(coarse, 'flats')).toMatchObject({ completed: true, attempts: 0,
      facts: { grade: 'coarse', crates: 2, sealed: 1, fulfilled: 1 } });
    expect(districtRun(fine, 'flats')).toMatchObject({ completed: true, attempts: 2,
      facts: { grade: 'fine', drained: 1, crates: 1, sealed: 1, fulfilled: 1 } });
    const repeated = stepRoam(fine, { ...EMPTY_INPUT, districtChoice: 'dispatch' });
    expect(repeated.district?.steps).toBe(fine.district?.steps);
  });

  it('makes Glasswind’s rotation apply the wet-day gate sequence before the premium tally', () => {
    const coarse = choose(preview('flats', 1, true), 'take', 'feed', 'record');
    const dry = choose(preview('flats', 1, false), 'take', 'drain', 'record');
    const drained = choose(preview('flats', 1, true), 'take', 'finish-drain', 'drain', 'finish-drain', 'record');
    expect(districtRun(coarse, 'flats')).toMatchObject({ completed: true, attempts: 0, facts: { turn: 'filled', crates: 2 } });
    expect(districtRun(dry, 'flats')).toMatchObject({ completed: true, attempts: 0, facts: { turn: 'drained', crates: 1 } });
    expect(districtRun(drained, 'flats')).toMatchObject({ completed: true, attempts: 1, facts: { turn: 'drained', waterSettled: 1, crates: 1 } });
  });

  it('retains an unfinished lot when the player closes a station and walks away', () => {
    let world = choose(preview('flats', 0, false), 'coarse', 'sample');
    world = walk(world, [{ x: 67.4, z: 124.6 }], true);
    world = stepRoam(world, { ...EMPTY_INPUT, interact: true });
    expect(world.district?.opened).toBe('sort');
    world = stepRoam(world, { ...EMPTY_INPUT, districtChoice: 'close' });
    world = walk(world, [{ x: 69.1, z: 128.8 }], true);
    world = stepRoam(world, { ...EMPTY_INPUT, districtChoice: 'coarse' });
    expect(districtRun(world, 'flats')).toMatchObject({ stage: 'sort', completed: false, facts: { grade: 'coarse', crates: 2 } });
    world = walk(world, [{ x: 67.4, z: 124.6 }], true);
    world = operate(world, 'coarse');
    expect(districtRun(world, 'flats')?.stage).toBe('pack');
  });

  it('drives East’s physical cart onto the scale and allows a safe park and dismount', () => {
    let world = choose(preview('east', 0, true), 'read', 'mixed');
    world = walk(world, [{ x: 74.2, z: 31.6 }], true);
    world = stepRoam(world, { ...EMPTY_INPUT });
    expect(world.prompt?.kind).toBe('drive');
    world = stepRoam(world, { ...EMPTY_INPUT, interact: true });
    expect(world.player.ride).toBe('driver');
    for (let i = 0; i < 180 && world.vehicles.cart.z > 26.2; i++) {
      world = stepRoam(world, { ...EMPTY_INPUT, z: -1 });
      expect(fitsVehicle(world, world.vehicles.cart, 'cart')).toBe(true);
    }
    for (let i = 0; i < 59; i++) world = stepRoam(world);
    expect(world.vehicles.cart.speed).toBe(0);
    world = operate(world, 'weigh');
    expect(districtRun(world, 'east')?.stage).toBe('seal');
    expect(dismountPoint(world, world.vehicles.cart)).not.toBeNull();
    world = stepRoam(world, { ...EMPTY_INPUT, interact: true });
    expect(world.player.ride).toBe('foot');
  });

  it('reweighs after overloading or tipping and changes the load to match the road condition', () => {
    const full = choose(preview('east', 0, false), 'read', 'salt', 'weigh', 'seal');
    const rough = choose(preview('east', 0, true), 'read', 'salt', 'weigh', 'rear', 'weigh', 'mixed', 'weigh', 'seal');
    expect(districtRun(full, 'east')).toMatchObject({ completed: true, attempts: 0, facts: { weight: 4, crates: 2, dispatched: 1 } });
    expect(districtRun(rough, 'east')).toMatchObject({ completed: true, attempts: 2, facts: { weight: 3, crates: 1, balanced: 1, dispatched: 1 } });
  });

  it('lets East recover a constrained express booking by splitting or taking covered space', () => {
    const direct = choose(preview('east', 1, false), 'read', 'express-both', 'stamp');
    const split = choose(preview('east', 1, true), 'read', 'express-both', 'express-small', 'stamp');
    const held = choose(preview('east', 1, true), 'read', 'covered', 'stamp');
    expect(districtRun(direct, 'east')).toMatchObject({ completed: true, attempts: 0, facts: { lane: 'express', crates: 2 } });
    expect(districtRun(split, 'east')).toMatchObject({ completed: true, attempts: 1, facts: { lane: 'express', crates: 1, held: 1 } });
    expect(districtRun(held, 'east')).toMatchObject({ completed: true, attempts: 0, facts: { lane: 'covered', crates: 2 } });
  });

  it('renders the actual receiving site and cargo count for different results', () => {
    const [court, flats, east] = marketDistricts;
    const output = (index: number, world: RoamSnapshot) => {
      const design = marketDistricts[index];
      return marketDistrictOutput(design, districtRun(world, design.id)!, 'basin');
    };
    const roof = output(0, choose(preview('court', 0, true), 'read', 'doubled', 'weave', 'roof', 'hang'));
    const arcade = output(0, choose(preview('court', 0, true), 'read', 'open', 'arcade', 'hang'));
    expect(roof[0]).toMatchObject({ x: -24, y: 5.4 });
    expect(arcade[0]).toMatchObject({ x: -26.6, y: 0 });
    const coarse = output(1, choose(preview('flats', 1, false), 'take', 'feed', 'record'));
    const fine = output(1, choose(preview('flats', 1, false), 'take', 'drain', 'record'));
    const cargo = (art: typeof coarse) => art.find(({ id }) => id === 'market-district-finished-salt')!;
    expect(cargo(coarse).boxes.length).toBe(2 * cargo(fine).boxes.length);
    const split = output(2, choose(preview('east', 1, true), 'read', 'express-small', 'stamp'));
    const covered = output(2, choose(preview('east', 1, true), 'read', 'covered', 'stamp'));
    expect(split[0]).toMatchObject({ x: 71.4, z: 32.1 });
    expect(split[1]).toMatchObject({ id: 'market-district-held-crate', x: 79.2 });
    expect(covered[0]).toMatchObject({ x: 79.2, z: 35.8 });
    for (const design of [court, flats, east]) {
      expect(marketDistrictLandmarks(design.id, 'basin').length).toBeGreaterThan(2);
      expect(marketDistrictLandmarks(design.id, 'cistern')).toHaveLength(0);
    }
  });
});
