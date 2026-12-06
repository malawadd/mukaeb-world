import type { GroundPoint } from '../playground/world';
import { marketObstacles, marketWalkZones } from './marketLayout';

export const marketPlayerRadius = .34;

export function withinMarketArea(point: GroundPoint, area: GroundPoint & { w: number; d: number }) {
  return Math.abs(point.x - area.x) <= area.w / 2 && Math.abs(point.z - area.z) <= area.d / 2;
}

export function marketCanWalk(x: number, z: number, radius = marketPlayerRadius) {
  if (!marketWalkZones.some((area) => withinMarketArea({ x, z }, area))) return false;
  return !marketObstacles.some((solid) => {
    const dx = Math.max(0, Math.abs(solid.x - x) - solid.w / 2);
    const dz = Math.max(0, Math.abs(solid.z - z) - solid.d / 2);
    return dx * dx + dz * dz < radius * radius;
  });
}

export function marketSegmentWalkable(from: GroundPoint, to: GroundPoint, radius = marketPlayerRadius) {
  const steps = Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.z - from.z) / .16));
  for (let step = 0; step <= steps; step++) {
    const fraction = step / steps;
    if (!marketCanWalk(from.x + (to.x - from.x) * fraction, from.z + (to.z - from.z) * fraction, radius)) return false;
  }
  return true;
}
