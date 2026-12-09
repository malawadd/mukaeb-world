import { describe, expect, it } from 'vitest';
import type { Point } from '../../free-roam/sim/types';
import { animalHome, animalStations, createRooms, roomTide, roomsGuide, stepRooms, waterStations, waterTargets,
  type RoomActor, type RoomsState } from './rooms';

const at = (point: Point, id = 'local', interact = false, run = false): RoomActor => ({ ...point, id, interact, run, y: 0 });
const press = (point: Point, id?: string) => at(point, id, true);
const pause = at({ x: 0, z: 12 });
const tap = (state: RoomsState, ...party: RoomActor[]) => stepRooms(state, party, state.tick + 1);

function wait(state: RoomsState, frames: number, ...party: RoomActor[]) {
  for (let frame = 0; frame < frames; frame++) state = tap(state, ...(party.length ? party : [pause]));
  return state;
}

const valves = waterStations;
const operators = [at(valves.feed), at(valves.left, 'west'), at(valves.right, 'east')];
const action = (state: RoomsState, affected: 'feed' | 'left' | 'right') => {
  const index = { feed: 0, left: 1, right: 2 }[affected];
  return tap(state, ...operators.map((actor, i) => ({ ...actor, interact: index === i })));
};

function firstLatch(dry = false) {
  let state = tap(createRooms(dry), press(valves.feed), press(valves.left, 'west'), press(valves.right, 'east'));
  state = wait(state, 366, ...operators);
  state = action(action(state, 'feed'), 'feed');
  return wait(state, 111, ...operators);
}

function secondLatch(state: RoomsState) {
  const drain = state.water.dry ? 'left' : 'right';
  state = tap(state, ...operators.map(actor => ({ ...actor, interact: actor.id === 'local' || actor.id === (drain === 'left' ? 'west' : 'east') })));
  state = wait(state, 22, ...operators);
  state = action(state, drain);
  state = wait(state, 96, ...operators);
  state = action(action(state, 'feed'), 'feed');
  return wait(state, 112, ...operators);
}

describe('two-drum latch', () => {
  it('coordinates feed and both turnouts, then seats the asymmetric bronze latch', () => {
    const first = firstLatch();
    expect(first.room).toBe('water');
    expect(first.water.round).toBe(1);
    expect(first.water.leftFill).toBeCloseTo(first.water.rightFill, 4);
    expect(waterTargets(first.water)).toEqual({ left: 51, right: 25 });
    const next = secondLatch(first);
    expect(next.room).toBe('animal');
    expect(next.water.round).toBe(2);
    expect(next.water.leftFill).toBeGreaterThan(next.water.rightFill + 15);
    expect(next.animal.pup).toMatchObject({ ...animalHome, fear: 0, behavior: 'watching' });
  });

  it('uses the reverse demand after a dry start', () => {
    const first = firstLatch(true), next = secondLatch(first);
    expect(waterTargets(first.water)).toEqual({ left: 25, right: 51 });
    expect(next.room).toBe('animal');
    expect(next.water.rightFill).toBeGreaterThan(next.water.leftFill + 15);
  });

  it('warns before a pressure fault and vents the catch without losing the first latch', () => {
    let state = firstLatch();
    state = action(action(action(state, 'right'), 'feed'), 'feed');
    for (let i = 0; i < 370 && state.water.pressure < 74; i++) state = tap(state, ...operators);
    expect(roomsGuide(state, operators[0]).warning).toBe(true);
    expect(state.water.lockedUntil).toBe(0);
    for (let i = 0; i < 200 && !state.water.lockedUntil; i++) state = tap(state, ...operators);
    expect(state.water).toMatchObject({ round: 1, faults: 1, pressure: 100, inlet: 0 });
    expect(state.water.lockedUntil).toBeGreaterThan(state.tick);
    state = tap(state, press(valves.relief));
    expect(state.water.pressure).toBe(100);
    state = wait(state, 103);
    const fills = [state.water.leftFill, state.water.rightFill];
    state = tap(state, press(valves.relief));
    expect(state.water).toMatchObject({ lockedUntil: 0, pressure: 0, round: 1, leftFill: fills[0], rightFill: fills[1] });
  });

  it('lets one operator issue two delayed runner orders and still requires physical inlet control', () => {
    let state = tap(createRooms(), press(valves.relayLeft));
    state = tap(state, press(valves.relayRight));
    expect(state.water).toMatchObject({ left: 0, right: 0, leftFill: 0, rightFill: 0 });
    state = wait(state, 44);
    expect(state.water).toMatchObject({ left: 1, right: 1, leftFill: 0, rightFill: 0 });
    state = tap(state, press(valves.feed));
    state = wait(state, 364);
    state = tap(tap(state, press(valves.feed)), press(valves.feed));
    expect(wait(state, 111).water.round).toBe(1);
  });

  it('closes the inlet directly without a surge, only when an operator is at the inlet', () => {
    const initial = tap(createRooms(), press(valves.feed), press(valves.left, 'west'), press(valves.right, 'east'));
    const metered = wait(initial, 365, ...operators);
    const away = tap(metered, { ...at(valves.left), cast: true });
    expect(away.water.inlet).toBe(1);
    const stopped = tap(away, { ...at(valves.feed), cast: true });
    expect(stopped.water).toMatchObject({ inlet: 0, leftFill: away.water.leftFill, rightFill: away.water.rightFill });
    expect(wait(stopped, 114).water.round).toBe(1);
  });

  it('resolves simultaneous actions by station and treats two operators on one control as one tap', () => {
    const actors = [press(valves.feed), press(valves.left, 'west'), press(valves.left, 'helper')];
    expect(tap(createRooms(), ...actors).water).toEqual(tap(createRooms(), ...actors.reverse()).water);
    expect(tap(createRooms(), ...actors).water.left).toBe(1);
  });
});

