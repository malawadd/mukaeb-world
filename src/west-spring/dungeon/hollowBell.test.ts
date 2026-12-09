import { describe, expect, it } from 'vitest';
import type { Point, RoamInput } from '../../free-roam/sim/types';
import type { SpringScenery } from '../rendererTypes';
import { advanceHollowCheckpoint, createHollowBell, hollowArrival, hollowBellGuide, hollowGateBlocked, hollowLayout as at,
  hollowProgress, readHollowCheckpoint, stepHollowBell, type HollowActor, type HollowBellState,
  type HollowCheckpoint, type HollowSide, type HollowSupply } from './hollowBell';
import { hollowDistance, hollowOther } from './hollowLayout';
import { vaultSpawn, walkVault } from './movement';

const neutral: RoamInput = { x: 0, z: 0, run: false, attack: false, interact: false, launch: false, ascend: false, descend: false };

function actor(id: string, point: Point, patch: Partial<HollowActor> = {}): HollowActor {
  return { id, ...point, y: 0, run: false, attack: false, interact: false, ...patch };
}

function begin(supply: HollowSupply, resume?: HollowCheckpoint) {
  let state = createHollowBell(supply, resume), player = { ...vaultSpawn(13), ...hollowArrival(state) };
  const scenery: SpringScenery = { tiles: [], art: [], heightAt: () => 0,
    blocked: (point, radius) => hollowGateBlocked(state.phase, point, radius) };
  const read = () => state;
  const guide = () => hollowBellGuide(state, actor('carrier', player));
  function step(patch: Partial<RoamInput> = {}, crew: readonly HollowActor[] = []) {
    const input = { ...neutral, ...patch };
    player = walkVault(player, input, scenery);
    state = stepHollowBell(state, [actor('carrier', player, { run: player.gait === 'run', attack: input.attack,
      interact: input.interact, cast: input.cast }), ...crew], state.tick + 1);
  }
  function move(to: Point, run = false) {
    for (let i = 0; i < 650 && hollowDistance(player, to) > .1; i++) step({ x: to.x - player.x, z: to.z - player.z, run });
    expect(hollowDistance(player, to), `footing from ${player.x},${player.z} to ${to.x},${to.z}`).toBeLessThan(.1);
  }
  function use(point: Point, input: Partial<RoamInput> = { interact: true }) { move(point); step(input); }
  function until(predicate: (value: HollowBellState) => boolean, limit = 550) {
    for (let i = 0; i < limit && !predicate(state); i++) step();
    expect(predicate(state), `${state.tick} ${state.phase} ${state.kite.phase} ${state.notice}`).toBe(true);
  }
  function cross(side: HollowSide, approach = 3.2, exit = -.65, run = false) {
    move({ ...at.gates[side], z: approach });
    move({ ...at.gates[side], z: exit }, run);
  }
  return { read, guide, step, move, use, until, cross };
}

type Walk = ReturnType<typeof begin>;

function survey(walk: Walk) {
  walk.use(at.samples.east);
  expect(walk.read().phase).toBe('survey');
  expect(walk.guide().detail).toContain('East echo sharp');
  walk.use(at.samples.west);
  expect(hollowProgress(walk.read())).toEqual({ phase: 'carry' });
  walk.use(at.stock);
}

function seat(walk: Walk, side: HollowSide) {
  walk.use(at.beds[side]);
  expect(walk.read().stock).toMatchObject({ kind: 'bed', carrier: null });
  expect(walk.read().pair).toBe(side);
}

function returnProof(walk: Walk, side: HollowSide) {
  const pair = walk.read().pair as HollowSide;
  walk.use(at.beds[pair]);
  expect(walk.read().stock.kind).toBe('proof');
  walk.move({ ...at.gates[side], z: -1.2 });
  walk.move({ ...at.gates[side], z: 4 });
  walk.use(at.returnDesk);
  expect(walk.read().phase).toBe('clear');
}

