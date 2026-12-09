import { expect, it } from 'vitest';
import type { Point, RoamInput } from '../../free-roam/sim/types';
import type { SpringScenery } from '../rendererTypes';
import { createGlassback, glassbackBeats, glassbackBrace, glassbackGuide, glassbackLayout as layout, retryGlassback, stepGlassback,
  type GlassbackActor, type GlassbackOptions, type GlassbackSide, type GlassbackState } from './glassback';
import { glassbackDistance } from './glassbackLayout';
import { vaultSpawn, walkVault } from './movement';

const neutral: RoamInput = { x: 0, z: 0, run: false, interact: false, launch: false, ascend: false, descend: false, attack: false };
const arena: SpringScenery = { art: [], tiles: [], heightAt: () => 0,
  blocked: (point, radius) => Math.abs(point.x) + radius >= 16 || Math.abs(point.z) + radius >= 16 };

const actor = (at: Point, id: string, action: Partial<GlassbackActor> = {}): GlassbackActor =>
  ({ ...at, id, y: 0, run: false, interact: false, attack: false, ...action });
const frame = (state: GlassbackState, ...actors: GlassbackActor[]) => stepGlassback(state, actors, state.tick + 1);

function until(state: GlassbackState, done: (state: GlassbackState) => boolean, party: readonly GlassbackActor[]) {
  for (let i = 0; i < 500 && !done(state); i++) state = frame(state, ...party);
  expect(done(state), `${state.phase}: ${state.notice}`).toBe(true);
  return state;
}

function start(options: Partial<GlassbackOptions>) {
  let state = createGlassback(options), player = vaultSpawn(layout.spawn.z), struck = 0;
  const step = (input: Partial<RoamInput> = {}) => {
    const next = { ...neutral, ...input };
    player = walkVault(player, next, arena);
    state = frame(state, { ...player, id: 'guest', attack: next.attack, interact: next.interact, cast: next.cast, run: next.run });
    if (state.hits.includes('guest')) struck++;
  };
  function walk(to: Point, run = true) {
    for (let i = 0; i < 502 && glassbackDistance(player, to) > .125; i++) step({ x: to.x - player.x, z: to.z - player.z, run });
    expect(glassbackDistance(player, to), `Walk to ${to.x},${to.z}`).toBeLessThanOrEqual(.125);
  }
  function reach(predicate: (state: GlassbackState) => boolean) {
    for (let i = 0; i < 500 && !predicate(state); i++) step();
    expect(predicate(state), `${state.phase}: ${state.notice}`).toBe(true);
  }
  return { read: () => state, hits: () => struck, step, walk, reach };
}

type Solo = ReturnType<typeof start>;

function ring(play: Solo, side: GlassbackSide) {
  const bell = glassbackBeats[play.read().beat].bells[side];
  play.walk(bell);
  play.step({ cast: true });
  play.reach(state => state.lit === side);
  play.step({ attack: true });
  play.reach(state => state.phase === 'locked');
  play.walk({ x: bell.x, z: bell.z + 3.5 });
  play.reach(state => state.phase === 'opening');
}

function solo(options: Partial<GlassbackOptions>, quiet: boolean) {
  const play = start(options);
  play.walk(layout.supply);
  play.step({ interact: true });
  for (const side of ['west', 'east'] as const) {
    ring(play, side);
    const stage = play.read().beat;
    play.walk(glassbackBeats[stage].work[side]);
    play.step(stage === 0 ? { interact: true } : { attack: true });
    expect(play.read().cleared).toBe(stage + 1);
  }
  if (quiet) {
    play.walk(layout.panels.east);
    play.step({ interact: true });
    expect(play.read().lit).toBeNull();
    play.walk(glassbackBeats[2].bells.west);
    play.step({ interact: true, run: false });
    expect(play.read().phase).toBe('calming');
    play.walk(glassbackBeats[2].work.west, false);
    play.reach(state => state.phase === 'opening');
  } else {
    ring(play, 'east');
    play.walk(glassbackBeats[2].work.east);
  }
  play.step({ interact: true });
  expect(play.read()).toMatchObject({ phase: 'clear', cleared: 3, tram: { integrity: options.integrity ?? 100 } });
  expect(play.hits()).toBe(0);
  play.reach(state => state.tram.z === -12);
  return play.read();
}

it.each([
  { load: 'light', gallery: 'quiet', orchard: 'reserve', integrity: 81, quiet: true },
  { load: 'ballast', gallery: 'rough', orchard: 'growers', integrity: 63, quiet: false },
  { load: 'light', gallery: 'rough', orchard: 'growers', integrity: 47, quiet: true },
  { load: 'ballast', gallery: 'quiet', orchard: 'reserve', integrity: 92, quiet: false },
] as const)('walks from the apron and frees all three points solo, $load $gallery $orchard quiet=$quiet', ({ quiet, ...options }) => {
  const cleared = solo(options, quiet);
  expect(cleared.records.map(record => [record.beat, record.side, record.quiet])).toEqual([[0, 'west', false], [1, 'east', false], [2, quiet ? 'west' : 'east', quiet]]);
  expect(cleared).toEqual(solo(options, quiet));
  if (options.orchard === 'growers' || quiet) expect(cleared.supply).toBe('used');
});

