import type { Point, Position } from '../../free-roam/sim/types';

export type GorgeRoute = 'windward' | 'saddle';
export type GorgeSurface = 'yard' | 'practice' | 'watch' | GorgeRoute | 'recovery' | 'notch' | 'depot';
export type GorgeShelf = Position & { halfWidth: number; halfDepth: number };

export const gorgeLayout = {
  bounds: { x: 45, z: 65, minY: 3, maxY: 59 },
  spawn: { x: 0, z: 53, y: 8 },
  shelves: {
    yard: { x: 0, z: 53, y: 8, halfWidth: 12, halfDepth: 9 },
    practice: { x: 0, z: 33, y: 13, halfWidth: 8, halfDepth: 6 },
    watch: { x: 0, z: 13, y: 19, halfWidth: 9, halfDepth: 8 },
    windward: { x: -25, z: -9, y: 31, halfWidth: 9, halfDepth: 8 },
    saddle: { x: 25, z: -9, y: 23, halfWidth: 8, halfDepth: 7 },
    recovery: { x: -13.5, z: -22, y: 12, halfWidth: 9.5, halfDepth: 10.5 },
    notch: { x: 0, z: -41, y: 39, halfWidth: 9, halfDepth: 8 },
    depot: { x: 0, z: -10, y: 14, halfWidth: 10, halfDepth: 9 },
  } satisfies Record<GorgeSurface, GorgeShelf>,
  baffle: { x: -4, z: 15, y: 19 },
  flag: { x: 0, z: 13, y: 19 },
  net: { x: 4, z: -9, y: 14 },
  rider: { x: .5, z: -43, y: 39 },
  record: { x: -4.5, z: -42, y: 39 },
  towRamp: { x: -8.85, z: -17.1, y: 12 },
  catchApproach: { x: -6.2, z: -16.7, y: 12 },
  cargoDock: { x: -15.25, z: -18.6, y: 12 },
  cargoBrake: { x: -15.25, z: -15.25, y: 12 },
  cargoArrival: { x: 5.3, z: -14.45, y: 14 },
  dispatch: { x: 0, z: -10, y: 14 },
  skimmer: { x: -15, z: -32, y: 42 },
  fins: [{ x: -11, z: -26, y: 28, halfWidth: 3.2, halfDepth: 3.6 },
    { x: 11, z: -25, y: 24, halfWidth: 2.7, halfDepth: 3.6 }],
} as const;

export const gorgeShelves = Object.entries(gorgeLayout.shelves) as [GorgeSurface, GorgeShelf][];
export const gorgeNames: Record<GorgeSurface, string> = {
  yard: 'Kite Yard', practice: 'Training Shelf', watch: 'Observation Shelf', windward: 'Windward Shelf',
  saddle: 'Saddle Shelf', recovery: 'Catch Shelf', notch: 'Rider’s Notch', depot: 'Receiving Deck',
};

const covers = (shelf: GorgeShelf, point: Point) => Math.abs(point.x - shelf.x) <= shelf.halfWidth &&
  Math.abs(point.z - shelf.z) <= shelf.halfDepth;

export function gorgeSurfaceAt(point: Point): GorgeSurface | null {
  return gorgeShelves.find(([, shelf]) => covers(shelf, point))?.[0] ?? null;
}

export function gorgeGround(x: number, z: number) {
  const surface = gorgeSurfaceAt({ x, z });
  return surface ? gorgeLayout.shelves[surface].y : gorgeLayout.bounds.minY;
}

export const gorgeDistance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export const gorgeNear = (a: Position, b: Position, reach = 2.85) => Math.abs(a.y - b.y) < 1.2 && gorgeDistance(a, b) <= reach;

export const gorgeFacing = (from: Point, to: Point) => Math.atan2(to.x - from.x, to.z - from.z);
export const gorgeInside = ({ x, z }: Point, margin = .5) => Math.abs(x) < gorgeLayout.bounds.x - margin &&
  Math.abs(z) < gorgeLayout.bounds.z - margin;

export function gorgeNearestShelf(point: Position, choices: readonly GorgeSurface[]): GorgeSurface {
  return choices.reduce((best, surface) => gorgeDistance(point, gorgeLayout.shelves[surface]) <
    gorgeDistance(point, gorgeLayout.shelves[best]) ? surface : best);
}