describe('Hollow Bell with the grotto barrier and real walking', () => {
  it('samples both echoes, carries west at a walk, shades both beds and returns the nursery proof', () => {
    const walk = begin('nursery');
    expect(hollowGateBlocked('survey', at.gates.west, .39)).toBe(true);
    expect(hollowGateBlocked('carry', { x: 0, z: 2 }, .39)).toBe(true);
    expect(hollowGateBlocked('carry', at.gates.west, .39)).toBe(false);
    survey(walk);
    walk.cross('west');
    expect(walk.read()).toMatchObject({ phase: 'pair', route: 'west', drops: 0 });
    seat(walk, 'east');
    walk.use(at.shutters.west);
    walk.use(at.shutters.east);
    walk.use(at.bells.east, { attack: true });
    expect(walk.read().kite).toMatchObject({ phase: 'listening', target: at.beds.east });
    walk.until(s => s.kite.phase === 'feeding');
    expect(hollowDistance(walk.read().kite, at.beds.east)).toBeLessThan(.14);
    walk.until(s => s.phase === 'return');
    expect(hollowDistance(walk.read().kite, at.beds.west)).toBeLessThan(.32);
    expect(walk.read()).toMatchObject({ visits: 2, outcome: 'nursery', stock: { kind: 'mature' } });
    returnProof(walk, 'west');
    expect(hollowProgress(walk.read())).toEqual({ phase: 'clear', route: 'west', pair: 'east', outcome: 'nursery' });
  });

  it('drops stock on a bright crossing, recovers through a shaded east gate and uses a clean starter tray at the second bed', () => {
    const walk = begin('growers');
    survey(walk);
    walk.move({ ...at.gates.east, z: 3.2 });
    walk.until(s => s.tick % 360 === 1);
    walk.cross('east', 3.2, .85);
    expect(walk.read().crossing).toMatchObject({ side: 'east', dangerous: true });
    walk.until(s => s.kite.phase === 'chase');
    expect(hollowDistance(walk.read().kite, at.kiteRoost)).toBeGreaterThan(0);
    walk.until(s => s.stock.kind === 'catch');
    expect(walk.read()).toMatchObject({ drops: 1, route: null, stock: { ...at.catches.east, carrier: null } });
    walk.use(at.catches.east);
    walk.move({ ...at.gates.east, z: -.3 });
    walk.move({ ...at.gates.east, z: 3.75 });
    walk.step({ cast: true });
    expect(walk.read().helper?.side).toBe('east');
    walk.until(s => !s.helper && s.shutters.east.dimUntil > s.tick);
    walk.cross('east', 3.75);
    expect(walk.read()).toMatchObject({ phase: 'pair', route: 'east', drops: 1 });
    seat(walk, 'west');
    walk.use(at.shutters.east);
    walk.use(at.shutters.west);
    expect(walk.read().shutters.east.dimUntil).toBe(0);
    walk.use(at.bells.west, { attack: true });
    walk.until(s => s.phase === 'return');
    expect(walk.read()).toMatchObject({ visits: 2, outcome: 'growers' });
    returnProof(walk, 'east');
  });

  it('preserves the nursery stock once when running draws the Kite into the gate', () => {
    const walk = begin('nursery');
    survey(walk);
    walk.step({ interact: true });
    expect(walk.read().stock.wrap).toBe('fitted');
    walk.move({ ...at.gates.east, z: 3.1 });
    walk.until(s => s.tick % 360 === 1);
    walk.cross('east', 3.1, .78, true);
    walk.until(s => s.stock.wrap === 'used');
    expect(walk.read()).toMatchObject({ drops: 0, phase: 'carry', stock: { kind: 'carried' } });
    walk.move({ ...at.gates.east, z: -.6 });
    expect(walk.read()).toMatchObject({ phase: 'pair', route: 'east', drops: 0 });
  });

  it('lets a ringer physically divert the Kite while the carrier clears the exposed gate', () => {
    const walk = begin('growers', { phase: 'carry' });
    walk.use(at.stock);
    walk.move({ ...at.gates.east, z: 3.2 });
    walk.until(s => s.tick % 360 === 1);
    walk.cross('east', 3.2, .85);
    expect(walk.read().crossing?.dangerous).toBe(true);
    const perched = walk.read().kite;
    walk.step({}, [actor('ringer', at.bells.west, { attack: true })]);
    expect(walk.read().kite).toMatchObject({ phase: 'chase', target: at.bells.west });
    expect(hollowDistance(walk.read().kite, at.bells.west)).toBeLessThan(hollowDistance(perched, at.bells.west));
    walk.move({ ...at.gates.east, z: -.65 });
    expect(walk.read()).toMatchObject({ phase: 'pair', route: 'east', drops: 0 });
  });

  it('physically approaches a bad glare, returns to the roost and lets the same planted stock retry', () => {
    const walk = begin('nursery', { phase: 'pair', route: 'east' });
    walk.use(at.catches.east);
    seat(walk, 'east');
    walk.use(at.shutters.east);
    walk.use(at.bells.east, { attack: true });
    walk.until(s => s.kite.phase === 'returning');
    expect(walk.read()).toMatchObject({ phase: 'pair', visits: 0, stock: { kind: 'bed' } });
    expect(walk.read().notice).toContain('West glass glared');
    expect(hollowDistance(walk.read().kite, at.beds.west)).toBeLessThan(4);
    walk.until(s => s.kite.phase === 'roost');
    walk.use(at.shutters.west);
    walk.use(at.shutters.east);
    if (walk.read().shutters.east.dimUntil <= walk.read().tick) walk.use(at.shutters.east);
    walk.use(at.bells.east, { attack: true });
    walk.until(s => s.kite.phase === 'approach');
    walk.step({}, [actor('runner', walk.read().kite, { y: 0, run: true })]);
    expect(walk.read().notice).toContain('Footsteps startled the Kite');
    walk.until(s => s.kite.phase === 'roost');
    walk.step({ attack: true });
    walk.until(s => s.phase === 'return');
  });
});

