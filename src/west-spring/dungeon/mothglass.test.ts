import { describe, expect, it } from 'vitest';
import type { Position, RoamInput } from '../../free-roam/sim/types';
import { stepMothglass } from './mothglass';
import { mothglassBeamTarget, createMothglass, mothglassExposed, mothglassProgress, type MothglassState } from './mothglassState';
import { advanceMothglassCheckpoint, readMothglassCheckpoint } from './mothglassCheckpoint';
import { mothglassLayout as at, mothglassBlocked, mothglassDistance, type MothglassSide } from './mothglassLayout';
import { mothglassWork, type MothglassActor } from './mothglassWork';
import { createMothglassScene, stepMothglassScene } from './mothglassPlay';
import { mothglassScenery } from './mothglassArt';

const act = (point: Position, commands: Partial<MothglassActor> = {}): MothglassActor => ({ ...point, id: 'guest',
  interact: false, attack: false, cast: false, ...commands });
const perform = (state: MothglassState, ...party: MothglassActor[]) => stepMothglass(state, party, state.tick + 1);
function waitFor(state: MothglassState, predicate: (current: MothglassState) => boolean, party = [act(at.spawn)], limit = 960) {
  for (let i = 0; i < limit && !predicate(state); i++) state = perform(state, ...party);
  expect(predicate(state), state.notice).toBe(true);
  return state;
}

function bloomNursery(state: MothglassState) {
  expect(mothglassBeamTarget(state)?.id).toBe('nursery-west');
  state = perform(state, act(at.source.nursery, { attack: true }));
  state = waitFor(state, current => current.bloomed.includes('nursery-west'));
  state = perform(state, act(at.prism.nursery, { interact: true }));
  state = perform(state, act(at.source.nursery, { attack: true }));
  return waitFor(state, current => current.phase === 'gallery');
}

describe('Mothglass fixed-step encounter', () => {
  it('requires the correct glass and the right side, visible in the single beam, before opening the center gate', () => {
    let state = createMothglass('refill');
    expect(mothglassBlocked({ x: 0, z: at.wall.z }, .45, state.phase)).toBe(true);
    for (let i = 0; i < 145; i++) state = perform(state, act(at.spawn));
    expect(state.bloomed).toEqual([]);
    const wrong = perform(state, act({ x: -8, y: 0, z: 12.5 }, { attack: true }));
    expect(wrong.tones.nursery).toBe('amber');
    state = bloomNursery(state);
    expect(state.bloomed).toEqual(['nursery-west', 'nursery-east']);
    expect(mothglassBlocked({ x: 0, z: at.wall.z }, .45, state.phase)).toBe(false);
    expect(mothglassBlocked({ x: 4, z: at.wall.z }, .45, state.phase)).toBe(true);
  });

  it.each([['refill', 'west'], ['orchard', 'east']] as const)('uses all three roles to secure the exposed %s lot through gusts', (supply, site) => {
    let state = bloomNursery(createMothglass(supply));
    expect(mothglassExposed(supply)).toBe(site);
    if (site === 'east') state = perform(state, act(at.prism.gallery, { interact: true }));
    const sid = `${site}-near` as const, fid = `${site}-far` as const;
    state = waitFor(state, current => current.bloomed.includes(sid));
    state = waitFor(state, current => current.pulse === 'tell');
    state = perform(state, act(at.source.gallery, { attack: true }));
    state = waitFor(state, current => current.scatters > 0, [act(at.prism.gallery)]);
    expect(state.moth.mode).toBe('folded');
    expect(state.bloomed).toContain(sid);
    expect(state.bloomed).not.toContain(fid);
    const lamp = act(at.source.gallery, { id: 'lamp' }), facet = act(at.prism.gallery, { id: 'facet' });
    const shade = act(at.plate, { id: 'shade' });
    expect(mothglassWork(state, lamp, 3).cast).toBeUndefined();
    state = perform(state, lamp, facet, shade);
    expect(state.shaded).toBe(true);
    const before = state.scatters;
    state = waitFor(state, current => current.bloomed.includes(fid), [facet, shade, lamp]);
    expect(state.scatters).toBe(before);
    state = perform(state, act(at.harvest[site], { interact: true, id: 'shade' }), facet, lamp);
    expect(state).toMatchObject({ phase: 'return', tray: { owner: 'shade', site, kind: 'carried' } });
    const checkpoint = readMothglassCheckpoint(JSON.parse(JSON.stringify(mothglassProgress(state))));
    expect(createMothglass(supply, checkpoint).tray).toMatchObject({ site, kind: 'ready', owner: null });
    state = perform(state, shade, { ...lamp, ...at.desk, interact: true });
    expect(state.tray.kind).toBe('carried');
    state = perform(state, lamp, { ...shade, ...at.desk, interact: true });
    expect(state.tray).toMatchObject({ kind: 'filed', owner: null, site });
    expect(readMothglassCheckpoint(mothglassProgress(state))?.phase).toBe('clear');
  });

  it('sends a solo keeper to the real plate and allows the safe branch without shade', () => {
    let state = bloomNursery(createMothglass('refill'));
    const start = state.keeper;
    state = perform(state, act(at.source.gallery, { cast: true }));
    expect(state.keeper.job).toBe('walking');
    state = waitFor(state, current => current.keeper.job === 'holding', [act(at.source.gallery)]);
    expect(mothglassDistance(start, state.keeper)).toBeGreaterThan(10);
    expect(mothglassDistance(state.keeper, at.plate)).toBeLessThan(.31);
    state = perform(state, act(at.prism.gallery, { interact: true }));
    state = waitFor(state, current => current.bloomed.includes('east-near'));
    state = waitFor(state, current => current.keeper.job === 'idle', undefined, 1200);
    state = perform(state, act(at.source.gallery, { attack: true }));
    state = waitFor(state, current => current.bloomed.includes('east-far'));
    expect(state.scatters).toBe(0);
  });

  it('resumes one physical tray and carries it through the real center passage', () => {
    const bloomed = ['nursery-west', 'nursery-east', 'west-near', 'west-far'] as const;
    const checkpoint = { phase: 'return' as const, site: 'west' as MothglassSide, bloomed };
    let scene = createMothglassScene('refill', checkpoint);
    const blank: RoamInput = { x: 0, z: 0, run: false, interact: false, attack: false, cast: false, launch: false, ascend: false, descend: false };
    const input = (value: Partial<RoamInput>) => { scene = stepMothglassScene(scene, { ...blank, ...value }, mothglassScenery()); };
    const walk = (point: Position) => {
      for (let i = 0; i < 900 && mothglassDistance(scene.player, point) > .14; i++) input({ x: point.x - scene.player.x, z: point.z - scene.player.z, run: true });
      expect(mothglassDistance(scene.player, point)).toBeLessThan(.15);
    };
    input({ interact: true });
    expect(scene.player.carryingLoad).toBe(true);
    walk({ x: 0, y: 0, z: -1 });
    walk({ x: 0, y: 0, z: 4 });
    walk(at.desk);
    input({ interact: true });
    expect(scene.cleared).toBe(true);
    const malicious = { ...checkpoint, site: 'east' };
    expect(readMothglassCheckpoint(malicious)).toBeUndefined();
    expect(advanceMothglassCheckpoint(checkpoint, { phase: 'gallery', bloomed, site: null })).toBe(checkpoint);
  });
});
