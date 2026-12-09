import { describe, expect, it } from 'vitest';
import { advanceThreadglassCheckpoint, createThreadglass, readThreadglassCheckpoint, threadglassArrival, threadglassBlocked,
  threadglassLayout as at, threadglassProgress } from './threadglass';
import { threadglassDistance } from './threadglassLayout';
import { threadglassCapacity } from './threadglassState';
import { actor, run, waitForPlate } from './threadglassTestHarness';

describe('Threadglass Archive with the physical barrier and walking', () => {
  it('replays the three ordered trails and physically carries a felt folio back through an arch', () => {
    const walk = run('felt');
    expect(threadglassBlocked('survey', at.gates.west, .39)).toBe(true);
    walk.use(at.readers.west);
    expect(walk.guide().detail).toContain('West strip read');
    walk.use(at.readers.east);
    expect(threadglassProgress(walk.read())).toEqual({ phase: 'archive', beat: 0 });
    expect(threadglassBlocked('archive', at.gates.west, .39)).toBe(false);
    expect(threadglassBlocked('archive', { x: 0, z: at.wall.z }, .39)).toBe(true);

    walk.record();
    walk.arch('west', 'north');
    walk.walk(at.plates.west);
    walk.step({ attack: true });
    expect(walk.read().trace.samples.every((sample, i, list) => i === 0 || sample.at - list[i - 1].at >= 3)).toBe(true);
    walk.walk(at.latches.west);
    waitForPlate(walk, 'west');
    expect(walk.guide().prompt).toBe('Lock the west latch');
    walk.step({ interact: true });
    expect(walk.read().beat).toBe(1);

    walk.arch('west', 'south');
    walk.use(at.modes.knot);
    walk.record();
    walk.step({ cast: true });
    expect(walk.read().helper).toMatchObject({ plate: 'east', ready: false });
    walk.arch('west', 'north');
    walk.walk(at.plates.west);
    walk.walk(at.plates.east);
    walk.step({ interact: true });
    expect(walk.read().trace.samples.at(-1)?.knot).toBe(true);
    walk.step({ attack: true });
    walk.until(value => value.prefix === 1);
    expect(threadglassDistance(walk.read().warden, at.plates.west)).toBeLessThanOrEqual(1.22);
    walk.until(value => value.beat === 2);

    walk.arch('east', 'south');
    walk.use(at.modes.line);
    walk.record();
    walk.step({ cast: true });
    walk.arch('east', 'north');
    walk.walk(at.plates.east);
    walk.walk(at.plates.west);
    walk.walk(at.plates.crown);
    walk.step({ attack: true });
    walk.until(value => value.prefix === 1);
    expect(threadglassDistance(walk.read().warden, at.plates.east)).toBeLessThanOrEqual(1.22);
    walk.until(value => value.prefix === 2);
    expect(threadglassDistance(walk.read().warden, at.plates.west)).toBeLessThanOrEqual(1.22);
    walk.until(value => value.phase === 'return');
    expect(walk.read().folio.kind).toBe('ready');
    expect(threadglassProgress(walk.read())).toMatchObject({ phase: 'return', beat: 3 });
    walk.use(at.folio);
    expect(walk.read().folio.carrier).toBe('recorder');
    walk.arch('east', 'south');
    walk.use(at.worktable);
    expect(threadglassProgress(walk.read())).toMatchObject({ phase: 'clear', beat: 3 });
    expect(walk.read()).toMatchObject({ faults: 0, folio: { kind: 'delivered', carrier: null } });
  });

  it('retains one correct lead impression with seed resin when a later wrong turn spoils the replay', () => {
    const walk = run('resin', { phase: 'archive', beat: 1 });
    walk.use(at.resinDesk);
    walk.record();
    walk.arch('east', 'north');
    walk.walk(at.plates.east);
    walk.step({ attack: true });
    walk.until(value => value.trace.status === 'failed');
    expect(walk.read().notice).toContain('touched East before West');
    expect(walk.read().resin).toBe('ready');
    expect(walk.read().trace.reusable).toBe(false);
    walk.arch('east', 'south');

    walk.record();
    walk.arch('west', 'north');
    walk.walk(at.plates.west);
    walk.walk(at.plates.crown);
    walk.step({ attack: true });
    walk.until(value => value.trace.status === 'failed');
    expect(walk.read().notice).toContain('touched Crown before East');
    expect(threadglassProgress(walk.read())).toEqual({ phase: 'archive', beat: 1, resinUsed: true, retained: 1 });
    const recovered = run('resin', threadglassProgress(walk.read()));
    expect(recovered.read()).toMatchObject({ prefix: 1, retained: 1, resin: 'used', trace: { samples: [], status: 'armed' } });
    recovered.record();
    recovered.arch('east', 'north');
    recovered.walk(at.plates.east);
    recovered.step({ attack: true });
    recovered.walk(at.latches.east);
    waitForPlate(recovered, 'east');
    recovered.step({ interact: true });
    expect(threadglassProgress(recovered.read())).toEqual({ phase: 'archive', beat: 2, resinUsed: true });
  });

  it('rejects a trail that clears the player but clips the wider Warden, then accepts a centered retry', () => {
    const walk = run('felt', { phase: 'archive', beat: 0 });
    const narrow = { x: -4.47, z: at.wall.z };
    expect(threadglassBlocked('archive', narrow, .39)).toBe(false);
    expect(threadglassBlocked('archive', narrow, at.wardenRadius)).toBe(true);
    walk.record();
    walk.walk({ x: narrow.x, z: 6.2 });
    walk.walk({ x: narrow.x, z: 2.6 });
    walk.walk(at.plates.west);
    walk.step({ attack: true });
    walk.until(value => value.trace.status === 'failed');
    expect(walk.read().notice).toContain('clipped the edge');
    expect(walk.read().beat).toBe(0);
    walk.arch('west', 'south');
    walk.record();
    walk.step({ cast: true });
    walk.arch('west', 'north');
    walk.walk(at.plates.west);
    walk.step({ attack: true });
    walk.until(value => value.beat === 1);
  });

  it('keeps a missed but valid trail for a faster retry and preserves the fault count', () => {
    const walk = run('felt', { phase: 'archive', beat: 0 });
    walk.record();
    walk.arch('west', 'north');
    walk.walk(at.plates.west);
    walk.step({ attack: true });
    const samples = walk.read().trace.samples;
    waitForPlate(walk, 'west');
    walk.until(value => value.trace.status === 'failed');
    expect(walk.read().trace.reusable).toBe(true);
    expect(walk.read()).toMatchObject({ beat: 0, faults: 1 });
    walk.arch('west', 'south');
    walk.walk(at.traceStart);
    walk.until(value => value.warden.phase === 'idle');
    expect(walk.guide()).toMatchObject({ prompt: 'Replay the same footsteps', attack: 'Start recording footsteps' });
    walk.step({ cast: true });
    walk.step({ interact: true });
    expect(walk.read().trace.samples).toBe(samples);
    walk.until(value => value.beat === 1);
    expect(walk.read().faults).toBe(1);
  });

  it('pauses on the exact chosen footprint while a knot trace plays', () => {
    const walk = run('felt', { phase: 'archive', beat: 0 });
    walk.use(at.modes.knot);
    walk.record();
    walk.arch('west', 'north');
    walk.walk({ ...at.plates.west, z: 1.85 });
    walk.step({ interact: true });
    const knot = walk.read().trace.samples.find(sample => sample.knot)!;
    walk.walk(at.plates.west);
    walk.step({ attack: true });
    walk.until(value => value.trace.pauseUntil > value.tick);
    expect(walk.read().trace.latchHold).toBeNull();
    expect(walk.read().warden.x).toBeCloseTo(knot.x, 5);
    expect(walk.read().warden.z).toBeCloseTo(knot.z, 5);
    const tick = walk.read().tick;
    walk.until(value => value.tick >= tick + 60, 90);
    expect(walk.read().warden.x).toBeCloseTo(knot.x, 5);
    expect(walk.read().warden.z).toBeCloseTo(knot.z, 5);
    expect(walk.read().trace.status).toBe('playing');
  });
});

