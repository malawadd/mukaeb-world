import { describe, expect, it } from 'vitest';
import type { Position } from '../../free-roam/sim/types';
import { createMarsh, marshCurrent, marshGuide, marshLayout, marshProgress, retryMarsh, stepMarsh,
  type MarshActor, type MarshIntake, type MarshOutcome, type MarshState, type MarshWeight } from './marsh';

function actor(at: Position = marshLayout.spawn, change: Partial<MarshActor> = {}): MarshActor {
  return { ...at, id: 'guest', interact: false, attack: false, steer: 0, paddle: 0, ...change };
}

function next(state: MarshState, ...actors: MarshActor[]) {
  return stepMarsh(state, actors.length ? actors : [actor()], state.tick + 1);
}

function until(state: MarshState, ready: (value: MarshState) => boolean, limit: number,
  work: (value: MarshState) => MarshActor[] = () => [actor()]) {
  for (let tick = 0; tick < limit && !ready(state); tick++) state = next(state, ...work(state));
  expect(ready(state), state.notice + ' · ' + JSON.stringify({
    raft: state.raft, heron: state.heron, gate: state.gate, shoals: state.shoals,
  })).toBe(true);
  return state;
}

const interact = (state: MarshState, at: Position) => next(state, actor(at, { interact: true }));
const use = (state: MarshState, at: Position) => next(state, actor(at, { attack: true }));
const call = (state: MarshState, at: Position) => next(state, actor(at, { cast: true }));

function launch(state: MarshState, weight: MarshWeight, side: MarshIntake) {
  state = interact(state, marshLayout.rack[weight]);
  state = interact(state, marshLayout.sluices[side]);
  return interact(state, marshLayout.launch);
}

function finishIntake(state: MarshState, weight: MarshWeight, side: MarshIntake) {
  state = launch(state, weight, side);
  expect(state.shell).toMatchObject({ weight, status: 'drifting' });
  state = until(state, value => value.heron.mode === 'telltale', 900);
  expect(state.shell?.side).toBe(side);
  expect(marshGuide(state, actor()).warning).toBe(true);
  return until(state, value => value.phase === 'crossing', 180);
}

function steerToward(state: MarshState, targetX: number, targetZ: number) {
  const { raft, tick } = state;
  const current = marshCurrent(raft.x, raft.z, tick), assisted = raft.assistUntil > tick;
  const steer = ((targetX - raft.x) * 2.1 - raft.vx * .58 - current.x * (assisted ? .25 : 1)) / (assisted ? 5.7 : 4.6);
  const paddle = (current.z - (targetZ - raft.z) * 2.05 + raft.vz * .57) / 4.25;
  return actor(raft, { steer, paddle });
}

function cross(state: MarshState, pilotId = 'guest', crew: readonly MarshActor[] = []) {
  state = next(state, actor(marshLayout.board, { id: pilotId, interact: true }), ...crew);
  state = next(state, actor(state.raft, { id: pilotId, attack: true }), ...crew);
  const steer = (value: MarshState, x: number, z: number) => [{ ...steerToward(value, x, z), id: pilotId }, ...crew];
  const travel = (x: number, z: number) => {
    state = until(state, value => Math.hypot(value.raft.x - x, value.raft.z - z) < .4, 360,
      value => steer(value, x, z));
  };
  travel(-6.5, 7.3);
  travel(-6.5, .75);
  travel(5.8, .75);
  travel(5.8, -6.15);
  travel(0, -6.15);
  state = until(state, value => value.phase === 'release', 420, value => steer(value, 0, -14.6));
  expect(state.raft.checks).toBe(3);
  expect(state.raft.rider).toBeNull();
  return state;
}

function releaseSolo(state: MarshState, side: MarshOutcome, weight: MarshWeight) {
  const previousUntil = state.gateUntil;
  state = interact(state, marshLayout.releaseRack[weight]);
  state = call(state, marshLayout.releaseRack[weight]);
  const tender = state.helpers.find(helper => helper.id === 'leena')!;
  expect(tender.target).toEqual(marshLayout.gates[side]);
  state = until(state, value => value.gate === side && value.gateUntil > previousUntil, 200);
  expect(state.helpers.find(helper => helper.id === 'leena')).toMatchObject(marshLayout.gates[side]);
  state = call(state, marshLayout.pen);
  expect(state.helpers.find(helper => helper.id === 'fadil')?.busy).toBe(true);
  expect(marshGuide(state, actor(marshLayout.pen)).objective).toMatch(/Fadil is on the way/);
  state = until(state, value => value.heron.mode === 'resting' && value.lookoutUntil > value.tick, 200);
  state = interact(state, marshLayout.pen);
  expect(state.shoals.every(shoal => shoal.status === 'swimming')).toBe(true);
  state = use(state, marshLayout.brushes[side]);
  return until(state, value => value.phase === 'clear', 340);
}

