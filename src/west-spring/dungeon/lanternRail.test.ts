import { describe, expect, it } from 'vitest';
import type { Player, Point, RoamInput } from '../../free-roam/sim/types';
import type { SpringScenery } from '../rendererTypes';
import { createLanternRail, lanternRailDismount, lanternRailFork, lanternRailGuide, lanternRailIntegrityMax,
  lanternRailLength, lanternRailSafeSpeed, lanternRailSeat, lanternRailStations as stations, lanternRailTrack, stepLanternRail, type LanternRailActor,
  type LanternRailCargo, type LanternRailStage, type LanternRailState } from './lanternRail';
import { vaultSpawn, walkVault } from './movement';
import { readLanternCheckpoint } from '../quest/lanternCheckpoint';

const floor: SpringScenery = { art: [], tiles: [], heightAt: () => 0,
  blocked: ({ x, z }, radius) => Math.abs(x) + radius > 16 || Math.abs(z) + radius > 16 };
const idle: RoamInput = { x: 0, z: 0, run: false, interact: false, attack: false, launch: false, ascend: false, descend: false };
const at = (id: string, point: Point, options: Partial<LanternRailActor> = {}): LanternRailActor =>
  ({ id, ...point, y: 0, interact: false, attack: false, cast: false, drive: 0, ...options });

function expedition(dry = false, cargo?: LanternRailCargo) {
  let state = createLanternRail(dry, cargo), player: Player = vaultSpawn(13);
  const read = () => state;
  const pose = () => player;
  function input(actions: Partial<RoamInput> = {}) {
    const controls = { ...idle, ...actions }, seated = state.tram.rider === 'guest';
    if (!seated) player = walkVault(player, controls, floor);
    const next = stepLanternRail(state, [at('guest', player, { y: player.y, interact: controls.interact, attack: controls.attack,
      cast: !!controls.cast, drive: -controls.z, run: controls.run })], state.tick + 1);
    if (state.room !== next.room) player = vaultSpawn(13);
    else if (next.tram.rider === 'guest') player = { ...player, ...lanternRailSeat(next) };
    else if (seated) player = { ...player, ...lanternRailDismount(next) };
    state = next;
  }
  function move(destination: Point) {
    for (let frame = 0; frame < 800; frame++) {
      const x = destination.x - player.x, z = destination.z - player.z;
      if (Math.hypot(x, z) <= .12) return;
      input({ x, z });
    }
    throw new Error(`Foot route to ${destination.x},${destination.z} blocked from ${player.x},${player.z}`);
  }
  function work(destination: Point) { move(destination); input({ interact: true }); }
  return { read, pose, input, move, work };
}

function load(game: ReturnType<typeof expedition>, ballast: boolean, iron: boolean, strap = true) {
  const { work } = game;
  work(stations.seal);
  work({ x: -1.7, z: 10.7 });
  work(stations.rootstock);
  work({ x: 1.7, z: 10.7 });
  if (strap) work(stations.strap);
  if (ballast) work(stations.ballast);
  if (iron) work(stations.switch);
  work({ x: 0, z: 12.4 });
}

function drive(game: ReturnType<typeof expedition>, stage: LanternRailStage, safeSpeed: number) {
  const { read, input } = game;
  for (let frame = 0; frame < 2100 && read().room === stage; frame++) {
    const state = read();
    if (state.tram.progress >= lanternRailLength(state.room, state.tram.branch) - .05) {
      input({ interact: true });
    } else if (state.tram.stalled) throw new Error(state.notice);
    else if (state.tram.brake) input({ attack: true });
    else if (lanternRailGuide(state, at('guest', game.pose())).objective.includes('Glassbacks') && !state.helper && state.herdYieldUntil < state.tick) input({ cast: true });
    else input({ z: state.tram.speed <= safeSpeed ? -1 : 0 });
  }
  expect(read().room).not.toBe(stage);
}

