import { defineSpineTerrain } from './spineTerrain';
import type { Point, Position, Zone } from './types';

export const BASIN_HALF = 192;
export const CHUNK_SIZE = 16;
export const GROUND_TILE_SIZE = 2;
export const CISTERN_HALF_WIDTH = 13;
export const CISTERN_HALF_DEPTH = 23;
export const FLIGHT_CEILING = 72;

const peaks = [
  { x: 92, z: -110, rx: 70, rz: 66, h: 42 },
  { x: 141, z: -133, rx: 53, rz: 55, h: 36 },
  { x: -145, z: -103, rx: 42, rz: 79, h: 34 },
  { x: -128, z: 116, rx: 64, rz: 68, h: 29 },
  { x: 152, z: 145, rx: 40, rz: 48, h: 28 },
] as const;

export const OUTER_ROAD: readonly Point[] = [
  { x: -1, z: 29 }, { x: 111, z: 29 }, { x: 146, z: 56 }, { x: 148, z: 109 },
  { x: 113, z: 130 }, { x: 29, z: 156 }, { x: -63, z: 155 }, { x: -108, z: 119 },
  { x: -111, z: 64 }, { x: -82, z: 16 }, { x: -40, z: 25 }, { x: -1, z: 29 },
];

export const RIDGE_TRAIL: readonly Position[] = [
  { x: 47, y: 0, z: -44 },
  { x: 52, y: 1.5, z: -59 },
  { x: 57, y: 4, z: -66 },
  { x: 70, y: 7.5, z: -74 },
  { x: 84, y: 12, z: -88 },
  { x: 68, y: 17, z: -100 },
  { x: 72, y: 21, z: -119 },
  { x: 94, y: 27, z: -111 },
  { x: 108, y: 32, z: -128 },
  { x: 120, y: 36, z: -124 },
];

export const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

function smooth(min: number, max: number, x: number) {
  const t = clamp((x - min) / (max - min), 0, 1);
  return t * t * (3 - 2 * t);
}

export function nearestSegment(x: number, z: number, a: Point, b: Point) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const ratio = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
  return { ratio, distance: Math.hypot(x - a.x - ratio * dx, z - a.z - ratio * dz) };
}

function originalGround(x: number, z: number) {
  let height = 0;
  for (const peak of peaks) {
    const dx = (x - peak.x) / peak.rx;
    const dz = (z - peak.z) / peak.rz;
    const falloff = Math.max(0, 1 - dx * dx - dz * dz);
    height = Math.max(height, peak.h * falloff ** 1.32);
  }

  const stairHeight = 2.4;
  const band = Math.floor(height / stairHeight);
  const terraced = (band + smooth(.25, .79, height / stairHeight - band)) * stairHeight;
  if (z > 10 && terraced > 0) {
    let fromRoad = Infinity;
    for (let i = 1; i < OUTER_ROAD.length; i++) {
      fromRoad = Math.min(fromRoad, nearestSegment(x, z, OUTER_ROAD[i - 1], OUTER_ROAD[i]).distance);
    }
    return terraced * smooth(4.8, 22, fromRoad);
  }
  if (x < 16 || x > 146 || z > -26 || z < -151) return terraced;

  let distance = Infinity;
  let trail = 0;
  for (let i = 1; i < RIDGE_TRAIL.length; i++) {
    const a = RIDGE_TRAIL[i - 1];
    const b = RIDGE_TRAIL[i];
    const candidate = nearestSegment(x, z, a, b);
    if (candidate.distance >= distance) continue;
    distance = candidate.distance;
    trail = a.y + candidate.ratio * (b.y - a.y);
  }
  return trail + (terraced - trail) * smooth(2, 13, distance);
}

const spineGround = defineSpineTerrain(OUTER_ROAD, RIDGE_TRAIL);
const latticeWidth = BASIN_HALF * 2 / GROUND_TILE_SIZE + 1;
let vertexHeights: Float32Array | undefined;

function vertices() {
  const lattice = new Float32Array(latticeWidth * latticeWidth);
  for (let z = 0; z < latticeWidth; z++) {
    for (let x = 0; x < latticeWidth; x++) {
      const px = x * GROUND_TILE_SIZE - BASIN_HALF, pz = z * GROUND_TILE_SIZE - BASIN_HALF;
      lattice[z * latticeWidth + x] = spineGround(px, pz, originalGround(px, pz));
    }
  }
  return lattice;
}

export function groundHeight(x: number, z: number) {
  if (Math.abs(x) > BASIN_HALF || Math.abs(z) > BASIN_HALF) return originalGround(x, z);
  const lattice = vertexHeights ??= vertices();
  const u = (x + BASIN_HALF) / GROUND_TILE_SIZE, v = (z + BASIN_HALF) / GROUND_TILE_SIZE;
  const column = Math.min(latticeWidth - 2, Math.floor(u)), row = Math.min(latticeWidth - 2, Math.floor(v));
  const xFraction = u - column, zFraction = v - row;
  const first = row * latticeWidth + column;
  const a = lattice[first], c = lattice[first + latticeWidth + 1];
  if (xFraction >= zFraction) return a + (lattice[first + 1] - a) * xFraction + (c - lattice[first + 1]) * zFraction;
  return a + (lattice[first + latticeWidth] - a) * zFraction + (c - lattice[first + latticeWidth]) * xFraction;
}

export function heightAt(zone: Zone, x: number, z: number) {
  return zone === 'basin' ? groundHeight(x, z) : 0;
}