describe('The Marsh at First Light', () => {
  it('opens the reed intake, takes the physical raft through all fingers, and settles three shoals in the nursery with local helpers', () => {
    let state = finishIntake(createMarsh({ crown: 'public' }), 'cork', 'reed');
    expect(state.raft.integrity).toBe(4);
    expect(retryMarsh(state).solved).toBe(1);
    state = cross(createMarsh(state.options, marshProgress(state)));
    expect(state.raft.integrity).toBe(4);
    state = releaseSolo(createMarsh(state.options, marshProgress(state)), 'nursery', 'cork');
    expect(marshProgress(state)).toEqual({ solved: 3, intake: 'reed', outcome: 'nursery' });
    expect(state.shoals.every(shoal => shoal.status === 'settled' && shoal.x < -6.5)).toBe(true);
    expect(createMarsh(state.options, marshProgress(state)).phase).toBe('clear');
  });

  it('launches the heavier stone clacker, takes service trim, and uses three distinct actor positions to release into the growers’ beds', () => {
    let state = finishIntake(createMarsh({ crown: 'service' }), 'stone', 'stone');
    state = interact(state, marshLayout.board);
    state = call(state, state.raft);
    state = until(state, value => value.raft.assistUntil > value.tick, 150, value => [steerToward(value, 0, 8.8)]);
    expect(state.raft.assistUntil - state.tick).toBe(440);
    state = cross(retryMarsh(state));
    const keeper = (at: Position, change?: Partial<MarshActor>) => actor(at, { id: 'keeper', ...change });
    const lookout = (change?: Partial<MarshActor>) => actor(marshLayout.lookout, { id: 'lookout', ...change });
    const tender = (at: Position, change?: Partial<MarshActor>) => actor(at, { id: 'tender', ...change });
    state = next(state, tender(marshLayout.releaseRack.stone, { interact: true }), lookout(), keeper(marshLayout.pen));
    state = next(state, tender(marshLayout.gates.growers, { interact: true }), lookout(), keeper(marshLayout.pen));
    state = next(state, tender(marshLayout.gates.growers), lookout({ attack: true }), keeper(marshLayout.pen));
    state = until(state, value => value.heron.mode === 'resting', 215,
      () => [keeper(marshLayout.pen), lookout(), tender(marshLayout.gates.growers)]);
    state = next(state, keeper(marshLayout.pen, { interact: true }), lookout(), tender(marshLayout.gates.growers));
    state = next(state, keeper(marshLayout.brushes.growers, { attack: true }), lookout(), tender(marshLayout.gates.growers));
    state = until(state, value => value.phase === 'clear', 360,
      () => [keeper(marshLayout.brushes.growers), lookout(), tender(marshLayout.gates.growers)]);
    expect(marshProgress(state)).toEqual({ solved: 3, intake: 'stone', outcome: 'growers' });
    expect(state.shoals.every(shoal => shoal.status === 'settled' && shoal.x > 6.5)).toBe(true);
  });

  it('snags the heavy clacker on the reed sill, then telegraphs a miss when the fast race sweeps the cork past the roots', () => {
    let state = launch(createMarsh(), 'stone', 'reed');
    state = until(state, value => value.shell?.status === 'snagged', 490);
    expect(state.solved).toBe(0);
    state = until(state, value => !value.shell, 150);
    state = launch(state, 'cork', 'stone');
    state = until(state, value => value.heron.mode === 'telltale', 900);
    expect(state.heron.target!.z).toBeLessThan(marshLayout.beds.stone.z - 2);
    const shore = { ...state.heron.target!, x: 13, y: 0 };
    state = until(state, value => value.heron.mode === 'striking', 100, () => [actor(shore)]);
    expect(state.hits).toEqual(['guest']);
    expect(state.impulses.guest.x).toBeGreaterThan(0);
    state = until(state, value => !value.shell && value.heron.mode === 'perched', 230);
    expect(state.solved).toBe(0);
    expect(finishIntake(state, 'clay', 'stone').attempts).toBe(3);
  });

  it('loses hull integrity against the reef, repairs at the dry slip, and scatters unguided shoals after the gate expires', () => {
    const checkpoint = { solved: 1, intake: 'reed', outcome: null } as const;
    let state = interact(createMarsh({}, checkpoint), marshLayout.board);
    state = use(state, state.raft);
    state = until(state, value => value.raft.status === 'stalled', 900,
      value => [actor(value.raft, { paddle: 1 })]);
    expect(state.raft.integrity).toBe(0);
    const lodged = state.raft;
    state = use(state, lodged);
    expect(state.raft).toMatchObject({ status: 'afloat', brake: true, rider: 'guest', integrity: 3, checks: 0 });
    expect(state.raft.z).toBeGreaterThan(lodged.z);
    expect(marshProgress(state)).toEqual(checkpoint);
    state = cross(retryMarsh(state));
    state = interact(state, marshLayout.releaseRack.stone);
    state = interact(state, marshLayout.gates.nursery);
    const closes = state.gateUntil;
    state = until(state, value => value.tick >= closes, 140);
    expect(marshGuide(state, actor(marshLayout.pen)).detail).toContain('Gates closed');
    state = interact(state, marshLayout.releaseRack.cork);
    state = interact(state, marshLayout.gates.nursery);
    state = use(state, marshLayout.lookout);
    state = until(state, value => value.lookoutUntil > value.tick && value.heron.mode === 'resting', 190);
    state = interact(state, marshLayout.pen);
    state = until(state, value => value.shoals[0].status === 'scattered', 750);
    expect(marshProgress(state)).toEqual({ solved: 2, intake: 'reed', outcome: null });
    state = until(state, value => value.shoals[0].status === 'penned', 190);
    expect(releaseSolo(state, 'nursery', 'cork').phase).toBe('clear');
  });

  it('moors a stalled raft if its pilot leaves and allows another party member to cross', () => {
    const checkpoint = { solved: 1, intake: 'reed', outcome: null } as const;
    const lookout = actor(marshLayout.spawn, { id: 'lookout' });
    const replacement = actor(marshLayout.board, { id: 'replacement' });
    let state = next(createMarsh({}, checkpoint), actor(marshLayout.board, { id: 'pilot', interact: true }), lookout, replacement);
    state = next(state, actor(state.raft, { id: 'pilot', attack: true }), lookout, replacement);
    state = until(state, value => value.raft.status === 'stalled', 900,
      value => [actor(value.raft, { id: 'pilot', paddle: 1 }), lookout, replacement]);
    expect(state.raft).toMatchObject({ status: 'stalled', integrity: 0, rider: 'pilot' });
    state = next(state, lookout, replacement);
    expect(state.raft).toMatchObject({ ...marshLayout.raftDock, status: 'moored', rider: null, checks: 0, integrity: 3 });
    expect(marshProgress(state)).toEqual(checkpoint);
    expect(marshGuide(state, replacement, 2).prompt).toBe('Board the seed raft');
    expect(next(state, { ...replacement, interact: true }, lookout).raft.rider).toBe('replacement');
    state = cross(state, 'replacement', [lookout]);
    expect(marshProgress(state)).toEqual({ ...checkpoint, solved: 2 });
  });

  it('holds position at the slip and at a midstream anchor until the pilot releases them', () => {
    const start = createMarsh({ crown: 'public' }, { solved: 1, intake: 'reed', outcome: null });
    let state = interact(start, marshLayout.board);
    const sameSpot = (value: MarshState) => [actor(value.raft)];
    state = until(state, value => value.tick >= 1800, 1800, sameSpot);
    expect(state.raft).toMatchObject({ ...marshLayout.raftDock, rider: 'guest', brake: true, checks: 0, integrity: 4 });
    expect(marshGuide(state, actor(state.raft)).attack).toBe('Cast off from the south slip');
    state = use(state, state.raft);
    state = until(state, value => value.raft.x < -3, 110, value => [actor(value.raft, { steer: -1, paddle: -.2 })]);
    state = use(state, state.raft);
    const parked = state.raft;
    state = until(state, value => value.tick >= 2520, 720, sameSpot);
    expect(state.raft).toEqual(parked);
    expect(marshGuide(state, actor(state.raft)).attack).toBe('Raise anchor');
  });
});
