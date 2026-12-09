import { describe, expect, it } from 'vitest';
import type { Point, Position, RoamInput } from '../../free-roam/sim/types';
import { crownLayout, crownProgress, createCrown, retryCrown, stepCrown, type CrownActor, type CrownLane,
  type CrownOptions, type CrownProgress, type CrownRoute, type CrownState } from './crown';
import { crownScenery } from './crownArt';
import { crownCableStud, crownOther } from './crownLayout';
import { createCrownScene, crownSceneGuide, stepCrownScene } from './crownPlay';

const neutral: RoamInput = { x: 0, z: 0, run: false, interact: false, attack: false, launch: false, ascend: false, descend: false };
const { rack, panels, rows, wheel } = crownLayout;
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

function replay(dispatch: CrownOptions['dispatch'], progress?: CrownProgress) {
  let world = createCrownScene(dispatch, progress);
  const scene = crownScenery();
  function step(input: Partial<RoamInput> = {}) {
    world = stepCrownScene(world, { ...neutral, ...input }, scene);
  }
  function walk(point: Point) {
    for (let frame = 0; frame < 760 && distance(world.player, point) > .13; frame++) {
      step({ x: point.x - world.player.x, z: point.z - world.player.z });
    }
    expect(distance(world.player, point), `Blocked walking to ${point.x},${point.z}`).toBeLessThan(.14);
  }
  function use(label: string) {
    expect(crownSceneGuide(world).prompt).toContain(label);
    step({ interact: true });
  }
  function tick(frames: number) {
    for (let frame = 0; frame < frames; frame++) step();
  }
  function setBallast(source: Point, lane: CrownLane, x: number) {
    walk(source);
    use('Lift');
    expect(world.player.carryingLoad).toBe(true);
    walk({ x, z: rows[lane] });
    use('Set');
    expect(world.player.carryingLoad).toBe(false);
  }
  const setWeight = (index: 0 | 1 | 2, lane: CrownLane, x = 0) => setBallast(rack[index], lane, x);
  const setCradle = (lane: CrownLane, x: number) => setBallast(crownLayout.cableRack, lane, x);
  function call(lane: CrownLane) {
    walk(panels[lane]);
    use('call plate');
  }
  return { get world() { return world; }, step, walk, use, setWeight, setCradle, tick, call };
}

