import type { Position, RoamInput } from '../../free-roam/sim/types';
import type { SpringScenery } from '../rendererTypes';
import { gorgeFacing, gorgeGround, gorgeInside, gorgeLayout, gorgeNear, gorgeSurfaceAt, type GorgeSurface } from './gorgeLayout';
import { gorgeSpawn, type GorgePilot, type GorgeState } from './gorgeState';
import { gorgeWind } from './gorgeWind';

const step = 1 / 60;
export type GorgeCollision = Pick<SpringScenery, 'blocked'>;

const approach = (value: number, goal: number, amount: number) => value + Math.sign(goal - value) * Math.min(Math.abs(goal - value), amount);
const angleDiff = (from: number, to: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
const glideYaw = (yaw: number, input: RoamInput, turn: number) => input.x || input.z
  ? yaw + approach(0, angleDiff(yaw, Math.atan2(input.x, input.z)), turn * step) : yaw;

function gorgeFins(at: Position) {
  return gorgeLayout.fins.some(fin => at.y < fin.y && Math.abs(at.x - fin.x) <= fin.halfWidth + .4 &&
    Math.abs(at.z - fin.z) <= fin.halfDepth + .4);
}

function blocked(at: Position, scene?: GorgeCollision) {
  return !gorgeInside(at) || gorgeFins(at) || !!scene?.blocked(at, .39, 2.65);
}

function gorgeWalk(pilot: GorgePilot, input: RoamInput, scene?: GorgeCollision): GorgePilot {
  const length = Math.hypot(input.x, input.z);
  if (!length) return { ...pilot, speed: 0, gait: 'idle' };
  const stride = (input.run ? 6.85 : 4.35) * step;
  const dx = input.x * stride / length, dz = input.z * stride / length;
  let at = pilot;
  for (const [sx, sz] of [[dx, 0], [0, dz]]) {
    if (!sx && !sz) continue;
    const x = at.x + sx, z = at.z + sz, y = gorgeGround(x, z);
    if (Math.abs(y - at.y) > .15 || blocked({ x, z, y }, scene)) continue;
    at = { ...at, x, z, y };
  }
  const speed = Math.hypot(at.x - pilot.x, at.z - pilot.z) / step, surface = gorgeSurfaceAt(at);
  return { ...at, surface, yaw: Math.atan2(input.x, input.z), speed,
    gait: speed > 5.2 ? 'run' : speed > .1 ? 'walk' : 'idle' };
}

function recover(pilot: GorgePilot, surface: GorgeSurface, tick: number): GorgePilot {
  const caught = gorgeSpawn(surface);
  return { ...caught, yaw: surface === 'recovery' ? gorgeFacing(caught, gorgeLayout.towRamp) : pilot.yaw,
    mode: 'recover', recoveryUntil: tick + 42, drop: true, hitTick: tick };
}

export function gorgeTowReady(state: GorgeState, pilot: GorgePilot) {
  return state.phase === 'return' && pilot.mode === 'ground' && pilot.surface === 'recovery' && gorgeNear(pilot, gorgeLayout.towRamp, 2.05);
}

export function gorgeNotchTarget(state: GorgeState) {
  return state.returnLine === 'catch' ? gorgeLayout.catchApproach : gorgeLayout.dispatch;
}

function land(state: GorgeState, id: string, pilot: GorgePilot, at: Position, contact: GorgeSurface): GorgePilot {
  const weight = state.rider.owner === id, braced = state.options.lot === 'repair' && weight;
  const net = state.net === 'open' && (contact === 'depot' || contact === 'windward');
  const padded = contact === 'recovery' && gorgeNear(at, gorgeLayout.catchApproach, 5.2);
  const speedLimit = (weight ? 6.65 : 8.1) + (braced ? 2.25 : 0) + (net ? 3.1 : 0) + (padded ? .8 : 0);
  if (pilot.speed > speedLimit || pilot.vY < (padded ? -9.4 : -7.4)) return recover(pilot, contact, state.tick);
  return { ...pilot, ...at, mode: 'ground', surface: contact, last: contact, vY: 0, speed: 0,
    pitch: 0, flare: 0, ride: 'foot', gait: 'idle' };
}

function fly(state: GorgeState, id: string, pilot: GorgePilot, input: RoamInput, scene?: GorgeCollision): GorgePilot {
  const loaded = state.rider.owner === id;
  const light = state.options.lot === 'paired' && state.record.owner === id;
  const wind = gorgeWind(state, pilot);
  const flare = input.ascend ? pilot.flare + 1 : 0;
  const trim = input.ascend ? flare < 90 ? 'flare' : 'mush' : input.descend ? 'tuck' : 'glide';
  const goalSpeed = trim === 'tuck' ? loaded ? 12 : 16.4 : trim === 'glide' ? 11.8 : trim === 'flare' ? 4.85 : 3.6;
  const speed = approach(pilot.speed, goalSpeed, (trim === 'glide' ? 8.1 : 12.5) * step);
  const yaw = glideYaw(pilot.yaw, input, (trim === 'tuck' ? 2.1 : 4.2) * (loaded ? .84 : 1));
  const pitchTarget = trim === 'tuck' ? .39 : trim === 'flare' ? -.26 : trim === 'mush' ? -.08 : .06;
  const pitch = approach(pilot.pitch, pitchTarget, 2.8 * step);
  const clearingNotch = trim === 'tuck' && loaded && pilot.last === 'notch' && gorgeSurfaceAt(pilot) === 'notch';
  const diveSink = clearingNotch ? .8 : loaded ? 12.4 : 10.4;
  const sink = trim === 'tuck' ? diveSink : trim === 'flare' ? 3.65 : trim === 'mush' ? 5.75 : 1.65;
  const lift = wind.lift * (trim === 'glide' ? 1 : trim === 'tuck' ? .18 : .09);
  const leeSink = trim === 'tuck' ? wind.headwind * 1.45 : 0;
  const targetY = lift - sink - leeSink - (loaded ? light ? .32 : .8 : 0);
  const pitchResponse = loaded && trim === 'flare' ? 24 : loaded && trim === 'tuck' && !clearingNotch ? 18.8 : 14.8;
  const vY = approach(pilot.vY, targetY, pitchResponse * step);
  const x = pilot.x + (Math.sin(yaw) * speed + wind.drift) * step;
  const z = pilot.z + (Math.cos(yaw) * speed - wind.headwind) * step;
  const y = Math.min(gorgeLayout.bounds.maxY, pilot.y + vY * step), floor = gorgeGround(x, z);
  const candidate = { ...pilot, x, z, y, speed, yaw, vY, pitch, flare };
  const contact = gorgeSurfaceAt(candidate);
  if (y <= floor && pilot.y >= floor - .19 && contact && vY <= 0 && !blocked({ x, y: floor, z }, scene)) {
    return land(state, id, candidate, { x, y: floor, z }, contact);
  }
  if (y < floor || blocked(candidate, scene)) {
    const trainingCatch = state.phase === 'survey' && pilot.last === 'yard' && pilot.z < gorgeLayout.shelves.practice.z + 7;
    const fallback = state.phase === 'return' && pilot.y < 24 ? 'recovery' : trainingCatch ? 'practice' : pilot.last;
    return recover(candidate, fallback, state.tick);
  }
  return candidate;
}

export function gorgeStepPilot(state: GorgeState, id: string, pilot: GorgePilot, input: RoamInput, scene?: GorgeCollision): GorgePilot {
  if (pilot.mode === 'recover' && state.tick < pilot.recoveryUntil) return { ...pilot, drop: false };
  if (pilot.mode === 'flight') return fly(state, id, pilot, input, scene);
  if (input.launch) {
    const tow = gorgeTowReady(state, pilot);
    const notch = state.phase === 'return' && pilot.surface === 'notch';
    const y = pilot.y + (tow ? 2.65 : .68);
    if (!blocked({ ...pilot, y }, scene)) {
      const yaw = tow ? gorgeFacing(pilot, gorgeLayout.dispatch) : input.x || input.z ? Math.atan2(input.x, input.z)
        : notch ? gorgeFacing(pilot, gorgeNotchTarget(state)) : pilot.yaw;
      return { ...pilot, y, yaw, speed: tow ? 9.65 : 8.25,
        mode: 'flight', surface: null, ride: 'flight', gait: 'idle', vY: tow ? 4.15 : 4.85, pitch: -.17, flare: 0, drop: false };
    }
  }
  return gorgeWalk({ ...pilot, mode: 'ground', drop: false }, input, scene);
}