it('lets the rigger physically hold the center clamp past its normal closing', () => {
  const point = glassbackBeats[0].work.west, bell = glassbackBeats[0].bells.west;
  const open = (brace: boolean) => {
    let state = createGlassback({ gallery: 'rough' });
    state = frame(state, actor(layout.panels.west, 'switcher', { interact: true }),
      actor(glassbackBrace(state), 'rigger', { interact: brace }), actor(bell, 'caller', { attack: true }));
    return until(state, next => next.phase === 'opening', [actor(layout.recovery, 'switcher')]);
  };
  const normal = open(false), braced = open(true), step = normal.until + 1;
  expect(braced.until).toBeGreaterThan(step);
  const worker = actor(point, 'rigger', { interact: true });
  expect(stepGlassback(normal, [worker], step).cleared).toBe(0);
  expect(stepGlassback(braced, [worker], step).cleared).toBe(1);
});

it('lets three separate actors set the light, hold the charge outside the rail and finish their physical stations', () => {
  let state = createGlassback({ gallery: 'rough', load: 'ballast' });
  for (const side of ['east', 'west'] as const) {
    const { beat } = state, at = glassbackBeats[beat];
    const runner = actor(at.bells[side], 'runner');
    const switcher = actor(layout.panels[side], 'switcher');
    const rigger = actor({ x: at.work[side].x, z: at.work[side].z + 3.8 }, 'rigger');
    const startTick = [{ ...runner, attack: true }, { ...switcher, interact: true }, rigger];
    const aimed = frame(state, ...startTick);
    expect(aimed).toEqual(frame(state, ...[...startTick].reverse()));
    expect(aimed.threat?.to).toEqual(beat === 1 ? at.work[side] : at.bells[side]);
    state = until(aimed, next => next.phase === 'opening', [actor(layout.spawn, 'runner'), switcher, rigger]);
    if (beat === 1) {
      for (let i = 0; i < 550; i++) state = frame(state, runner, switcher, rigger);
      expect(state).toMatchObject({ phase: 'opening', cleared: 1, until: 0 });
    }
    expect(state.cleared).toBe(beat);
    expect(frame(state, { ...rigger, interact: true, attack: true }, switcher).cleared).toBe(beat);
    const finish = { ...rigger, ...at.work[side], interact: beat === 0, attack: beat === 1 };
    state = frame(state, runner, switcher, finish);
    expect(state.cleared).toBe(beat + 1);
  }
  const tender = actor(layout.panels.west, 'switcher');
  const guide = actor(glassbackBeats[2].bells.west, 'runner');
  const rigger = actor(glassbackBeats[2].work.west, 'rigger');
  state = frame(state, { ...tender, interact: true }, { ...guide, run: true, interact: true }, rigger);
  expect(state.phase).toBe('setup');
  state = frame(state, tender, { ...guide, interact: true }, rigger);
  expect(state.phase).toBe('calming');
  state = until(state, next => next.phase === 'opening', [tender, guide, rigger]);
  expect(glassbackGuide(state, rigger).prompt).toBe('Release den-side rail latch');
  expect(frame(state, tender, guide, { ...rigger, interact: true })).toMatchObject({ phase: 'clear', cleared: 3 });
});

function miss(load: GlassbackOptions['load'], padded = false, integrity = 100, cleared: 0 | 1 | 2 = 0) {
  let state = createGlassback({ load, gallery: 'rough', orchard: 'growers', integrity }, cleared);
  if (padded) {
    state = frame(state, actor(layout.supply, 'rigger', { interact: true }));
    state = frame(state, actor(glassbackBrace(state), 'rigger', { interact: true }));
  }
  state = frame(state, actor(glassbackBeats[state.beat].bells.west, 'rigger', { attack: true }));
  const apron = actor(layout.spawn, 'spotter'), target = actor({ x: 0, z: state.tram.z - 2.4 }, 'rigger');
  state = until(state, t => t.phase === 'locked', [apron, target]);
  const fixed = state.threat;
  state = frame(state, actor(layout.panels.west, 'spotter', { interact: true }), target);
  expect(state.threat).toBe(fixed);
  let hitCount = 0;
  for (let i = 0; i < 360 && state.phase !== 'setup' && state.phase !== 'recover'; i++) {
    state = frame(state, apron, target);
    expect(state.hits).not.toContain(apron.id);
    hitCount += Number(state.hits.includes(target.id));
  }
  expect(hitCount).toBe(1);
  return state;
}

it('freezes the lane and protects the apron, while cargo weight and orchard reed padding change a mistake’s cost', () => {
  expect(miss('light').tram.integrity).toBe(78);
  expect(miss('ballast').tram.integrity).toBe(85);
  expect(miss('light', true).tram.integrity).toBe(91);
});

it('rights a tipped tram behind the shield and preserves completed obstructions after a wipe', () => {
  let state = miss('light', false, 15, 1);
  expect(state).toMatchObject({ phase: 'recover', cleared: 1, tram: { integrity: 0 } });
  state = frame(state, actor({ x: 0, z: -3 }, 'guest', { interact: true }));
  expect(state.phase).toBe('recover');
  state = frame(state, actor(layout.recovery, 'guest', { interact: true }));
  expect(state).toMatchObject({ phase: 'setup', cleared: 1, beat: 1, repairs: 1, tram: { z: 3, integrity: 45 } });
  expect(retryGlassback(state)).toMatchObject({ phase: 'setup', cleared: 1, beat: 1, repairs: 2 });
});