it('lets three acting players choose a knot, record and pin real feet, then operate the final latch', () => {
  const walk = run('felt', { phase: 'archive', beat: 0 });
  walk.walk(at.traceStart);
  const scribe = actor('binder', at.modes.knot, { interact: true });
  const keeper = actor('keeper', at.latches.west, { cast: true });
  walk.step({ attack: true }, [keeper, scribe]);
  expect(walk.read()).toMatchObject({ trace: { mode: 'knot', owner: 'recorder' }, helper: null });
  walk.arch('west', 'north');
  walk.walk(at.plates.west);
  walk.step({}, [actor('binder', walk.position(), { interact: true }), keeper]);
  expect(walk.read().trace.samples.at(-1)?.knot).toBe(true);
  walk.step({ attack: true }, [scribe, keeper]);
  waitForPlate(walk, 'west');
  expect(walk.guide().prompt).toBeNull();
  walk.step({}, [scribe, { ...keeper, interact: true }]);
  expect(walk.read().beat).toBe(1);
});

it('validates whole-beat checkpoints, preserves resource use and resumes the folio north of the arch', () => {
  const archive = { phase: 'archive', beat: 2, resinUsed: true, retained: 1 } as const;
  const completed = { phase: 'return', beat: 3, resinUsed: true } as const;
  expect(readThreadglassCheckpoint({ ...archive, retained: 2 })).toBeUndefined();
  expect(readThreadglassCheckpoint({ ...archive, resinUsed: false })).toBeUndefined();
  expect(advanceThreadglassCheckpoint(archive, { phase: 'return', beat: 3 })).toBe(archive);
  expect(advanceThreadglassCheckpoint(archive, completed)).toBe(completed);
  expect(advanceThreadglassCheckpoint(completed, archive)).toBe(completed);
  const returned = createThreadglass('resin', completed);
  expect(threadglassArrival(returned).z).toBeLessThan(at.wall.z);
  expect(returned.folio).toMatchObject({ kind: 'ready', ...at.folio });
  expect(threadglassCapacity('felt')).toBeGreaterThan(threadglassCapacity('resin'));
});