function lead(state: RoomsState, from: Point, to: Point) {
  const dx = to.x - from.x, dz = to.z - from.z, span = Math.hypot(dx, dz), count = Math.ceil(span / .064);
  for (let i = 1; i <= count; i++) state = tap(state, at({ x: from.x + dx * i / count, z: from.z + dz * i / count }));
  return state;
}

describe('brineback recall', () => {
  it('calls the runner and walks the brineback through two actual cuts to the hearth', () => {
    let state = secondLatch(firstLatch());
    state = tap(state, press(animalStations.bell));
    state = tap(state, press(animalHome));
    state = lead(state, animalHome, animalStations.hearth);
    state = wait(state, 35, at(animalStations.hearth));
    expect(state.animal.stage).toBe(2);
    expect(state.animal.aidReady).toBe(false);
    expect(state.animal.retreats).toBe(0);
    state = tap(state, press(animalStations.hearth));
    expect(state.room).toBe('complete');
    expect(state.animal.pup.behavior).toBe('rescued');
  });

  it('frightens the pup on a surge, then recovers through the side refuges', () => {
    const center = { x: 0, z: 0 };
    let state = tap(secondLatch(firstLatch()), press(animalHome));
    state = lead(state, animalHome, center);
    state = wait(state, 412, at(center));
    expect(state.animal.retreats).toBe(1);
    expect(state.animal.leader).toBeNull();
    state = wait(state, 170, at(center));
    expect(state.animal.pup).toMatchObject({ x: animalHome.x, fear: 0, behavior: 'sheltered' });
    expect(Math.abs(state.animal.pup.z - animalHome.z)).toBeLessThan(.35);
    const side = { x: -8, z: 8 }, north = { x: -8, z: -8 };
    state = tap(state, press(animalHome));
    state = lead(lead(lead(state, animalHome, side), side, north), north, animalStations.hearth);
    expect(state.animal.stage).toBe(2);
    expect(state.animal.retreats).toBe(1);
    state = wait(state, 36, at(animalStations.hearth));
    expect(tap(state, press(animalStations.hearth)).room).toBe('complete');
  });

  it('assigns the guide, diversion and shelter actions to separate participants', () => {
    let state = secondLatch(firstLatch());
    state = tap(state, press(animalHome, 'guide'), press(animalStations.sluice, 'diverter'), press(animalStations.keep, 'keeper'));
    expect(state.animal.leader).toBe('guide');
    expect(roomTide(state)).toBe('covered');
    expect(state.animal.spillHeldUntil).toBeGreaterThan(state.tick);
    expect(state.animal.notice).toContain('cannot smell');
    const hurtfulSprint = at({ x: 0, z: 7.2 }, 'guide', false, true);
    state = wait(state, 113, hurtfulSprint, at(animalStations.sluice, 'diverter'), at(animalStations.keep, 'keeper'));
    expect(state.animal.retreats).toBe(1);
  });
});
