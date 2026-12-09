import type { Point } from '../../free-roam/sim/types';
import { intakePaths, intakeReservoir } from '../intakeLayout';
import type { QuestSite, QuestWaypoint } from './questTypes';

function onLane(player: Point, points: readonly Point[], via: string): QuestWaypoint {
  let nearest: QuestWaypoint = points[0], gap = Infinity;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], dx = b.x - a.x, dz = b.z - a.z;
    const length = Math.hypot(dx, dz);
    const t = Math.max(0, Math.min(1, ((player.x - a.x) * dx + (player.z - a.z) * dz) / length ** 2));
    const center = { x: a.x + t * dx, z: a.z + t * dz };
    const distance = Math.hypot(player.x - center.x, player.z - center.z);
    if (distance > gap + .01) continue;
    gap = distance;
    nearest = distance > 1.35 ? center : t > 1 - .52 / length && points[i + 1] ? points[i + 1] : b;
  }
  return { ...nearest, via };
}

const aroundIntake = [...intakePaths.upperWalk].reverse();
export const terraceGateLane = 69.25;

export function intakeCharterPath(player: Point, destination: QuestSite): QuestWaypoint | undefined {
  if (player.x < -72 || player.x > -45.5 || player.z > -14.35 || player.z < -34) return;
  if (destination.id !== 'intake-refuge' && destination.id !== 'intake-gauge') return;
  const goingWest = destination.id === 'intake-refuge';
  const rim = goingWest ? intakeReservoir.x - intakeReservoir.w / 2 - 1 : intakeReservoir.x + intakeReservoir.w / 2 + 1;
  if (goingWest ? player.x <= rim : player.x >= rim) return;
  return onLane(player, goingWest ? intakePaths.upperWalk : aroundIntake, 'North checkwalk around the reservoir');
}

export function manifestPath(player: Point, destination: QuestSite): QuestWaypoint | undefined {
  const { x, z } = player;
  if (destination.id === 'manifest-zahra' && z > 63.3 && z < 73.1) {
    const inGateLane = Math.abs(z - terraceGateLane) <= .52;
    if (x >= 4.42 && !inGateLane) return { x, z: terraceGateLane, via: 'Open lane beside the terrace posts' };
    if (inGateLane && x > -4.3) return { x: -4.65, z: terraceGateLane, via: 'Across the open terrace lane' };
  }
  if (destination.id === 'manifest-freight') {
    if (x < 2.7 && z < 49.5) return { x: 3.05, z: 43, via: 'Terrace crossroad' };
    if (x < 4.05 && z < 55.5) return { x: 3.35, z: 56.1, via: 'South of the loading shelter' };
    if (x < 12.95 && z >= 54.5 && z < 61.3) return { x: 13.9, z: 56.1, via: 'Public loading aisle' };
    if (x >= 4.05 && x < 9.65 && z < 54.5) return { x: 3.35, z, via: 'Around the loading shelter' };
    if (z > 51.3 && x < 21.5) return { x: 13.9, z: 50.75, via: 'East side of the loading shelter' };
  }
  if (destination.id === 'manifest-kamal' && z < 62) {
    if (x < 13.1) return { x: 13.9, z: Math.max(46, z), via: 'Public loading aisle' };
    if (x > 14.65 && z < 55) return { x: 14.1, z, via: 'West around the freight planters' };
    if (z < 60.25) return { x: 14.1, z: 60.85, via: 'Loading aisle to the water reserve' };
    return { x: 20.1, z: 65.1, via: 'Terrace water reserve' };
  }
  return undefined;
}
