import { describe, expect, it } from 'vitest';
import type { Point, Position, RoamInput } from '../../free-roam/sim/types';
import { createGorge, gorgeEmptyInput, gorgeGuide, gorgeLayout, gorgeProgress, stepGorge,
  type GorgeActor, type GorgeState, type GorgeSurface } from './gorge';
import { gorgeScenery } from './gorgeArt';
import { gorgeStepPilot } from './gorgeMovement';
import { readGorgeCheckpoint } from '../quest/gorgeCheckpoint';

const { shelves, flag, rider, record, dispatch } = gorgeLayout;
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

function replay(initial = createGorge()) {
  let current = initial;
  function step(input: Partial<RoamInput> = {}, party?: GorgeActor[]) {
    current = stepGorge(current, party ?? [{ id: 'guest', input: { ...gorgeEmptyInput, ...input } }], current.tick + 1, gorgeScenery());
  }
  function walk(to: Point) {
    for (let frame = 0; frame < 470 && distance(current.pilots.guest, to) > .2; frame++) {
      const pilot = current.pilots.guest;
      step({ x: to.x - pilot.x, z: to.z - pilot.z });
    }
    expect(distance(current.pilots.guest, to), `walk ${to.x}/${to.z}`).toBeLessThan(.21);
  }
  function interact(label: string) {
    expect(gorgeGuide(current).prompt).toContain(label);
    step({ interact: true });
  }
  function fly(surface: GorgeSurface, dive = false) {
    const goal = surface === 'recovery' ? gorgeLayout.catchApproach : shelves[surface];
    let sample: Point & { y: number; speed: number; vY: number } = current.pilots.guest;
    let braking = false;
    for (let frame = 0; frame < 720; frame++) {
      const pilot = current.pilots.guest, gap = distance(pilot, goal);
      if (pilot.mode === 'ground' && pilot.surface === surface) return;
      if (pilot.mode === 'recover') throw Error(`Hard route to ${surface} at ${frame}: ${JSON.stringify(sample)}`);
      sample = { x: pilot.x, y: pilot.y, z: pilot.z, speed: pilot.speed, vY: pilot.vY };
      braking ||= gap < 9.2 && pilot.y >= goal.y + .28 && pilot.y < goal.y + 8.2;
      const descend = dive && pilot.y - goal.y > 6.3;
      step({ launch: pilot.mode === 'ground', x: gap > 1.1 ? goal.x - pilot.x : 0,
        z: gap > 1.1 ? goal.z - pilot.z : 0, ascend: braking, descend });
    }
    throw Error(`Could not reach ${surface}: ${JSON.stringify(current.pilots.guest)}`);
  }
  return { get current() { return current; }, step, interact, walk, fly };
}

