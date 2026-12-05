import { SPINE_SURFACES, surfaceTop } from './spineSurfaceLayout';
import type { Point, Position } from './types';

type Mesa = { x: number; z: number; rx: number; rz: number; top: number };

const mesas: readonly Mesa[] = [
  { x: -62, z: -10, rx: 34, rz: 28, top: 8.5 },
  { x: -143, z: 4, rx: 39, rz: 55, top: 18 },
  { x: -54, z: -98, rx: 53, rz: 56, top: 22 },
  { x: 12, z: -128, rx: 39, rz: 49, top: 28 },
  { x: 103, z: -39, rx: 47, rz: 34, top: 13 },
  { x: 148, z: -47, rx: 36, rz: 47, top: 28 },
  { x: 113, z: -145, rx: 38, rz: 32, top: 42 },
  { x: 99, z: -146, rx: 11, rz: 12, top: 44.5 },
  { x: 140, z: -148, rx: 20, rz: 19, top: 51.5 },
  { x: -144, z: -102, rx: 29, rz: 33, top: 39 },
  { x: -145, z: 110, rx: 39, rz: 47, top: 36 },
  { x: -51, z: 70, rx: 32, rz: 27, top: 9.5 },
  { x: 1, z: 85, rx: 37, rz: 38, top: 12 },
  { x: 121, z: 90, rx: 29, rz: 38, top: 11 },
  { x: 177, z: 55, rx: 21, rz: 39, top: 14 },
];

const approaches = [
  { x: -40, z: 19, y: 0 }, { x: 11.5, z: -57, y: 0 }, { x: 55.5, z: -37, y: 0 },
  { x: 112, z: -110, y: 38 }, { x: -128, z: -78, y: 22.4 }, { x: 75.5, z: 1, y: 0 },
  { x: 91, z: 127, y: 0 }, { x: -128, z: 104.5, y: 26.3 },
  { x: 72, z: -100, y: 16.3 }, { x: 139, z: 86, y: 3 }, { x: 130, z: 110, y: 3 },
  { x: -116.9, z: -53, y: 2.8 }, { x: -133.5, z: -80, y: 25.8 },
  { x: -124, z: -89, y: 22.4 }, { x: -124, z: 98, y: 26.3 },
] as const;

const freightStops = [
  [-10, 12], [-11, 29], [30, 29], [34, 14], [34, -30], [52, -28], [65, -17], [63, 29], [-11, 29], [-10, 12],
] as const;
const canyonCut = [[-3, 1], [5, -11], [16, -17], [20, -26], [28, -39], [35, -46], [43, -50]] as const;
const northwatchTrail = [[-18, 2], [-37, -35], [-63, -32], [-83, -40], [-106, -28], [-117, -53], [-133, -81]] as const;
const drywashSlalom = [[-40, 89], [-40, 94], [-47, 102], [-43, 112], [-54, 121], [-59, 132]] as const;
const westTrackAccess = [[-84, 15], [-92, -10], [-106, -28], [-114, -45.5], [-116.4, -52.7]] as const;

function graded(id: string, marks: readonly (readonly [x: number, z: number, y: number])[]) {
  return { id, width: 3.4, points: marks.map(([x, z, y]): Position => ({ x, z, y })) };
}

export const SPINE_GRADED_PATHS = [
  graded('ridge-weather-path', [[108, -128, 32], [104, -119, 30.8], [104, -109, 36.1], [112, -109, 38]]),
  graded('northwatch-lee-path', [[-116.5, -53, 2.8], [-112, -59, 5.8], [-114, -67, 10.8], [-119, -72, 15.4],
    [-122, -72, 17.4], [-125, -73, 20], [-128, -75, 22.4], [-128, -77, 22.4]]),
  graded('northwatch-relay-walk', [[-128, -77, 22.4], [-125.8, -77.4, 22.4], [-124, -80, 22.4],
    [-124, -87, 22.4], [-122.5, -92, 22.4]]),
  graded('west-spring-switchback', [[-111, 85, 0], [-123, 77, 4.5], [-139, 80, 12.6], [-146, 94, 19.4],
    [-140, 108, 24], [-137, 113, 26.3], [-128, 113, 26.3], [-128, 105.5, 26.3]]),
] as const;

function smooth(min: number, max: number, value: number) {
  const t = Math.max(0, Math.min(1, (value - min) / (max - min)));
  return t * t * (3 - 2 * t);
}

