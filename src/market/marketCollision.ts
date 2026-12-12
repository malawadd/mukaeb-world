import type { GroundPoint } from '../playground/world';
import { marketObstacles, marketWalkZones } from './marketLayout';

export const marketPlayerRadius = .34;

export function withinMarketArea(point: GroundPoint, area: GroundPoint & { w: number; d: number }) {
  return Math.abs(point.x - area.x) <= area.w / 2 && Math.abs(point.z - area.z) <= area.d / 2;
}

// A route samples many short segments. Index expanded footprints once, including routing clearance.
const bucketSize = 5, bucketMargin = 1;
const key = (x: number, z: number) => Math.floor(x / bucketSize) + 256 * Math.floor(z / bucketSize);
const obstacleBuckets = new Map<number, typeof marketObstacles[number][]>();
for (const solid of marketObstacles) {
  const minX = Math.floor((solid.x - solid.w / 2 - bucketMargin) / bucketSize);
  const maxX = Math.floor((solid.x + solid.w / 2 + bucketMargin) / bucketSize);
  const minZ = Math.floor((solid.z - solid.d / 2 - bucketMargin) / bucketSize);
  const maxZ = Math.floor((solid.z + solid.d / 2 + bucketMargin) / bucketSize);
  for (let row = minZ; row <= maxZ; row++) {
    for (let col = minX; col <= maxX; col++) {
      const id = col + 256 * row;
      const members = obstacleBuckets.get(id) ?? [];
      members.push(solid);
      obstacleBuckets.set(id, members);
    }
  }
}

export function marketCanWalk(x: number, z: number, radius = marketPlayerRadius) {
  if (!marketWalkZones.some((area) => withinMarketArea({ x, z }, area))) return false;
  const solids = radius <= bucketMargin ? obstacleBuckets.get(key(x, z)) : marketObstacles;
  return !solids?.some((solid) => {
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