describe('Silt Crown Spillhouse fixed-step encounter', () => {
  it('keeps the stock reset quiet until ballast has actually left the entrance stands', () => {
    const open = createCrownScene('refuge');
    const player = { ...open.player, ...crownLayout.reset };
    expect(crownSceneGuide({ ...open, player }).prompt).toBeNull();
    const ballast = open.crown.ballast.map((item, i) => i === 0 ? { ...item, status: 'loose' as const,
      x: 0, z: crownLayout.rows.low, lane: 'low' as const } : item);
    expect(crownSceneGuide({ ...open, player, crown: { ...open.crown, ballast } }).prompt).toBe('Restock the entrance ballast');
  });
  it.each([{ dispatch: 'refuge' as const, outlet: 'public' as const }, { dispatch: 'express' as const, outlet: 'service' as const }])(
    'physically moves the weights across pitch, rides out reversing backwash, and proves the $outlet exit', ({ dispatch, outlet }) => {
      const game = replay(dispatch);
      game.step({ cast: true });
      game.tick(52);
      expect(game.world.crown.gate).toBe(outlet);
      game.setWeight(1, 'low');
      game.call('low');
      expect(game.world.crown.phase).toBe('tell');
      expect(game.world.crown.threat).toMatchObject({ lane: 'low', outlet });
      game.tick(170);
      const advancing = game.world.crown.ballast.find(item => item.id === 'clay')!;
      expect(advancing.status).toBe('loose');
      expect(Math.sign(advancing.x)).toBe(outlet === 'public' ? -1 : 1);
      expect(Math.sign(advancing.velocity)).toBe(Math.sign(advancing.x));
      game.tick(280);
      expect(game.world.crown).toMatchObject({ solved: 1, phase: 'rig' });

      game.setWeight(0, 'middle');
      game.setWeight(1, 'low');
      expect(crownSceneGuide(game.world).attack).toContain('Chock');
      expect(crownSceneGuide(game.world).tool).toBeUndefined();
      game.step({ cast: true });
      expect(game.world.crown.phase).toBe('rig');
      game.step({ attack: true });
      expect(game.world.crown.ballast.find(item => item.id === 'clay')?.status).toBe('chocked');
      game.walk({ x: 1.25, z: 8.5 });
      expect(crownSceneGuide(game.world).tool).toContain('Ask Safi to call the middle rail');
      game.step({ cast: true });
      game.tick(25);
      expect(game.world.crown.helpers.find(helper => helper.id === 'safi')).toMatchObject({ busy: true, lane: 'middle' });
      expect(game.world.crown.helpers.find(helper => helper.id === 'safi')!.z).toBeLessThan(crownLayout.panels.low.z);
      for (let frame = 0; frame < 100 && game.world.crown.phase === 'rig'; frame++) game.step();
      expect(game.world.crown.phase).toBe('tell');
      game.tick(374);
      expect(game.world.crown.threat).toMatchObject({ lane: 'low', outlet: outlet === 'public' ? 'service' : 'public', echo: true });
      expect(game.world.crown.ballast.find(item => item.id === 'clay')).toMatchObject({ status: 'chocked', velocity: 0 });
      game.tick(212);
      expect(game.world.crown).toMatchObject({ solved: 2, phase: 'rig' });

      game.setWeight(0, 'high');
      expect(crownSceneGuide(game.world).tool).toBeUndefined();
      game.setWeight(2, 'low');
      expect(crownSceneGuide(game.world).tool).toContain('Ask Safi to call the');
      game.call('high');
      expect(game.world.crown.threats.map(threat => threat.lane)).toEqual(['high', 'low']);
      game.tick(460);
      expect(game.world).toMatchObject({ cleared: true, crown: { phase: 'clear', solved: 3, outcome: outlet } });
      const progress = crownProgress(game.world.crown);
      expect(progress.records).toMatchObject([{ catches: 1, echo: false }, { catches: 1, echo: true }, { catches: 2, echo: false }]);
      expect(crownProgress(createCrown({ dispatch }, progress))).toEqual(progress);
    },
  );

  it('rejects the wrong mass and an unbraced echo while keeping earlier solved outlets on retry', () => {
    const game = replay('express');
    game.walk(wheel);
    game.use('service spillway');
    game.use('public gardens');
    game.setWeight(1, 'low');
    game.call('low');
    game.tick(460);
    expect(game.world.crown).toMatchObject({ phase: 'rig', solved: 0, lastAttempt: 'missed' });
    expect(game.world.crown.notice).toContain('did not catch a suitable weight');
    game.setWeight(0, 'low');
    game.call('low');
    game.tick(460);
    expect(game.world.crown).toMatchObject({ phase: 'rig', solved: 1, lastAttempt: 'solved' });
    game.setWeight(0, 'middle');
    game.call('middle');
    game.tick(585);
    expect(game.world.crown).toMatchObject({ phase: 'rig', solved: 1, lastAttempt: 'missed' });
    expect(game.world.crown.notice).toContain('lacked a chocked brace');
    expect(retryCrown(game.world.crown)).toMatchObject({ phase: 'rig', solved: 1, records: [{ route: 'public' }] });
  });

  it('coordinates deck rigger, gatewright and signaler together and applies a moving sweep hit once', () => {
    let state: CrownState = createCrown({ dispatch: 'refuge' });
    const actor = (id: string, position: Position, command?: 'interact' | 'attack'): CrownActor => ({ ...position, id,
      interact: command === 'interact', attack: command === 'attack', run: false });
    const rigger = (command?: 'interact') => actor('rigger', { x: 0, z: rows.low, y: 0 }, command);
    const gate = (command?: 'interact') => actor('z-gate', wheel, command);
    const caller = (command?: 'interact') => actor('a-caller', panels.low, command);
    state = stepCrown(state, [actor('rigger', rack[0], 'interact'), gate(), caller()], 1);
    state = stepCrown(state, [caller('interact'), gate('interact'), rigger('interact')], 2);
    expect(state).toMatchObject({ phase: 'tell', gate: 'public', threat: { outlet: 'public' } });
    const record: string[] = [];
    for (let frame = 3; frame < 470; frame++) {
      state = stepCrown(state, [caller(), gate(), rigger()], frame);
      record.push(...state.hits);
      if (state.hits.length) expect(state.impulses.rigger?.x).toBeLessThan(0);
    }
    expect(record).toEqual(['rigger']);
    expect(state.solved).toBe(1);
  });

  it('reopens the right cycle with its physical assist and does not credit solved stages twice', () => {
    const route: CrownRoute = 'service';
    const previous = { solved: 1 as const, outcome: null, records: [{ route, lane: 'low' as const, catches: 1,
      dispatchSupport: true, echo: false }] };
    const state = createCrown({ dispatch: 'express' }, previous);
    expect(state).toMatchObject({ cycle: 1, phase: 'rig', gate: null });
    expect(crownProgress(state)).toEqual(previous);
    expect(stepCrown(state, [], 0)).toBe(state);
  });
});