it('routes shutter work, the chosen bell and stock ownership to distinct co-op players deterministically', () => {
  let state = createHollowBell('nursery', { phase: 'pair', route: 'west' });
  const carrier = actor('braid', at.catches.west, { interact: true });
  const second = actor('cradle', at.catches.west, { interact: true });
  expect(stepHollowBell(state, [second, carrier], 1)).toEqual(stepHollowBell(state, [carrier, second], 1));
  state = stepHollowBell(state, [second, carrier], 1);
  expect(state.stock.carrier).toBe('braid');
  state = stepHollowBell(state, [actor('braid', at.beds.west, { interact: true }),
    actor('lamp', at.shutters.west, { interact: true }), actor('ring', at.bells.west, { attack: true })], 2);
  expect(state).toMatchObject({ pair: 'west', bell: { side: 'west' }, kite: { phase: 'listening' }, helper: null });
  state = stepHollowBell(state, [actor('lamp', at.shutters.east, { interact: true })], 3);
  for (let tick = 4; tick < 340 && state.phase !== 'return'; tick++) state = stepHollowBell(state, [actor('ring', at.bells.west)], tick);
  expect(state).toMatchObject({ phase: 'return', visits: 2 });
  state = stepHollowBell(state, [actor('ring', at.returnDesk, { interact: true })], state.tick + 1);
  expect(state.phase).toBe('return');
});

it('validates durable checkpoints and resets unfinished setup on the correct side of the wall', () => {
  const pair = { phase: 'pair', route: 'east' } as const;
  const complete = { phase: 'clear', route: 'east', pair: 'west', outcome: 'growers' } as const;
  const resumed = createHollowBell('growers', readHollowCheckpoint(pair));
  expect(hollowArrival(resumed)).toEqual({ ...at.pairSpawn.east, y: 0 });
  expect(resumed).toMatchObject({ pair: null, stock: { kind: 'catch' }, visits: 0 });
  expect(readHollowCheckpoint({ ...complete, outcome: 'other' })).toBeUndefined();
  expect(advanceHollowCheckpoint(pair, { ...complete, route: hollowOther(pair.route) })).toBe(pair);
  expect(advanceHollowCheckpoint(complete, pair)).toBe(complete);
});