function carvePath(points: readonly Point[], inset: number, outer: number) {
  return points.slice(1).map(({ x, z }, index) => {
    const a = points[index], dx = x - a.x, dz = z - a.z;
    return {
      a, dx, dz, inv: 1 / (dx * dx + dz * dz), inset, outer,
      left: Math.min(x, a.x) - outer, right: Math.max(x, a.x) + outer,
      back: Math.min(z, a.z) - outer, front: Math.max(z, a.z) + outer,
    };
  });
}

function path(points: readonly (readonly [number, number])[], inset: number, outer: number) {
  return carvePath(points.map(([x, z]) => ({ x, z })), inset, outer);
}

function pathWeight(x: number, z: number, segments: ReturnType<typeof carvePath>) {
  let weight = 1;
  for (const { a, dx, dz, inv, inset, outer, left, right, back, front } of segments) {
    if (x < left || x > right || z < back || z > front) continue;
    const ratio = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) * inv));
    weight = Math.min(weight, smooth(inset, outer, Math.hypot(x - a.x - ratio * dx, z - a.z - ratio * dz)));
  }
  return weight;
}

const grades = SPINE_GRADED_PATHS.flatMap(({ points }) => carvePath(points, 3.3, 9).map((segment, index) => ({
  ...segment, from: points[index].y, rise: points[index + 1].y - points[index].y,
})));

function gradeHeight(x: number, z: number, elevation: number) {
  let distance = 9, next = elevation;
  for (const { a, dx, dz, inv, left, right, front, back, from, rise } of grades) {
    if (x < left || x > right || z < back || z > front) continue;
    const ratio = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) * inv));
    const effort = Math.hypot(x - a.x - ratio * dx, z - a.z - ratio * dz);
    if (effort >= distance) continue;
    distance = effort;
    next = from + ratio * rise;
  }
  return elevation + (next - elevation) * (1 - smooth(3.3, 9, distance));
}

export function defineSpineTerrain(outerRoad: readonly Point[], ridgeTrail: readonly Point[]) {
  const wagonProfile = carvePath(outerRoad, 5, 11);
  const ridgeProfile = carvePath(ridgeTrail, 3.05, 6.5);
  const canals = [
    ...carvePath(ridgeTrail, 4, 15), ...path(freightStops, 4, 12),
    ...path(canyonCut, 3.8, 12), ...path(northwatchTrail, 5, 12), ...path(westTrackAccess, 7, 15),
    ...path(drywashSlalom, 6.5, 13),
  ];
  return (x: number, z: number, base: number) => {
    let elevation = base;
    for (const mesa of mesas) {
      const u = (x - mesa.x) / mesa.rx, v = (z - mesa.z) / mesa.rz;
      const distanceSquared = u * u + v * v;
      if (distanceSquared >= 1) continue;
      const rise = mesa.top * (1 - smooth(.16, 1, distanceSquared));
      const step = 2.1, band = Math.floor(rise / step);
      const terraced = step * (band + smooth(.16, .89, rise / step - band));
      elevation = Math.max(elevation, terraced);
    }
    if (elevation > base) elevation = base + (elevation - base) * pathWeight(x, z, canals);
    const gradedHeight = gradeHeight(x, z, elevation);
    if (gradedHeight !== elevation) elevation += (gradedHeight - elevation) * pathWeight(x, z, ridgeProfile);
    for (const surface of SPINE_SURFACES) {
      const gapX = Math.max(0, Math.abs(x - surface.x) - surface.w / 2);
      const gapZ = Math.max(0, Math.abs(z - surface.z) - surface.d / 2);
      if (gapX >= 7 || gapZ >= 7) continue;
      const top = surfaceTop(surface, x, z);
      const cut = Math.min(elevation, Math.max(0, top - (surface.axis ? .09 : .66)));
      elevation += (cut - elevation) * (1 - smooth(2.5, 7, Math.hypot(gapX, gapZ)));
    }
    for (const toe of approaches) {
      const distance = Math.hypot(x - toe.x, z - toe.z);
      if (distance < 7) elevation += (toe.y - elevation) * (1 - smooth(3, 7, distance));
    }
    return elevation > 0 ? elevation * pathWeight(x, z, wagonProfile) : elevation;
  };
}