const openedSplitter: CrownProgress = { solved: 1, outcome: null, records: [{ route: 'public', lane: 'low', catches: 1,
  echo: false, dispatchSupport: false }] };
const cradleOf = (state: CrownState) => state.ballast.find(item => item.material === 'cable cradle');

it.each(['public', 'service'] as const)('physically catches the cable cradle on the reverse of %s and stages one split load', outlet => {
  const game = replay('cable', openedSplitter);
  const reverse = crownOther(outlet);
  const stud = crownCableStud('low', reverse);
  game.step({ cast: true });
  game.tick(52);
  if (outlet === 'service') {
    game.walk(wheel);
    game.use('service spillway');
  }
  expect(game.world.crown.gate).toBe(outlet);
  game.setWeight(0, 'middle');
  game.setCradle('low', stud.x);
  expect(crownSceneGuide(game.world).attack).toContain('Tether the cradle');
  game.step({ attack: true });
  const tied = cradleOf(game.world.crown);
  expect(tied).toMatchObject({ x: stud.x, lane: 'low', status: 'tethered' });
  expect(crownSceneGuide(game.world).tool).toContain('Ask Safi to call the middle rail');
  game.call('middle');
  game.tick(116 + 252 + 34);
  expect(game.world.crown.threat).toMatchObject({ lane: 'low', outlet: reverse, echo: true });
  expect(cradleOf(game.world.crown)).toMatchObject({ x: stud.x, status: 'tethered', outlet: null });
  game.tick(1);
  const release = game.world.crown.tick;
  expect(cradleOf(game.world.crown)).toMatchObject({ status: 'loose', cableReleasedTick: release });
  game.tick(70);
  expect(Math.abs(cradleOf(game.world.crown)!.x)).toBeGreaterThan(Math.abs(stud.x) + 2);
  game.tick(29);
  const caught = cradleOf(game.world.crown)!;
  expect(caught).toMatchObject({ lane: 'low', outlet: reverse, status: 'caught', cableReleasedTick: release });
  expect(caught.capturedTick! - release).toBeLessThan(100);
  expect(Math.abs(caught.x) - Math.abs(stud.x)).toBeCloseTo(5.15);
  game.tick(1);
  expect(game.world.crown).toMatchObject({ phase: 'settle', solved: 2, records: [openedSplitter.records[0], { cableCatch: true, dispatchSupport: true }] });

  game.tick(74);
  const saved = crownProgress(game.world.crown);
  const staged = cradleOf(game.world.crown);
  expect(game.world.crown.ballast.filter(item => item.status === 'loose')).toEqual([staged]);
  expect(staged).toMatchObject({ id: tied?.id, x: 0, z: rows.low, lane: 'low', outlet: null });
  const { y, ...physical } = staged!;
  expect(Math.abs(y)).toBe(0);
  expect(cradleOf(createCrown({ dispatch: 'cable' }, saved))).toMatchObject(physical);
  expect(cradleOf(retryCrown(game.world.crown))).toMatchObject(physical);
  expect(cradleOf(createCrown({ dispatch: 'refuge' }, saved))).toBeUndefined();
  game.setWeight(0, 'high');
  game.call('high');
  game.tick(460);
  expect(game.world.crown).toMatchObject({ solved: 3, outcome: outlet, records: [{ catches: 1 }, { catches: 1, cableCatch: true }, { catches: 2, dispatchSupport: true }] });
});

it('runs out of reverse travel from the wrong stud, then proves the ordinary chock without a staged cradle', () => {
  const game = replay('cable', openedSplitter);
  game.step({ cast: true });
  game.tick(52);
  game.setWeight(0, 'middle');
  game.setCradle('low', crownCableStud('low', 'public').x);
  game.step({ attack: true });
  expect(game.world.crown.notice).toContain('move it to the east stud');
  expect(crownSceneGuide(game.world).tool).toBeUndefined();
  game.call('middle');
  game.tick(503);
  expect(cradleOf(game.world.crown)).toMatchObject({ status: 'loose', outlet: null });
  expect(game.world.crown).toMatchObject({ solved: 1, lastAttempt: 'missed' });
  expect(game.world.crown.notice).toContain('missed the service spillway return catch');
  game.tick(74);
  game.setWeight(0, 'middle');
  game.setWeight(1, 'low');
  game.step({ attack: true });
  game.call('middle');
  game.tick(590);
  expect(game.world.crown.solved).toBe(2);
  expect(game.world.crown.records[1].cableCatch).toBeUndefined();
  expect(cradleOf(game.world.crown)?.status).toBe('rack');
});
