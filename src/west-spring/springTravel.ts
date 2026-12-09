import type { Player, Position, RoamInput } from '../free-roam/sim/types';
import { outsideSpring, springBlocked } from './scenery';
import { isLake, springHeightAt, springLimits, terrainContact } from './terrain';

export const SPRING_STEP = 1 / 60;
const footRadius = .37;
const body = 2.66;

export function canLandAt(point: Position) {
  if (outsideSpring(point.x, point.z, footRadius) || isLake(point.x, point.z, .45) || springBlocked(point, footRadius, body)) return false;
  return [[-.36, 0], [.36, 0], [0, -.36], [0, .36]].every(([dx, dz]) =>
    Math.abs(point.y - springHeightAt(point.x + dx, point.z + dz)) < .38);
}

export function walk(player: Player, x: number, z: number, input: RoamInput): Player {
  const length = Math.hypot(x, z);
  if (!length) return { ...player, speed: 0, gait: 'idle' };
  const step = (input.run ? 7.1 : 4.26) * SPRING_STEP;
  const dx = x * step / length, dz = z * step / length;
  let at: Position = player;
  for (const direction of [{ x: dx, z: 0 }, { x: 0, z: dz }]) {
    if (!direction.x && !direction.z) continue;
    const nx = at.x + direction.x, nz = at.z + direction.z;
    const y = springHeightAt(nx, nz);
    const next = { x: nx, y, z: nz };
    if (Math.abs(y - at.y) > Math.hypot(direction.x, direction.z) * .94 + .012) continue;
    if (outsideSpring(nx, nz, footRadius) || isLake(nx, nz, .28) || springBlocked(next, footRadius, body)) continue;
    at = next;
  }
  const speed = Math.hypot(at.x - player.x, at.z - player.z) / SPRING_STEP;
  return { ...player, ...at, speed, yaw: Math.atan2(x, z), gait: speed > 5.2 ? 'run' : speed > .17 ? 'walk' : 'idle' };
}

export function clearFlight(point: Position) {
  return !outsideSpring(point.x, point.z, .63) && !springBlocked(point, .64, body) && !terrainContact(point, .15);
}

export function fly(player: Player, x: number, z: number, input: RoamInput): Player {
  const length = Math.hypot(x, z);
  const distance = 13.8 * SPRING_STEP;
  let at: Position = player;
  if (length) {
    const across = { ...at, x: at.x + x * distance / length };
    if (clearFlight(across)) at = across;
    const forward = { ...at, z: at.z + z * distance / length };
    if (clearFlight(forward)) at = forward;
  }
  const rise = (Number(input.ascend) - Number(input.descend)) * 10 * SPRING_STEP;
  const surface = springHeightAt(at.x, at.z);
  const yaw = length ? Math.atan2(x, z) : player.yaw;
  const speed = Math.hypot(at.x - player.x, at.z - player.z) / SPRING_STEP;
  if (rise < 0 && at.y + rise < surface + .16 && canLandAt({ ...at, y: surface })) {
    return { ...player, ...at, y: surface, yaw, ride: 'foot', speed: 0, gait: 'idle' };
  }
  const lowest = isLake(at.x, at.z, .65) ? Math.max(.35, surface + .16) : surface + .16;
  const riseTo = { ...at, y: Math.min(springLimits.ceiling, Math.max(lowest, at.y + rise)) };
  return { ...player, ...(clearFlight(riseTo) ? riseTo : at), yaw, speed, gait: 'idle' };
}
