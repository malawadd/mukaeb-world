import type { Point } from '../../free-roam/sim/types';
import { loomChargeLimit, loomLayout, loomLiftHold, loomLiftNotch, type LoomBeam, type LoomStop } from './loomLayout';
import type { LoomMirror, LoomState } from './loomState';

type Ray = { from: Point; travel: Point };
type Target = { point: Point; receiver?: LoomStop; mirror?: LoomMirror; prism?: boolean };
const east = { x: 1, z: 0 }, north = { x: 0, z: -1 };
const receivers = Object.entries(loomLayout.receivers).map(([receiver, point]) => ({ receiver: receiver as LoomStop, point }));

function endOfRay(ray: Ray) {
  const { x, z } = ray.travel;
  return { x: x === 0 ? ray.from.x : x * loomLayout.bounds.x,
    z: z === 0 ? ray.from.z : z * loomLayout.bounds.z };
}

function along({ from, travel }: Ray, point: Point) {
  const x = point.x - from.x, z = point.z - from.z;
  const length = x * travel.x + z * travel.z;
  return length > .01 && Math.abs(x * travel.z - z * travel.x) < .03 ? length : Infinity;
}

function opticalTargets(state: LoomState): Target[] {
  const mounts = state.mirrors.filter(mirror => !mirror.owner).map(mirror => ({ point: mirror, mirror }));
  if (!state.prism) return [...mounts, ...receivers];
  return [{ point: loomLayout.prism, prism: true }, ...mounts, ...receivers];
}

function reflect(travel: Point, angle: number) {
  const nx = Math.sin(angle), nz = Math.cos(angle), dot = travel.x * nx + travel.z * nz;
  return { x: Math.round(travel.x - 2 * dot * nx), z: Math.round(travel.z - 2 * dot * nz) };
}

export function loomTrace(state: LoomState) {
  const beams: LoomBeam[] = [], lit: LoomStop[] = [];
  if (state.shutter === 'closed') return { beams, lit };
  const mode = state.shutter, targets = opticalTargets(state), visited = new Set<string>();
  const queue: Ray[] = [{ from: loomLayout.emitter, travel: east }];
  while (queue.length && beams.length < 18) {
    const ray = queue.shift()!;
    let contact: Target = { point: endOfRay(ray) }, nearest = along(ray, contact.point);
    for (const target of targets) {
      const distance = along(ray, target.point);
      if (distance < nearest) {
        nearest = distance;
        contact = target;
      }
    }
    const { point, receiver, prism, mirror } = contact;
    const to = { x: point.x, z: point.z }, from = { x: ray.from.x, z: ray.from.z };
    const key = `${from.x},${from.z}:${ray.travel.x},${ray.travel.z}`;
    if (visited.has(key)) continue;
    visited.add(key);
    beams.push({ from, to, mode });
    if (receiver && !lit.includes(receiver)) lit.push(receiver);
    if (prism) queue.push({ from: to, travel: ray.travel }, { from: to, travel: north });
    if (mirror && !mirror.fouled) queue.push({ from: to, travel: reflect(ray.travel, mirror.angle) });
  }
  return { beams, lit };
}

function chargeOf(state: LoomState, target: LoomStop, enabled: boolean, rate: number) {
  if (!enabled) return state.charge[target];
  const delta = state.lit.includes(target) ? rate * (state.shutter === 'wide' ? .61 : 1) : -.24;
  return Math.max(0, Math.min(loomChargeLimit, state.charge[target] + delta));
}

function liftCharge(state: LoomState) {
  if (state.phase === 'lift') return chargeOf(state, 'lift', true, .4);
  if (state.phase !== 'batch' || state.latch) return state.charge.lift;
  if (state.lit.includes('lift')) return chargeOf(state, 'lift', true, .64);
  return state.tick < state.holdUntil ? state.charge.lift : Math.max(42, state.charge.lift - .44);
}

export function loomRunPress(state: LoomState): LoomState {
  const { phase, marks } = state, liftEnergy = liftCharge(state);
  const blankSeated = state.armed && phase === 'batch' && liftEnergy >= loomChargeLimit * loomLiftNotch;
  const charge = {
    amber: chargeOf(state, 'amber', !marks.amber && (blankSeated || phase === 'proof' && state.armed), phase === 'proof' ? 1.3 : .55),
    blue: chargeOf(state, 'blue', blankSeated && !marks.blue, .55),
    lift: liftEnergy,
    diffuser: chargeOf(state, 'diffuser', true, 1),
  };
  if (phase === 'proof' && charge.amber >= loomChargeLimit) {
    return { ...state, phase: 'lift', armed: false, charge: { ...charge, amber: 0 },
      notice: 'The test tile shows a clean amber mark. Turn a mirror north at the lift socket to raise the freight tray.' };
  }
  if (phase === 'lift' && charge.lift >= loomChargeLimit) {
    return { ...state, phase: 'batch', armed: true, lift: 1, holdUntil: state.tick + loomLiftHold, charge,
      notice: 'The tray is raised. Lock it at the freight lift or switch beams while the pressure holds.' };
  }
  const lift = charge.lift / loomChargeLimit;
  const holdUntil = !state.latch && phase === 'batch' && state.lit.includes('lift') && charge.lift >= loomChargeLimit
    ? state.tick + loomLiftHold : state.holdUntil;
  if (!blankSeated) {
    const notice = phase === 'batch' && state.lift >= loomLiftNotch && lift < loomLiftNotch
      ? 'The tray has dropped below the press. Restore lift power, then catch its latch. Formed marks stay fixed.' : state.notice;
    return { ...state, charge, lift, holdUntil, notice };
  }
  const amber = marks.amber || charge.amber >= loomChargeLimit, blue = marks.blue || charge.blue >= loomChargeLimit;
  const which = amber && blue ? 'Both marks are fixed. Release the blank at the inspection bench.'
    : amber ? 'Amber is fixed. Turn a mirror north at the blue socket for the other mark.'
    : 'Blue is fixed. Clear the straight rail for amber, or release the blank as repair stock.';
  const notice = marks.amber === amber && marks.blue === blue ? state.notice : which;
  return { ...state, charge, lift, holdUntil, marks: { amber, blue }, notice };
}
