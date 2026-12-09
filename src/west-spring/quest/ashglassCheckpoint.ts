import type { KilnState } from '../dungeon/kilnTrial';

type Count = 0 | 1 | 2;
export type AshglassCheckpoint = { west: Count; east: Count; north: Count; pockets: 0 | 1 | 2 | 3; dry?: boolean };

export function readAshglassCheckpoint(value: unknown): AshglassCheckpoint | undefined {
  if (!value || typeof value !== 'object') return;
  const { west, east, north, pockets, dry } = value as Record<string, unknown>;
  const layer = (count: unknown): count is Count => count === 0 || count === 1 || count === 2;
  if (!layer(west) || !layer(east) || !layer(north) || !(pockets === 0 || pockets === 1 || pockets === 2 || pockets === 3)) return;
  if (pockets > 0 && (west !== 2 || east !== 2 || north !== 2)) return;
  if (dry !== undefined && typeof dry !== 'boolean') return;
  return { west, east, north, pockets, dry };
}

export function advanceAshglassCheckpoint(current: AshglassCheckpoint | undefined, next: AshglassCheckpoint) {
  if (!current) return next;
  if (next.west < current.west || next.east < current.east || next.north < current.north || next.pockets < current.pockets) return current;
  return next.west > current.west || next.east > current.east || next.north > current.north || next.pockets > current.pockets ? next : current;
}

export function ashglassCheckpoint(kiln: KilnState): AshglassCheckpoint {
  const { west, east, north } = kiln.fractures;
  return { west: west.layers, east: east.layers, north: north.layers, pockets: kiln.releaseLeg as AshglassCheckpoint['pockets'], dry: kiln.dry };
}
