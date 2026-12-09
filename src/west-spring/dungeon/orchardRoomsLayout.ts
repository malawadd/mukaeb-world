import type { Point, Position, RoamInput } from '../../free-roam/sim/types';

export type OrchardActor = Position & Pick<RoamInput, 'interact' | 'attack' | 'cast' | 'run'> & { id: string; yaw: number };
export type OrchardRoom = 'span' | 'graft' | 'complete';
export type OrchardRoomGuide = { objective: string; detail: string; notice: string; prompt: string | null; warning: boolean; tool?: string; supply?: string };
export type SpanRoute = 'span' | 'bank';
export type SpanAnchor = 'near' | 'far';
export type ForkId = 'west' | 'east' | 'crown';

export const orchardRoomSpawn = { x: 0, z: 13 } as const;
export const orchardSpanStations = {
  basket: { x: 0, z: 10 },
  winch: { x: -7.7, z: 8.3 },
  jig: { x: 3.5, z: 9.25 },
  near: { x: -2.6, z: 4.1 },
  far: { x: -2.6, z: -4.1 },
  catch: { x: 4.4, z: 6.1 },
  cradle: { x: 0, z: -11 },
} as const;

export const orchardForks = ['west', 'east', 'crown'] as const;
export const orchardGraftStations = {
  forks: {
    west: { stem: { x: -7, z: -1 }, shoot: { x: -9, z: -2 }, brace: { x: -7, z: 1.7 } },
    east: { stem: { x: 7, z: -1 }, shoot: { x: 9, z: -2 }, brace: { x: 7, z: 1.7 } },
    crown: { stem: { x: 0, z: -7 }, shoot: { x: -1.7, z: -8.8 }, brace: { x: 0, z: -4.3 } },
  },
  reserve: { x: 5.1, z: 8 },
  bypass: { x: -4.8, z: 5.2 },
  manifold: { x: 0, z: -2.7 },
  case: { x: 0, z: -12.2 },
  fittings: { west: { x: -10.1, z: .9 }, east: { x: 10.1, z: .9 }, crown: { x: 2.35, z: -4 } },
} as const;

export const orchardWash = { halfDepth: 3.2, deckHalfWidth: 1.65, deckHeight: 1.2, deckApproach: 6.5, bankWest: 8, bankEast: 13.2 } as const;
export const orchardDistance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export const orchardNear = (actor: Position, point: Point, radius = 2.1) => Math.abs(actor.y) < 2 && orchardDistance(actor, point) <= radius;
export const orchardLimit = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

export function orchardCrossing(x: number, radius = 0): SpanRoute | null {
  if (Math.abs(x) + radius <= orchardWash.deckHalfWidth) return 'span';
  if (x - radius >= orchardWash.bankWest && x + radius <= orchardWash.bankEast) return 'bank';
  return null;
}

export function orchardFooting(room: string, x: number, z: number) {
  if (room !== 'span') return 0;
  const { halfDepth, deckHalfWidth, deckHeight, deckApproach } = orchardWash;
  if (Math.abs(z) < halfDepth && !orchardCrossing(x)) return -.76;
  const along = orchardLimit((deckApproach - Math.abs(z)) / (deckApproach - halfDepth), 0, 1);
  const taper = orchardLimit(1 - (Math.abs(x) - deckHalfWidth) / .62, 0, 1);
  return deckHeight * along * taper;
}

export function orchardWashBlocked(room: string, point: Position, radius: number, height: number) {
  if (room !== 'span' || height < 1) return false;
  return Math.abs(point.z) < orchardWash.halfDepth + radius && !orchardCrossing(point.x, radius);
}