describe('Where the Kites Land fixed-step play', () => {
  it('sets up the first approach before overshoot and catches a missed training flight near the practice deck', () => {
    const world = createGorge();
    const pilot = { ...world.pilots.guest, x: 0, z: 25, y: 21, speed: 11.8, mode: 'flight' as const,
      ride: 'flight' as const, surface: null };
    expect(gorgeGuide({ ...world, pilots: { guest: pilot } }).detail).toContain('Observation Shelf 12u ahead · 2.0u above deck · Flare now');
    const missed = { ...pilot, x: 13, z: 35, y: 3.04, vY: -5.15 };
    expect(gorgeStepPilot(world, 'guest', missed, gorgeEmptyInput, gorgeScenery())).toMatchObject({ mode: 'recover', surface: 'practice' });
  });

  it('lets the skimmer wake shift the real flight path while the same heading is held', () => {
    const world = createGorge();
    const pilot = { ...world.pilots.guest, x: 0, y: 41, z: -34, speed: 10, mode: 'flight' as const,
      ride: 'flight' as const, surface: null };
    const wake = { from: { x: -3, y: 41, z: -34 }, to: { x: 3, y: 41, z: -34 }, width: 2.35 };
    const moving = { ...world, skimmer: { ...world.skimmer, mode: 'glide' as const, side: 1 as const, wake } };
    const calm = gorgeStepPilot(world, 'guest', pilot, gorgeEmptyInput, gorgeScenery());
    const disturbed = gorgeStepPilot(moving, 'guest', pilot, gorgeEmptyInput, gorgeScenery());
    expect(disturbed.x - calm.x).toBeCloseTo(.06);
  });

  it('launches a neutral windframe down the selected notch line and keeps explicit steering available', () => {
    const returning = createGorge({}, { phase: 'return', surveyed: true, route: 'saddle',
      rider: 'secured', record: true, drops: 0, outcome: null, returnLine: 'catch' });
    const game = replay(returning);
    game.step({ launch: true });
    const { guest } = game.current.pilots;
    expect(guest.yaw).toBeCloseTo(Math.atan2(gorgeLayout.catchApproach.x - guest.x, gorgeLayout.catchApproach.z - guest.z));
    expect(gorgeGuide(game.current).detail).toMatch(/Catch Shelf .* ahead/);
    for (let tick = 0; tick < 560 && game.current.pilots.guest.mode === 'flight'; tick++) {
      const above = game.current.pilots.guest.y - gorgeLayout.catchApproach.y;
      game.step({ descend: above > 6.3, ascend: above <= 6.3 });
    }
    expect(game.current.pilots.guest).toMatchObject({ mode: 'ground', surface: 'recovery' });
    expect(game.current.drops).toBe(0);
    expect(gorgeStepPilot(returning, 'guest', returning.pilots.guest, { ...gorgeEmptyInput, launch: true, x: 1 }).yaw).toBeCloseTo(Math.PI / 2);
  });

  it.each([
    { lot: 'repair' as const, choice: 'windward' as const, result: 'refuge', reversed: true, practiceDrop: false },
    { lot: 'paired' as const, choice: 'saddle' as const, result: 'express', reversed: false, practiceDrop: true },
    { lot: 'paired' as const, choice: 'windward' as const, result: 'refuge', reversed: false, practiceDrop: false },
    { lot: 'repair' as const, choice: 'saddle' as const, result: 'express', reversed: false, practiceDrop: false },
  ])('flies a complete $choice expedition with the $lot receipt and lands the real rider and record', ({ lot, choice, result, reversed, practiceDrop }) => {
    const game = replay(createGorge({ lot, reversed }));
    if (practiceDrop) {
      game.step({ launch: true, x: 1 });
      for (let frame = 0; frame < 180 && game.current.pilots.guest.mode !== 'recover'; frame++) game.step({ x: 1, descend: true });
      expect(game.current).toMatchObject({ drops: 1, loadedDrops: 0 });
      for (let frame = 0; frame < 43; frame++) game.step();
    }
    game.fly('watch');
    game.walk(flag);
    game.interact('Read the clipped pennant');
    game.fly(choice);
    game.walk(shelves[choice]);
    game.interact(choice === 'windward' ? 'Secure the windward' : 'Secure the exposed');
    expect(game.current.route).toBe(choice);
    game.fly('notch');
    game.walk(record);
    game.interact('Collect the survey record');
    game.walk(rider);
    game.interact('Secure Azra');
    game.step({ cast: true });
    expect(game.current.rider.owner).toBe('guest');
    game.fly('depot', true);
    game.walk(dispatch);
    game.interact('Set the survey record');
    expect(createGorge({ lot }, gorgeProgress(game.current)).record).toMatchObject({ status: 'home', owner: null, ...dispatch });
    game.interact('Hand Azra over');
    expect(game.current).toMatchObject({ phase: 'clear', outcome: result,
      rider: { status: 'home', owner: null }, record: { status: 'home', owner: null } });
    expect(gorgeProgress(createGorge({ lot }, gorgeProgress(game.current)))).toEqual(gorgeProgress(game.current));
  });

  it('drops the physical load into a recoverable catch, then retains the rescue on re-entry', () => {
    const progress = { phase: 'return' as const, surveyed: true, route: 'saddle' as const,
      rider: 'secured' as const, record: true, drops: 0, outcome: null };
    const state = createGorge({ lot: 'paired' }, progress);
    const game = replay(state);
    game.step({ launch: true, z: -1 });
    for (let frame = 0; frame < 370 && game.current.pilots.guest.mode !== 'recover'; frame++) game.step({ z: -1, descend: true });
    expect(game.current.pilots.guest.mode).toBe('recover');
    expect(game.current).toMatchObject({ phase: 'return', outcome: null, drops: 1, loadedDrops: 1,
      rider: { status: 'catch', owner: null }, record: { status: 'catch', owner: null } });
    const loaded = gorgeProgress(game.current);
    const saved = readGorgeCheckpoint(JSON.parse(JSON.stringify(loaded)));
    expect(saved).toMatchObject({ riderCatch: loaded.riderCatch, recordCatch: loaded.recordCatch });
    expect(loaded.riderCatch).toBe(game.current.pilots.guest.last);
    const resumed = createGorge(state.options, saved);
    expect(resumed.rider).toEqual(game.current.rider);
    expect(resumed.record).toEqual(game.current.record);
    expect(resumed.pilots.guest.surface).toBe(loaded.riderCatch);
    for (let frame = 0; frame < 45; frame++) game.step();
    game.walk(game.current.record);
    game.interact('Collect the survey record');
    game.walk(game.current.rider);
    game.interact('Secure Azra');
    expect(game.current.rider.owner).toBe('guest');
    expect(createGorge(state.options, gorgeProgress(game.current))).toMatchObject({ phase: 'return',
      rider: { status: 'carried', owner: 'guest' }, record: { status: 'carried', owner: 'guest' }, drops: 1, loadedDrops: 1 });
    game.step({ cast: true });
    game.fly('depot', true);
    game.walk(dispatch);
    game.interact('Set the survey record');
    game.interact('Hand Azra over');
    expect(game.current.outcome).toBe('refuge');
  });

  it.each([false, true])('uses the Catch Shelf tow rail to finish the loaded return in reversed wind %s', reversed => {
    const state = createGorge({ lot: 'paired', reversed }, { phase: 'return', surveyed: true, route: 'saddle',
      rider: 'secured', record: true, drops: 1, loadedDrops: 1, riderCatch: 'recovery', recordCatch: 'recovery', outcome: null });
    const game = replay(state);
    game.walk(game.current.record);
    game.interact('Collect the survey record');
    game.walk(game.current.rider);
    game.interact('Secure Azra');
    game.step({ cast: true });
    game.walk(gorgeLayout.towRamp);
    expect(gorgeGuide(game.current).objective).toContain('Open the windframe on the tow rail');
    game.step({ launch: true });
    expect(game.current.pilots.guest).toMatchObject({ mode: 'flight', speed: 9.65, y: 14.65 });
    game.fly('depot');
    game.walk(dispatch);
    game.interact('Set the survey record');
    game.interact('Hand Azra over');
    expect(game.current).toMatchObject({ outcome: 'refuge', drops: 1, loadedDrops: 1 });
  });

  it.each([false, true])('chooses Catch Shelf in crosswind %s, retries the cable load, then brings the empty frame home', reversed => {
    const state = createGorge({ lot: 'paired', reversed }, { phase: 'return', surveyed: true, route: 'saddle',
      rider: 'secured', record: true, drops: 0, outcome: null });
    const game = replay(state);
    expect(gorgeGuide(game.current).attack).toMatch(/amber flag/);
    game.step({ attack: true });
    expect(game.current.returnLine).toBe('catch');
    game.fly('recovery', true);
    expect(game.current).toMatchObject({ loadedDrops: 0, rider: { owner: 'guest' } });
    game.walk(gorgeLayout.cargoDock);
    game.interact('Set Azra in the cable cradle');
    game.interact('Clip the survey record');
    const staged = readGorgeCheckpoint(JSON.parse(JSON.stringify(gorgeProgress(game.current))));
    expect(staged).toMatchObject({ rigFreight: 'both', returnLine: 'catch' });
    expect(createGorge(state.options, staged)).toMatchObject({ rider: { status: 'slung' }, record: { status: 'slung' } });
    game.walk(gorgeLayout.cargoBrake);
    game.step({ attack: true });
    for (let tick = 0; tick < 360 && game.current.rig.mode === 'haul'; tick++) game.step();
    expect(game.current).toMatchObject({ rig: { mode: 'rewind' }, rider: { status: 'slung' }, record: { status: 'slung' } });
    for (let tick = 0; tick < 125; tick++) game.step();
    expect(game.current.rig.mode).toBe('dock');
    game.step({ cast: true });
    for (let tick = 0; tick < 45; tick++) game.step();
    expect(game.current.net).toBe('open');
    game.step({ attack: true });
    for (let tick = 0; tick < 300 && game.current.rig.progress < .68; tick++) game.step();
    game.step({ attack: true });
    const midSpan = createGorge(state.options, readGorgeCheckpoint(gorgeProgress(game.current)));
    expect(midSpan.rig.mode).toBe('dock');
    expect(midSpan.pilots.guest.surface).toBe('recovery');
    for (let tick = 0; tick < 310 && game.current.rig.mode === 'haul'; tick++) game.step();
    expect(game.current).toMatchObject({ rig: { proved: true }, rider: { status: 'received' }, record: { status: 'home' } });
    const received = createGorge(state.options, readGorgeCheckpoint(gorgeProgress(game.current)));
    expect(received).toMatchObject({ rider: { status: 'received' }, record: { status: 'home' }, rig: { proved: true } });
    game.walk(gorgeLayout.towRamp);
    game.step({ launch: true });
    game.fly('depot');
    game.walk(dispatch);
    game.interact('Hand Azra over');
    expect(game.current).toMatchObject({ outcome: 'cable', loadedDrops: 0, phase: 'clear' });
    expect(readGorgeCheckpoint(gorgeProgress(game.current))?.outcome).toBe('cable');
  });

  it('lets three independent roles change the same simulation tick and gives the skimmer a moving wake', () => {
    const state = createGorge({ lot: 'repair' }, { phase: 'rescue', surveyed: true, route: 'windward',
      rider: 'waiting', record: false, drops: 0, outcome: null });
    const game = replay({ ...state, pilots: Object.fromEntries([
      ['guest', { ...state.pilots.guest, ...rider, surface: 'notch' }],
      ['reader', { ...state.pilots.guest, ...gorgeLayout.baffle, surface: 'watch' }],
      ['lander', { ...state.pilots.guest, ...gorgeLayout.net, surface: 'depot' }],
    ]) });
    const actor = (id: string, action: Partial<RoamInput> = {}): GorgeActor => ({ id, input: { ...gorgeEmptyInput, ...action } });
    game.step({}, [actor('reader', { attack: true }), actor('guest', { interact: true }), actor('lander', { attack: true })]);
    expect(game.current).toMatchObject({ phase: 'return', baffle: 'saddle', net: 'open', rider: { owner: 'guest' } });
    let told = false, wake: Position | undefined;
    for (let frame = 0; frame < 450; frame++) {
      game.step({}, [actor('reader'), actor('guest'), actor('lander')]);
      told ||= game.current.skimmer.mode === 'tell';
      if (!wake && game.current.skimmer.wake) wake = game.current.skimmer.wake.to;
    }
    expect(told).toBe(true);
    expect(wake).toBeDefined();
    expect(game.current.skimmer.x).not.toBe(wake?.x);
  });

  it.each([['azra-carrier', 'survey-carrier'], ['second-pilot', 'first-pilot']])(
    'credits a same-tick survey and rescue arrival regardless of the dispatcher id %s', (riderId, recordId) => {
      const state = createGorge({}, { phase: 'return', surveyed: true, route: 'saddle', rider: 'secured', record: true, drops: 0, outcome: null });
      const docked = { ...state.pilots.guest, ...dispatch, surface: 'depot' as const, last: 'depot' as const };
      const game = replay({ ...state, pilots: { [riderId]: docked, [recordId]: docked, third: docked },
        rider: { ...state.rider, owner: riderId }, record: { ...state.record, owner: recordId } });
      game.step({}, [riderId, 'third', recordId].map(id => ({ id, input: { ...gorgeEmptyInput, interact: id !== 'third' } })));
      expect(game.current).toMatchObject({ phase: 'clear', outcome: 'express', record: { status: 'home' }, rider: { status: 'home' } });
    });
});
