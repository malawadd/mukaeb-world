import { describe, expect, it } from 'vitest';
import type { Point } from '../../free-roam/sim/types';
import { createLoom, loomGrade, loomGuide, loomLayout, loomProgress, stepLoom, type LoomActor, type LoomOptions, type LoomState } from './loom';

const { pins, receivers, stations, spawn } = loomLayout;
const at = (point: Point, command?: 'interact' | 'attack' | 'cast', id = 'guest'): LoomActor => ({
  ...point, y: 0, id, run: false, interact: command === 'interact', attack: command === 'attack', cast: command === 'cast',
});
const tick = (state: LoomState, ...actors: LoomActor[]) => stepLoom(state, actors.length ? actors : [at(spawn)], state.tick + 1);
function advance(state: LoomState, ticks: number, ...actors: LoomActor[]) {
  for (let count = 0; count < ticks; count += 1) state = tick(state, ...actors);
  return state;
}
function moveMirror(state: LoomState, from: Point, to: Point) {
  state = tick(state, at(from, 'interact'));
  expect(state.mirrors.some(mirror => mirror.owner === 'guest')).toBe(true);
  state = tick(state, at(to, 'interact'));
  expect(state.mirrors.some(mirror => !mirror.owner && mirror.x === to.x && mirror.z === to.z)).toBe(true);
  return state;
}
function raiseTray(options: LoomOptions = {}, latch = true) {
  let state = createLoom(options);
  state = advance(tick(state, at(stations.amber, 'interact')), 82);
  expect(state.phase).toBe('lift');
  expect(state.marks).toEqual({ amber: false, blue: false });
  state = moveMirror(state, pins['east-rest'], pins['lift-turn']);
  expect(state.lit).toEqual(['lift']);
  expect(state.beams[1].to).toEqual(receivers.lift);
  state = advance(state, 270);
  expect(state.phase).toBe('batch');
  expect(state.lift).toBe(1);
  return latch ? tick(state, at(stations.lift, 'interact')) : state;
}