const secondSeal = { phase: 'archive', beat: 1 } as const;

it('keeps the ordinary felt route when the recorder finishes on East', () => {
  const walk = run('felt', secondSeal);
  walk.record();
  walk.arch('west', 'north');
  walk.walk(at.plates.west, true);
  walk.walk(at.plates.east, true);
  walk.step({ attack: true });
  walk.walk(at.latches.east);
  waitForPlate(walk, 'east');
  walk.step({ interact: true });
  expect(walk.read()).toMatchObject({ beat: 2, mode: 'line', faults: 0 });
});

function throughEast(useKnot: boolean) {
  const walk = run('felt', secondSeal);
  if (useKnot) walk.use(at.modes.knot);
  walk.record();
  walk.arch('west', 'north');
  walk.walk(at.plates.west, true);
  walk.walk(at.knotEyes.east, true);
  if (useKnot) expect(walk.guide().prompt).toBe('Tie this footprint to the east latch');
  walk.step({ interact: useKnot });
  walk.walk({ x: 3, z: -7.4 }, true);
  walk.step({ attack: true });
  waitForPlate(walk, 'east');
  return walk;
}

it('ties the actual through-trail footprint so a late operator can lock after running chalk has moved on', () => {
  const running = throughEast(false);
  const tied = throughEast(true);
  const lateBy = 175;
  const runningArrived = running.read().tick + lateBy;
  const tiedArrived = tied.read().tick + lateBy;
  const pin = tied.read().trace.samples.find(sample => sample.knot)!;
  expect(tied.read().trace.samples.at(-1)?.x).toBeLessThan(3.25);
  tied.until(value => value.trace.latchHold?.phase === 'waiting');
  const stop = tied.read().trace.clock;
  running.until(value => value.tick >= runningArrived);
  tied.until(value => value.tick >= tiedArrived);
  expect(running.read().activePlate).toBeNull();
  expect(tied.read().warden).toMatchObject({ x: pin.x, z: pin.z, phase: 'replay' });
  expect(tied.read().trace.clock).toBe(stop);
  expect(tied.guide().prompt).toBeNull();
  running.use(at.latches.east);
  expect(running.read().beat).toBe(1);
  tied.walk(at.latches.east, true);
  expect(tied.read().trace.latchHold?.phase).toBe('working');
  expect(tied.guide().prompt).toBe('Lock the east latch');
  tied.step({ interact: true });
  expect(tied.read()).toMatchObject({ beat: 2, faults: 0, trace: { latchHold: null } });
  expect(threadglassProgress(tied.read())).toEqual({ phase: 'archive', beat: 2, resinUsed: undefined });
});

it('lets an expired knot reuse the same recorded trail without saving unfinished work', () => {
  const walk = throughEast(true);
  const samples = walk.read().trace.samples;
  walk.until(value => value.trace.latchHold?.phase === 'waiting');
  walk.until(value => value.trace.status === 'failed', 350);
  expect(walk.read().notice).toContain('East knot slipped');
  expect(walk.read().trace).toMatchObject({ reusable: true, latchHold: null });
  expect(threadglassProgress(walk.read())).toEqual(secondSeal);
  walk.arch('east', 'south');
  walk.walk(at.traceStart);
  walk.until(value => value.warden.phase === 'idle');
  walk.step({ cast: true });
  walk.step({ interact: true });
  expect(walk.read().trace.samples).toBe(samples);
  walk.until(value => value.beat === 2);
  expect(walk.read().faults).toBe(1);
});

it('keeps the required impressions in order even when a footprint is pinned on the final eye', () => {
  const walk = run('resin', secondSeal);
  walk.use(at.modes.knot);
  walk.record();
  walk.arch('east', 'north');
  walk.use(at.knotEyes.east);
  walk.step({ attack: true });
  walk.until(value => value.trace.status === 'failed');
  expect(walk.read().notice).toContain('touched East before West');
  expect(walk.read().trace.latchHold).toBeNull();
});
