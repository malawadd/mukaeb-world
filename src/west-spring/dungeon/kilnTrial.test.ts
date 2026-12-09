import { describe, expect, it } from 'vitest';
import type { Point } from '../../free-roam/sim/types';
import { createKiln, kilnBand, kilnGuide, kilnReleaseLine, kilnSectors, kilnStations, kilnStrikeWindow, stepKiln,
  type KilnActor, type KilnState, type Sector } from './kilnTrial';

const actor = (point: Point, actions: Partial<KilnActor> = {}): KilnActor =>
  ({ ...point, id: 'guest', y: 0, interact: false, attack: false, run: false, ...actions });
const crew = (state: KilnState, party: KilnActor[]) => stepKiln(state, party, state.tick + 1);
const tap = (state: KilnState, station: Point, id = 'guest') => crew(state, [actor(station, { interact: true, id })]);
const hit = (state: KilnState, station: Point) => crew(state, [actor(station, { attack: true })]);
function ticks(state: KilnState, count: number, party: KilnActor[] = []): KilnState {
  for (let n = 0; n < count; n++) state = crew(state, party);
  return state;
}

function cover(state: KilnState, sector: Sector) {
  const { low, high } = kilnBand(sector, state.fractures[sector].layers, state.dry);
  const point = kilnStations.bellows[sector], seam = kilnStations.seams[sector];
  const current = state.fractures[sector].temperature;
  if (current < low + 3 || current > high - 3) {
    state = tap(state, point);
    if (current > high - 3) state = tap(state, point);
    for (let frame = 0; frame < 600; frame++) {
      const temperature = state.fractures[sector].temperature;
      if (temperature > low + 5 && temperature < high - 4) break;
      state = ticks(state, 1);
    }
    while (state.bellows[sector]) state = tap(state, point);
  }
  state = tap(state, seam);
  expect(state.fractures[sector].phase).toBe('bonding');
  expect(kilnStrikeWindow(state.fractures[sector], state.tick)).toBe(false);
  state = hit(state, seam);
  expect(state.fractures[sector].phase).toBe('bonding');
  state = ticks(state, 60);
  expect(kilnStrikeWindow(state.fractures[sector], state.tick)).toBe(true);
  return hit(state, seam);
}

function sealKiln(dry = false) {
  let state = createKiln(dry);
  for (const sector of kilnSectors) {
    state = tap(state, kilnStations.prep);
    state = cover(state, sector);
    state = cover(state, sector);
    expect(state.fractures[sector]).toMatchObject({ layers: 2, phase: 'sealed' });
  }
  expect(state.phase).toBe('release');
  return state;
}

function setVent(state: KilnState, sector: Sector, mode: 0 | 1 | 2) {
  while (state.bellows[sector] !== mode) state = tap(state, kilnStations.bellows[sector]);
  return state;
}

describe('Ashglass Kiln workstations', () => {
  it('banks active heat without cycling through cold draw or consuming a ward', () => {
    const fan = kilnStations.bellows.west;
    const heating = ticks(tap(createKiln(), fan), 128);
    expect(kilnGuide(heating, actor(fan)).strike).toBe('Bank heat');
    const banked = crew(heating, [actor(fan, { attack: true })]);
    expect(banked.bellows.west).toBe(0);
    expect(banked.wards.guest).toBeUndefined();
    expect(ticks(banked, 170).fractures.west.temperature).toBeGreaterThan(48);
  });
  it.each([false, true])('sets two timed coats with different thermal bands before ventilation, dry=%s', dry => {
    const state = sealKiln(dry);
    expect(state.glazeFaults).toBe(0);
    expect(state.carriers.guest).toBe(0);
    expect(kilnGuide(state, actor(kilnStations.prep)).objective).toContain(dry ? 'east' : 'west');
  });

  it('keeps prior work when a coat warps and allows the sword to scrape it off', () => {
    let state = tap(createKiln(), kilnStations.prep);
    state = cover(state, 'east');
    state = tap(state, kilnStations.bellows.east);
    while (state.fractures.east.temperature < 62) state = ticks(state, 1);
    state = tap(state, kilnStations.seams.east);
    expect(state.fractures.east.phase).toBe('bonding');
    state = ticks(state, 155);
    expect(state.fractures.east).toMatchObject({ layers: 1, phase: 'warped' });
    expect(state.glazeFaults).toBe(1);
    state = hit(state, kilnStations.seams.east);
    expect(state.fractures.east).toMatchObject({ layers: 1, phase: 'bare' });
  });

  it('allows three players to work one tick together and counts contested input once', () => {
    const party = [actor(kilnStations.bellows.west, { interact: true, id: 'runner' }),
      actor(kilnStations.bellows.east, { interact: true, id: 'tender' }), actor(kilnStations.prep, { interact: true, id: 'setter' })];
    const state = crew(createKiln(), party);
    expect(state.bellows).toEqual({ west: 1, east: 1, north: 0 });
    expect(state.carriers.setter).toBe(2);
    const contested = [...party, actor(kilnStations.bellows.west, { interact: true, id: 'another' })];
    const outcome = crew(state, contested);
    expect(outcome.bellows.west).toBe(2);
    expect(crew(state, [...contested].reverse())).toEqual(outcome);
    expect(crew(state, [actor(kilnStations.bellows.west, { interact: true, y: 3 })]).bellows.west).toBe(1);
  });
});