describe('Lantern Spur railway', () => {
  it('delivers a light shipment by the bank and quiet rails using real walking, seat movement and braking', () => {
    const game = expedition(), { read, pose, input, work } = game;
    load(game, false, false);
    expect(read().cargo.loaded).toEqual({ left: 'rootstock', right: 'seal' });
    expect(read().cargo.strap).toBe(100);
    expect(read().tram.rider).toBe('guest');
    const initial = pose();
    for (let i = 0; i < 70; i++) input({ z: -1 });
    expect(read().tram.progress).toBeGreaterThan(1.3);
    expect(pose().z).toBeLessThan(initial.z - 1.3);
    expect(pose().y).toBeCloseTo(lanternRailSeat(read()).y);
    const afterPull = read().tram.progress;
    for (let i = 0; i < 25; i++) input({});
    expect(read().tram.progress).toBeGreaterThan(afterPull + .45);
    input({ attack: true });
    for (let i = 0; i < 40; i++) input({ z: -1 });
    expect(read().tram.speed).toBe(0);
    drive(game, 'yard', 3.36);
    expect(read().prior).toMatchObject({ shipment: 'light', yard: 'bank', integrity: lanternRailIntegrityMax, sealSlot: 'right', strap: 100 });
    expect(read().room).toBe('gallery');
    expect(pose()).toMatchObject({ x: 0, z: 13 });
    expect(read().cargo.loaded).toEqual({ left: 'rootstock', right: 'seal' });
    work({ x: 0, z: 12.4 });
    drive(game, 'gallery', 3.32);
    expect(read().result).toMatchObject({ shipment: 'light', yard: 'bank', gallery: 'quiet', integrity: lanternRailIntegrityMax, sealSlot: 'right' });
  });

  it('has a recoverable wet iron slip and can restart the same tray without reloading', () => {
    const game = expedition(), { read, input, pose } = game;
    load(game, false, true, false);
    for (let frame = 0; frame < 900 && !read().tram.stalled; frame++) input({ z: -1, run: true });
    const stopped = read();
    expect(stopped.tram).toMatchObject({ stalled: 'slip', branch: 'iron', speed: 0, brake: true });
    expect(stopped.cargo.integrity).toBe(2);
    for (let frame = 0; frame < 180; frame++) input({ z: -1 });
    expect(read().cargo.integrity).toBe(2);
    input({ interact: true });
    expect(read().tram.rider).toBeNull();
    expect(pose()).toMatchObject(lanternRailDismount(read()));
    input({ attack: true });
    expect(read().tram.stalled).toBeNull();
    input({ interact: true });
    expect(read().tram.rider).toBe('guest');
    drive(game, 'yard', 2.25);
    expect(read().prior).toMatchObject({ shipment: 'light', yard: 'iron', integrity: 2 });
  });

  it('delivers a ballasted shipment from the dry switchback into the iron gallery', () => {
    const game = expedition(true), { read, work } = game;
    load(game, true, true);
    drive(game, 'yard', 3.12);
    work(stations.switch);
    work({ x: 0, z: 12.4 });
    drive(game, 'gallery', 3.12);
    expect(read().result).toMatchObject({ shipment: 'ballast', yard: 'iron', gallery: 'iron', integrity: lanternRailIntegrityMax });
  });

  it('backs to the shared rail, assigns the helper and chooses the other branch without a position jump', () => {
    const game = expedition(), { read, input } = game;
    load(game, false, true);
    for (let frame = 0; frame < 600 && read().tram.progress < 8; frame++) input({ z: read().tram.speed < 2.06 ? -1 : 0 });
    expect(read().tram).toMatchObject({ branch: 'iron', stalled: null });
    expect(read().tram.progress).toBeGreaterThan(lanternRailFork);
    for (let frame = 0; frame < 550 && read().tram.progress > 5.55; frame++) input({ z: 1 });
    input({ attack: true });
    for (let frame = 0; frame < 30; frame++) input();
    const before = lanternRailSeat(read());
    expect(before.x).toBeCloseTo(0);
    input({ cast: true });
    expect(read().helper?.job).toBe('switch');
    for (let frame = 0; frame < 50; frame++) input();
    expect(read().switch).toBe('bank');
    expect(lanternRailSeat(read())).toEqual(before);
    drive(game, 'yard', 3.3);
    expect(read().prior?.yard).toBe('bank');
  });

  it('uses the selected branch, ballast and outside weight to set the displayed safe speed', () => {
    const open = createLanternRail(false);
    const iron: LanternRailState = { ...open, switch: 'iron', tram: { ...open.tram, rider: 'guest', progress: 5.5 } };
    expect(lanternRailSafeSpeed(iron)).toBeLessThan(lanternRailSafeSpeed(open));
    const balanced = { ...iron, cargo: { ...iron.cargo, ballast: true } };
    expect(lanternRailSafeSpeed(balanced)).toBeGreaterThan(lanternRailSafeSpeed(iron));
    const left = { ...iron, cargo: { ...iron.cargo, loaded: { left: 'seal' as const, right: 'rootstock' as const } } };
    const right = { ...iron, cargo: { ...iron.cargo, loaded: { left: 'rootstock' as const, right: 'seal' as const } } };
    const speeds = Array.from({ length: 22 }, (_, step) => lanternRailFork - 1 + step * .5);
    expect(speeds.some(progress => lanternRailSafeSpeed(left, progress) !== lanternRailSafeSpeed(right, progress))).toBe(true);
    const unsafe = { ...iron, tram: { ...iron.tram, speed: 3.5 } };
    const guide = lanternRailGuide(unsafe, at('guest', lanternRailSeat(unsafe)));
    expect(guide.detail).toContain('Speed 3.5 / safe');
    expect(guide.objective).toContain('Press S');
  });

  it('forecasts the first bend, swaps the actual trays on the apron and restores the new packing on reload', () => {
    const game = expedition(), { read, input, work } = game;
    load(game, false, true);
    expect(lanternRailGuide(read(), at('guest', stations.cart)).detail).toContain('Seals right · First bend favors left');
    input({ interact: true });
    const bend = lanternRailFork + .3;
    const before = lanternRailSafeSpeed(read(), bend);
    work(stations.balance);
    expect(read().cargo).toMatchObject({ loaded: { left: 'seal', right: 'rootstock' }, strap: 58 });
    expect(lanternRailSafeSpeed(read(), bend)).toBeGreaterThan(before);
    work(stations.strap);
    work({ x: 0, z: 12.4 });
    drive(game, 'yard', 2.2);
    const saved = readLanternCheckpoint({ room: 'gallery', dry: false, cargo: read().prior });
    expect(saved?.cargo).toMatchObject({ strap: 100, sealSlot: 'left' });
    const resumed = createLanternRail(false, saved?.cargo);
    expect(resumed.cargo).toEqual(read().cargo);
    expect(lanternRailGuide(resumed, at('guest', stations.balance)).prompt).toBe('Shift the kiln seals to the right tray');
    expect(readLanternCheckpoint({ ...saved, cargo: { ...saved?.cargo, sealSlot: 'center' } })).toBeUndefined();
  });

  it('lets three roles issue independent commands from their physical stations on one fixed tick', () => {
    const start = createLanternRail(false, { shipment: 'light', yard: 'bank', integrity: 3 });
    const crew = [at('operator', stations.cart, { interact: true, drive: 1 }), at('switcher', stations.switch, { interact: true }),
      at('rigger', stations.siding, { interact: true })];
    const advanced = stepLanternRail(start, crew, 1);
    expect(advanced).toMatchObject({ switch: 'iron', tram: { rider: 'operator', branch: 'iron' }, cargo: { strap: 100 } });
    expect(advanced.tram.speed).toBeGreaterThan(0);
    expect(advanced.tram.progress).toBeGreaterThan(0);
    expect(stepLanternRail(start, [...crew].reverse(), 1)).toEqual(advanced);
    const next = stepLanternRail(advanced, [at('operator', lanternRailSeat(advanced), { cast: true, drive: 1 }), ...crew.slice(1).map(a => ({ ...a, interact: false }))], 2);
    expect(next.helper).toBeNull();
  });

  it('releases the cab when the pilot leaves a stalled team tram', () => {
    const start = createLanternRail(false, { shipment: 'light', yard: 'bank', integrity: 2 });
    const stalled: LanternRailState = { ...start, tram: { ...start.tram, rider: 'pilot', stalled: 'shifted', brake: true } };
    const crew = [at('switcher', stations.switch), at('rigger', { x: 1.6, z: 10.7 })];
    const unattended = stepLanternRail(stalled, crew, 1);
    expect(unattended.tram).toMatchObject({ rider: null, stalled: 'shifted', brake: true });
    const recovered = stepLanternRail(unattended, [crew[0], { ...crew[1], attack: true }], 2);
    expect(recovered.tram.stalled).toBeNull();
    const boarded = stepLanternRail(recovered, [crew[0], { ...crew[1], interact: true }], 3);
    expect(boarded.tram.rider).toBe('rigger');
    expect(boarded.cargo.integrity).toBe(2);
  });

  it('waits for a real Glassback and can order the handler without moving the rig out from under its rider', () => {
    const start = createLanternRail(false, { shipment: 'light', yard: 'bank', integrity: 3 });
    const progress = 16.3;
    const crossing = lanternRailTrack('gallery', 'quiet', progress + .95);
    expect(progress).toBeGreaterThan(lanternRailFork);
    let state: LanternRailState = { ...start, tick: 265, tram: { ...start.tram, progress, rider: 'guest' },
      glassbacks: [{ ...start.glassbacks[0], ...crossing, phase: 'crossing' as const }, start.glassbacks[1]] };
    expect(lanternRailGuide(state, at('guest', lanternRailSeat(state))).objective).toContain('Glassbacks');
    const first = stepLanternRail(state, [at('guest', lanternRailSeat(state), { cast: true, drive: 1 })], state.tick + 1);
    expect(first).toMatchObject({ helper: { job: 'bell' }, tram: { progress, speed: 0 } });
    state = first;
    for (let frame = 0; frame < 150; frame++) state = stepLanternRail(state, [at('guest', lanternRailSeat(state), { drive: 1 })], state.tick + 1);
    expect(state.herdYieldUntil).toBeGreaterThan(state.tick);
    expect(state.glassbacks[0].phase).toBe('sheltered');
    expect(state.tram.progress).toBeGreaterThan(progress + .5);
    expect(state.tram.rider).toBe('guest');
  });

  it('keeps the on-foot signal armed until the driver actually reaches the crossing', () => {
    let state = createLanternRail(false, { shipment: 'light', yard: 'bank', integrity: 3 });
    state = stepLanternRail(state, [at('guest', stations.bell, { interact: true })], 1);
    state = stepLanternRail(state, [at('guest', stations.cart)], 520);
    expect(state).toMatchObject({ herdBellArmed: true, herdYieldUntil: 0 });
    expect(lanternRailGuide(state, at('guest', stations.cart)).detail).toContain('Crossing signal set');
    state = stepLanternRail(state, [at('guest', stations.cart, { interact: true, drive: 1 })], 521);
    for (let frame = 0; frame < 700 && state.herdBellArmed; frame++) {
      state = stepLanternRail(state, [at('guest', lanternRailSeat(state), { drive: Number(state.tram.speed < 2.25) })], state.tick + 1);
    }
    expect(state.herdBellArmed).toBe(false);
    expect(state.herdYieldUntil - state.tick).toBe(420);
    expect(lanternRailGuide(state, at('guest', lanternRailSeat(state))).detail).toContain('Crossing hold 7s');
  });
});
