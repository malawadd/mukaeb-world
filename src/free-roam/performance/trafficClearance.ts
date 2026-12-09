import { marketGateSolids } from '../sim/marketGate';
import { solidsInArea } from '../sim/solidIndex';
import { spineSurfaceBlocked, surfaceHeight } from '../sim/spineSurfaces';
import { BASIN_HALF, groundHeight } from '../sim/terrain';
import type { Point, Position } from '../sim/types';

export function trafficFloor(point: Point, support?: string): Position | null {
  const { x, z } = point;
  const y = support ? surfaceHeight(support, x, z) : groundHeight(x, z);
  return y === undefined ? null : { x, y, z };
}

export function clearTrafficPoint(point: Position, radius: number, height: number) {
  const { x, y, z } = point;
  if (Math.abs(x) >= BASIN_HALF - radius || Math.abs(z) >= BASIN_HALF - radius) return false;
  const touches = (box: Position & { w: number; h: number; d: number }) => {
    if (y >= box.y + box.h || y + height <= box.y) return false;
    const gapX = Math.max(0, Math.abs(x - box.x) - box.w / 2);
    const gapZ = Math.max(0, Math.abs(z - box.z) - box.d / 2);
    return gapX * gapX + gapZ * gapZ < radius * radius;
  };
  return !solidsInArea('basin', x - radius, z - radius, x + radius, z + radius).some(touches)
    && !marketGateSolids.some(touches) && !spineSurfaceBlocked('basin', point, radius, height, .025);
}

export function clearTrafficRoute(points: readonly Point[], radius: number, height: number, slope: number, support?: string) {
  for (const [index, from] of points.entries()) {
    const to = points[(index + 1) % points.length];
    const distance = Math.hypot(to.x - from.x, to.z - from.z);
    const steps = Math.max(1, Math.ceil(distance / .5));
    let previous: Position | null = null;
    for (let i = 0; i <= steps; i++) {
      const ratio = i / steps;
      const spot = trafficFloor({ x: from.x + (to.x - from.x) * ratio, z: from.z + (to.z - from.z) * ratio }, support);
      if (!spot || !clearTrafficPoint(spot, radius, height)) return false;
      if (previous && Math.abs(previous.y - spot.y) > .06 + slope * distance / steps) return false;
      previous = spot;
    }
  }
  return true;
}