describe('Cinderwing', () => {
  it('keeps the entrance apron safe while the crew reads the work order', () => {
    const start = actor({ x: 0, z: 12 });
    const reading = ticks(createKiln(), 600, [start]);
    expect(reading.cinderwing.behavior).toBe('gliding');
    expect(reading.hits).toEqual([]);
    expect(crew(reading, [{ ...start, z: 8 }]).cinderwing.behavior).toBe('warning');
  });
  it('commits to a warning line before sweeping and hits each actor once', () => {
    const person = actor({ x: 0, z: 2 });
    let state = ticks(createKiln(), 120, [person]);
    expect(state.cinderwing.behavior).toBe('warning');
    expect(state.cinderwing.target.z).toBeGreaterThan(person.z);
    const locked = state.cinderwing.target;
    state = ticks(state, 70, [actor({ x: 10, z: 10 }, { run: true })]);
    expect(state.cinderwing.target).toEqual(locked);
    let hits = 0;
    while (state.cinderwing.cycle === 0) {
      state = crew(state, [person]);
      hits += state.hits.length;
    }
    expect(hits).toBe(1);
  });

  it('tracks a sprint and honors a nearby shield ward for the whole group', () => {
    const shield = kilnStations.shields[0];
    const tender = actor(shield, { id: 'tender' }), runner = actor({ x: -7.2, z: .25 }, { id: 'runner', run: true });
    let state = ticks(createKiln(), 202, [tender, runner]);
    expect(state.cinderwing.target.x).toBeGreaterThan(runner.x);
    state = crew(state, [{ ...tender, ward: true }, runner]);
    expect(state.wards.tender?.radius).toBeGreaterThan(3);
    let hits = 0;
    while (state.cinderwing.cycle === 0) {
      state = crew(state, [tender, runner]);
      hits += state.hits.length;
    }
    expect(state.cinderwing.struck).toContain(runner.id);
    expect(hits).toBe(0);
  });
});

describe('Ashglass Kiln vent line', () => {
  it.each([false, true])('uses directed airflow, and a conflict can be recovered without losing a pocket, dry=%s', dry => {
    let state = sealKiln(dry);
    const [first, second] = kilnReleaseLine(dry) as readonly [Sector, Sector, Sector];
    state = setVent(state, second, 2);
    state = setVent(state, first, 1);
    state = ticks(state, 178);
    expect(state.releaseLeg).toBe(1);
    expect(state.cinderwing.x * (dry ? 1 : -1)).toBeGreaterThan(8);

    state = setVent(state, second, 1);
    state = ticks(state, 67);
    expect(state).toMatchObject({ ventFaults: 1, releaseLeg: 1 });
    expect(state.bellows[second]).toBe(0);
    state = setVent(state, first, 2);
    state = setVent(state, second, 1);
    state = ticks(state, 260);
    expect(state.releaseLeg).toBe(2);
    state = setVent(state, second, 2);
    state = setVent(state, 'north', 1);
    state = ticks(state, 210);
    expect(state.phase).toBe('complete');
    expect(state.cinderwing.behavior).toBe('gone');
    expect(state.cinderwing.z).toBeLessThan(-12.3);
  });

  it('lets a solo player call a runner, then requires their own push from the fan', () => {
    let state = sealKiln(true);
    state = tap(state, kilnStations.prep);
    expect(state.assist?.sector).toBe('west');
    state = ticks(state, 115);
    expect(state.bellows.west).toBe(2);
    expect(state.releaseLeg).toBe(0);
    state = setVent(state, 'east', 1);
    expect(ticks(state, 150).releaseLeg).toBe(1);
  });
});