describe('The Glass Loom shared fixed-step rules', () => {
  it('raises real freight with a redirected beam, trades beam power, and seals a paired batch', () => {
    let state = raiseTray();
    state = createLoom({}, loomProgress(state));
    expect(state.armed).toBe(true);
    expect(state.marks).toEqual({ amber: false, blue: false });
    state = tick(state);
    expect(state.lit).toEqual(['amber']);
    state = advance(state, 185);
    expect(state.marks).toEqual({ amber: true, blue: false });
    state = tick(state, at(stations.shutter, 'interact'));
    state = moveMirror(state, pins['center-rest'], pins['blue-turn']);
    expect(state.shutter).toBe('wide');
    expect(state.lit).toEqual(['blue']);
    expect(state.beams.every(beam => beam.mode === 'wide')).toBe(true);
    state = advance(state, 305);
    expect(state.marks).toEqual({ amber: true, blue: true });
    state = tick(state, at(stations.inspect, 'interact'));
    expect(loomGrade(state)).toBe(null);
    const resumed = createLoom({}, loomProgress(state));
    expect(loomProgress(resumed)).toEqual(loomProgress(state));
    state = tick(resumed, at(stations.inspect, 'interact'));
    expect(state.phase).toBe('clear');
    expect(loomGrade(state)).toBe('paired');
    expect(tick(state, at(stations.inspect, 'interact'))).toBe(state);
  });

  it('honors the trade receipt through a physically split ray that charges both receivers together', () => {
    let state = raiseTray({ freight: 'market', integrity: 80 });
    expect(state.spare).toBe(true);
    state = tick(state, at(stations.freight, 'interact'));
    expect(state.prism).toBe(true);
    state = tick(state, at(stations.shutter, 'interact'));
    state = moveMirror(state, pins['lift-turn'], pins['west-cross']);
    state = moveMirror(state, pins['center-rest'], pins['mid-cross']);
    expect(state.lit).toEqual(['amber', 'blue']);
    expect(state.beams.some(beam => beam.from.x === -4 && beam.from.z === -5 && beam.to.x === 0 && beam.to.z === -5)).toBe(true);
    const initialCharge = { ...state.charge };
    state = advance(state, 12);
    expect(state.charge.amber).toBeGreaterThan(initialCharge.amber);
    expect(state.charge.blue).toBeGreaterThan(initialCharge.blue);
    state = advance(state, 310);
    expect(state.marks).toEqual({ amber: true, blue: true });
  });

  it('uses stored lift pressure for a fast mark and restores a dropped tray without erasing it', () => {
    let state = raiseTray({}, false);
    expect(loomGuide(state, at(stations.lift)).prompt).toBe('Lock the raised freight tray');
    state = moveMirror(state, pins['lift-turn'], pins['east-rest']);
    state = advance(state, 520);
    expect(state.lift).toBeLessThan(.88);
    expect(state.marks).toEqual({ amber: true, blue: false });
    expect(loomGuide(state, at(spawn)).objective).toContain('raise the freight tray');
    state = tick(state, at(stations.shutter, 'interact'));
    state = moveMirror(state, pins['east-rest'], pins['lift-turn']);
    state = advance(state, 190);
    expect(loomGuide(state, at(stations.lift)).prompt).toBe('Lock the raised freight tray');
    state = tick(state, at(stations.lift, 'interact'));
    state = advance(state, 530);
    expect(state.lift).toBe(1);
    expect(state.marks).toEqual({ amber: true, blue: false });
  });

  it('gives three humans separate simultaneous work and protects an indirect lane with the crew screen', () => {
    let state = raiseTray({ freight: 'crew', integrity: 67 });
    state = moveMirror(state, pins['lift-turn'], pins['east-rest']);
    state = advance(state, 185);
    state = tick(state, at(stations.freight, 'interact', 'lookout'), at(pins['center-rest'], 'interact', 'carrier'), at(stations.shutter, 'interact', 'tender'));
    expect(state.screen).toBe(true);
    expect(state.spare).toBe(false);
    expect(state.shutter).toBe('wide');
    expect(state.mirrors.find(mirror => mirror.id === 'left')?.owner).toBe('carrier');
    state = tick(state, at(pins['blue-turn'], 'interact', 'carrier'), at(stations.shutter, 'interact', 'tender'), at(stations.diffuser, undefined, 'lookout'));
    expect(state.shutter).toBe('closed');
    state = tick(state, at(stations.shutter, 'interact', 'tender'), at(pins['blue-turn'], undefined, 'carrier'), at(stations.diffuser, undefined, 'lookout'));
    state = advance(state, 220, at(stations.shutter, undefined, 'tender'), at(pins['blue-turn'], undefined, 'carrier'), at(stations.diffuser, undefined, 'lookout'));
    expect(state.shutter).toBe('narrow');
    expect(state.fouls).toBe(0);
    expect(state.marks).toEqual({ amber: true, blue: true });
  });

  it('recovers from a foul using the tender and helper without losing an imprint, and can seal single-grade stock', () => {
    let state = raiseTray();
    state = moveMirror(state, pins['lift-turn'], pins['east-rest']);
    state = advance(state, 185);
    state = moveMirror(state, pins['center-rest'], pins['blue-turn']);
    expect(state.moth.mode).toBe('tell');
    for (let count = 0; count < 150 && !state.fouls; count += 1) state = tick(state);
    expect(state.fouls).toBe(1);
    expect(state.lit).toEqual([]);
    expect(state.marks).toEqual({ amber: true, blue: false });
    state = tick(state, at(stations.inspect, 'interact'));
    const repair = tick(state, at(stations.inspect, 'interact'));
    expect(loomGrade(repair)).toBe('repair');
    state = tick(state, at(stations.inspect, 'attack'));
    expect(state.phase).toBe('batch');
    expect(loomGuide(state, at(spawn)).tool).toContain('widen');
    state = advance(tick(state, at(spawn, 'cast')), 140);
    expect(state.shutter).toBe('wide');
    expect(loomGuide(state, at(spawn)).tool).toContain('polish');
    state = advance(tick(state, at(spawn, 'cast')), 305);
    expect(state.mirrors.find(mirror => mirror.id === 'left')?.fouled).toBe(false);
    state = advance(state, 250);
    expect(state.marks).toEqual({ amber: true, blue: true });
  });

  it('spends one spare face and does not restore it by re-entering the batch', () => {
    const freight = { freight: 'crew', integrity: 100 } as const;
    let state = raiseTray(freight);
    state = moveMirror(state, pins['lift-turn'], pins['east-rest']);
    state = advance(state, 185);
    state = moveMirror(state, pins['center-rest'], pins['blue-turn']);
    state = advance(state, 140);
    expect(state.mirrors.find(mirror => mirror.id === 'left')?.fouled).toBe(true);
    state = tick(state, at(pins['blue-turn'], 'attack'));
    expect(state).toMatchObject({ spare: false, spareUsed: true, marks: { amber: true } });
    expect(state.mirrors.find(mirror => mirror.id === 'left')?.fouled).toBe(false);
    const resumed = createLoom(freight, loomProgress(state));
    expect(resumed).toMatchObject({ spare: false, spareUsed: true, phase: 'batch', marks: { amber: true } });
  });

  it('rotates or picks up a real mirror, resolves simultaneous ownership, and parks it safely on disconnect', () => {
    let state = createLoom();
    state = tick(state, at(pins['center-rest'], 'interact', 'z'), at(pins['center-rest'], 'interact', 'a'));
    expect(state.mirrors.find(mirror => mirror.id === 'left')?.owner).toBe('a');
    state = tick(state, at(pins['blue-turn'], 'attack', 'a'), at(pins['east-rest'], 'interact', 'z'));
    expect(state.mirrors.find(mirror => mirror.id === 'left')?.angle).toBeCloseTo(Math.PI / 2);
    state = tick(state, at(pins['center-rest'], 'interact', 'z'), at(pins['blue-turn'], undefined, 'a'));
    state = tick(state, at(spawn, undefined, 'z'));
    expect(state.mirrors.map(mirror => mirror.pin)).toEqual(['east-rest', 'center-rest']);
    expect(state.mirrors.every(mirror => !mirror.owner)).toBe(true);
  });
});
