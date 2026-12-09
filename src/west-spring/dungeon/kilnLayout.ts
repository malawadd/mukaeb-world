import type { Point, Position, RoamInput } from '../../free-roam/sim/types';

export type KilnActor = Position & Pick<RoamInput, 'interact' | 'attack' | 'cast' | 'run'> & { id: string; ward?: boolean };
export type Sector = 'west' | 'east' | 'north';
export type BellowsMode = 0 | 1 | 2;
export type KilnGuide = { objective: string; detail: string; notice: string; prompt: string | null; warning: boolean; strike?: string };
export const kilnSectors = ['west', 'east', 'north'] as const;

export const kilnStations = {
  prep: { x: -1.78, z: 8 },
  bellows: { west: { x: -10, z: 5 }, east: { x: 10, z: 5 }, north: { x: 0, z: -9 } },
  seams: { west: { x: -6, z: -2 }, east: { x: 6, z: -2 }, north: { x: 0, z: -5 } },
  shields: [{ x: -9, z: 0 }, { x: 9, z: 0 }],
  hearth: { x: 0, z: 11 },
  exit: { x: 0, z: -12.5 },
} as const;

export const kilnEntranceCover = { halfWidth: 3.2, edge: 9.75 } as const;
export function underKilnEntranceCover(at: Position) {
  return Math.abs(at.x) <= kilnEntranceCover.halfWidth && at.z >= kilnEntranceCover.edge;
}

export const kilnDistance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export const labelSector = (sector: Sector) => sector[0].toUpperCase() + sector.slice(1);
export const bounded = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export function nearestSector(actor: Position, stations: Readonly<Record<Sector, Point>>, limit = 2.35) {
  if (Math.abs(actor.y) > 1.05) return null;
  let hand: Sector | null = null;
  for (const sector of kilnSectors) {
    const distance = kilnDistance(actor, stations[sector]);
    if (distance > limit) continue;
    hand = sector;
    limit = distance;
  }
  return hand;
}

export const fanNames = ['bank', 'stoke', 'draw'] as const;
export const ventNames = ['bank', 'push', 'exhaust'] as const;
export const nextBellows = (mode: BellowsMode) => ((mode + 1) % 3) as BellowsMode;
