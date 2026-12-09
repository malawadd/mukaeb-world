import type { Point, Position } from '../../free-roam/sim/types';

export type ThreadglassPhase = 'survey' | 'archive' | 'return' | 'clear';
export type ThreadglassSupply = 'felt' | 'resin';
export type ThreadglassMode = 'line' | 'knot';
export type ThreadglassPlate = 'west' | 'east' | 'crown';
export type ThreadglassBeat = 0 | 1 | 2 | 3;
export type ThreadglassReader = 'west' | 'east';
export type ThreadglassActor = Position & { id: string; run: boolean; interact: boolean; attack: boolean; cast?: boolean; yaw?: number };
export type ThreadglassGuide = { objective: string; detail: string; prompt: string | null; attack?: string; tool?: string; notice: string; warning: boolean };

export const threadglassReaders = ['west', 'east'] as const;
export const threadglassPlates = ['west', 'east', 'crown'] as const;
export const threadglassModes = ['line', 'knot'] as const;
export const threadglassRoutes: readonly (readonly ThreadglassPlate[])[] = [
  ['west'], ['west', 'east'], ['east', 'west', 'crown'], [],
];

export const threadglassLayout = {
  spawn: { x: 0, z: 15 }, worktable: { x: 0, z: 13 },
  readers: { west: { x: -5, z: 11 }, east: { x: 5, z: 11 } },
  modes: { line: { x: -3.1, z: 8.4 }, knot: { x: 3.1, z: 8.4 } },
  traceStart: { x: 0, z: 7 }, wardenHome: { x: 0, z: 9.5 },
  gates: { west: { x: -6, z: 4.6 }, east: { x: 6, z: 4.6 } },
  plates: { west: { x: -6, z: 0 }, east: { x: 6, z: -5 }, crown: { x: 0, z: -13 } },
  latches: { west: { x: -8.5, z: -.4 }, east: { x: 8.5, z: -5.4 }, crown: { x: 2.8, z: -13 } },
  knotEyes: { west: { x: -6.43, z: -.08 }, east: { x: 6.43, z: -5.08 }, crown: { x: .43, z: -13 } },
  knotEyeRadius: .64,
  folio: { x: 0, z: -17 }, resinDesk: { x: 0, z: 10.45 },
  wall: { z: 4.6, halfDepth: .36, opening: 2 }, bounds: { x: 13, far: -21, near: 16 }, wardenRadius: .59,
} as const;

export function threadglassBlocked(phase: ThreadglassPhase, point: Point, radius = 0) {
  const { bounds, wall, gates } = threadglassLayout;
  if (Math.abs(point.x) + radius > bounds.x || point.z - radius < bounds.far || point.z + radius > bounds.near) return true;
  if (Math.abs(point.z - wall.z) >= wall.halfDepth + radius) return false;
  return phase === 'survey' || !threadglassReaders.some(side => Math.abs(point.x - gates[side].x) + radius <= wall.opening);
}

export const threadglassDistance = (one: Point, two: Point) => Math.hypot(one.x - two.x, one.z - two.z);
export const threadglassNear = (actor: Position, point: Point, reach = 1.9) => Math.abs(actor.y) < 1.3 && threadglassDistance(actor, point) <= reach;
export const threadglassOnKnotEye = (point: Point, plate: ThreadglassPlate) => threadglassDistance(point, threadglassLayout.knotEyes[plate]) <= threadglassLayout.knotEyeRadius;
export const threadglassPlateName = (plate: ThreadglassPlate) => plate === 'crown' ? 'Crown' : plate === 'west' ? 'West' : 'East';
