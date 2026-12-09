import { expect } from 'vitest';
import type { Point, RoamInput } from '../../free-roam/sim/types';
import type { SpringScenery } from '../rendererTypes';
import { vaultSpawn, walkVault } from './movement';
import { createThreadglass, stepThreadglass, threadglassArrival, threadglassBlocked, threadglassGuide, threadglassLayout as at,
  type ThreadglassActor, type ThreadglassCheckpoint, type ThreadglassPlate, type ThreadglassState, type ThreadglassSupply } from './threadglass';
import { threadglassDistance } from './threadglassLayout';

const idle: RoamInput = { x: 0, z: 0, run: false, attack: false, interact: false, launch: false, ascend: false, descend: false };

export function actor(id: string, point: Point, actions: Partial<ThreadglassActor> = {}): ThreadglassActor {
  return { ...point, y: 0, id, run: false, interact: false, attack: false, ...actions };
}

export function run(supply: ThreadglassSupply, checkpoint?: ThreadglassCheckpoint) {
  let state = createThreadglass(supply, checkpoint), player = { ...vaultSpawn(15), ...threadglassArrival(state) };
  const scenery: SpringScenery = { tiles: [], art: [], heightAt: () => 0,
    blocked: (point, radius) => threadglassBlocked(state.phase, point, radius) };
  const read = () => state;
  const guide = () => threadglassGuide(state, actor('recorder', player));
  const position = () => player;

  function step(input: Partial<RoamInput> = {}, crew: readonly ThreadglassActor[] = []) {
    const controls = { ...idle, ...input };
    player = walkVault(player, controls, scenery);
    state = stepThreadglass(state, [actor('recorder', player, { interact: controls.interact, attack: controls.attack,
      cast: controls.cast, run: player.gait === 'run' }), ...crew], state.tick + 1);
  }

  function walk(point: Point, fast = false) {
    for (let tick = 0; tick < 950 && threadglassDistance(player, point) > .087; tick++) {
      step({ x: point.x - player.x, z: point.z - player.z, run: fast });
    }
    expect(threadglassDistance(player, point), `footing at ${player.x},${player.z} approaching ${point.x},${point.z}`).toBeLessThan(.087);
  }

  function use(point: Point, input: Partial<RoamInput> = { interact: true }) {
    walk(point);
    step(input);
  }

  function until(predicate: (value: ThreadglassState) => boolean, limit = 1500, crew: readonly ThreadglassActor[] = []) {
    for (let i = 0; i < limit && !predicate(state); i++) step({}, crew);
    expect(predicate(state), `${state.tick} / beat ${state.beat} / ${state.trace.status}: ${state.notice}`).toBe(true);
  }

  function arch(plate: 'west' | 'east', direction: 'north' | 'south') {
    const { x } = at.gates[plate];
    walk({ x, z: direction === 'north' ? 6.2 : 2.6 });
    walk({ x, z: direction === 'north' ? 2.6 : 6.2 });
  }

  function record() {
    walk(at.traceStart);
    until(value => value.warden.phase === 'idle');
    expect(guide().attack).toBe('Start recording footsteps');
    step({ attack: true });
    expect(read().trace.status).toBe('recording');
  }

  return { read, guide, position, step, walk, use, until, arch, record };
}

export function waitForPlate(walk: ReturnType<typeof run>, plate: ThreadglassPlate) {
  walk.until(value => value.activePlate === plate);
  expect(threadglassDistance(walk.read().warden, at.plates[plate])).toBeLessThanOrEqual(1.22);
}
