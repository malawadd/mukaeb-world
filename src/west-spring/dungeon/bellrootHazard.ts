import type { Point } from '../../free-roam/sim/types';
import { bellrootClamp, bellrootDistance, bellrootLayout, bellrootNear, bellrootPoses, bellrootWaterActive,
  type BellrootActor, type BellrootState, type BellrootThreat } from './bellrootLayout';

export const bellrootStompTicks = 30;

function aimAt(state: BellrootState, actors: readonly BellrootActor[]) {
  const fallback = bellrootPoses[state.pose][state.route ?? 'upper'].brake;
  let closest: Point = fallback;
  let distance = 12.8;
  for (const actor of actors) {
    const test = bellrootDistance(actor, bellrootLayout.center);
    if (Math.abs(actor.y) >= 1.4 || test >= distance) continue;
    closest = actor;
    distance = test;
  }
  return closest;
}

export function bellrootShelter(state: BellrootState) {
  if (!state.route) return null;
  const at = bellrootPoses[state.pose][state.route].footing;
  if (bellrootWaterActive(state)) return { at, radius: state.options.water === 'nursery' ? 3.4 : 2.8 };
  if (state.pose === 1 && state.route === 'upper' && state.options.span === 'high') return { at, radius: 2.3 };
  return null;
}

export function aimBellrootStomp(state: BellrootState, actors: readonly BellrootActor[]): BellrootThreat {
  const at = aimAt(state, actors), center = bellrootLayout.center, pose = bellrootPoses[state.pose];
  const distance = Math.max(.4, bellrootDistance(center, at));
  const width = pose.width + (state.pose === 2 && !state.options.dry ? .32 : 0);
  const shelter = bellrootShelter(state), side = state.route === 'lower' ? -1 : 1;
  if (state.pose === 1) {
    const z = bellrootClamp(at.z, -10, 9), middle = bellrootClamp(z - at.x * .27 * side, -9, 9);
    return { from: { x: -14 * side, z: middle - 3.8 }, to: { x: 14 * side, z: middle + 3.8 }, width, route: state.route, shelter };
  }
  if (state.pose === 2) {
    const x = bellrootClamp(at.x, -10, 10), middle = bellrootClamp(x - at.z * .26 * side, -9, 9);
    return { from: { x: middle - 3.6, z: -14 * side }, to: { x: middle + 3.6, z: 14 * side }, width, route: state.route, shelter };
  }
  const target = distance < .41 ? pose[state.route ?? 'upper'].brake : at;
  const scale = 14.5 / bellrootDistance(center, target);
  return { from: center, to: { x: center.x + (target.x - center.x) * scale, z: center.z + (target.z - center.z) * scale },
    width, route: state.route, shelter };
}

function onImpactLane(state: BellrootState, actor: BellrootActor, lane: BellrootThreat) {
  if (Math.abs(actor.y) >= 1.4 || (lane.shelter && bellrootNear(actor, lane.shelter.at, lane.shelter.radius))) return false;
  const dx = lane.to.x - lane.from.x, dz = lane.to.z - lane.from.z, length = Math.hypot(dx, dz);
  const sx = actor.x - lane.from.x, sz = actor.z - lane.from.z;
  const along = (dx * sx + dz * sz) / length;
  if (along < -.38 || along > length + .38 || Math.abs(dx * sz - dz * sx) / length > lane.width) return false;
  const age = state.tick - state.phaseStarted;
  if (state.pose === 1) return age <= 5;
  const forward = length * age / bellrootStompTicks;
  return Math.abs(along - forward) <= (state.pose === 0 ? 1.38 : 2.2);
}

export function stepBellrootStomp(state: BellrootState, actors: readonly BellrootActor[]) {
  const lane = state.threat;
  if (!lane) return state;
  const victims = actors.filter(actor => !state.struck.includes(actor.id) && onImpactLane(state, actor, lane));
  if (!victims.length) return state;
  const hits = [...new Set(victims.map(actor => actor.id))];
  const braceShock = state.route && victims.some(actor => bellrootNear(actor, bellrootPoses[state.pose][state.route!].footing, 2.15));
  return { ...state, hits, struck: [...state.struck, ...hits],
    tie: braceShock ? { ...state.tie, fray: bellrootClamp(state.tie.fray + 29, 0, 100) } : state.tie,
    notice: braceShock ? 'The stomp shook the tied footing. Recheck the fray gauge.' : 'The marked lane thundered through. Step aside when it locks.' };
}
