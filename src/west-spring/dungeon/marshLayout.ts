import type { Point, Position } from '../../free-roam/sim/types';

export type MarshIntake = 'reed' | 'stone';
export type MarshOutcome = 'nursery' | 'growers';
export type MarshWeight = 'cork' | 'clay' | 'stone';
export type MarshActor = Position & {
  id: string; yaw?: number; interact: boolean; attack: boolean; cast?: boolean; run?: boolean;
  steer: number; paddle: number;
};

const point = (x: number, z: number, y = 0): Position => ({ x, y, z });
const afloat = (x: number, z: number) => point(x, z, -.08);

export const marshLayout = {
  bounds: { x: 19, z: 20 },
  basin: { x: 13, south: 10, north: -13, water: -.12 },
  spawn: point(0, 16), northSpawn: point(0, -16),
  launch: point(0, 12), launchWater: afloat(0, 10.7),
  rack: { cork: point(-4, 13), clay: point(0, 14), stone: point(4, 13) },
  releaseRack: { cork: point(-4, -16.2), clay: point(0, -15.3), stone: point(4, -16.2) },
  sluices: { reed: point(-11, 12), stone: point(11, 12) },
  beds: { reed: afloat(-8, -9), stone: afloat(8, -9) },
  heronHome: afloat(0, -11), heronRest: afloat(11, -10),
  raftDock: point(0, 9, .32), board: point(0, 10.8),
  raftEnd: point(0, -13.4, .32), landing: point(0, -14.6),
  reefs: [
    { minX: -3.2, maxX: 13, minZ: 3.7, maxZ: 5.4, markX: -6.5, markZ: 4.55 },
    { minX: -13, maxX: 2.4, minZ: -3.9, maxZ: -2.2, markX: 5.5, markZ: -3.05 },
    { minX: 4.3, maxX: 13, minZ: -10, maxZ: -8.2, markX: 0, markZ: -9.1 },
  ],
  gates: { nursery: point(-7, -13.4), growers: point(7, -13.4) },
  outlets: { nursery: afloat(-7, -12.65), growers: afloat(7, -12.65) },
  lookout: point(0, -18.2), pen: point(0, -13.25), shoalPen: afloat(0, -11),
  brushes: { nursery: point(2.65, -13.2), growers: point(-2.65, -13.2) },
} as const;

export const marshWeights: readonly MarshWeight[] = ['cork', 'clay', 'stone'];
export const marshIntakeNames = { reed: 'reed-side bed', stone: 'stone-side bed' } as const;
export const marshOutcomeNames = { nursery: 'reed nursery', growers: 'produce beds' } as const;
export const marshWeightNames = { cork: 'cork clacker', clay: 'clay clacker', stone: 'stone clacker' } as const;
export const marshSign = (side: MarshIntake | MarshOutcome) => side === 'reed' || side === 'nursery' ? -1 : 1;
export const marshPreferred = (weight: MarshWeight): MarshIntake => weight === 'stone' ? 'stone' : 'reed';
export const marshFits = (weight: MarshWeight, side: MarshIntake | MarshOutcome) =>
  weight === 'clay' || marshSign(side) === (weight === 'cork' ? -1 : 1);
export const marshClamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
export const marshDistance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export const marshNear = (a: Position, b: Position, radius = 1.68) =>
  Math.abs(a.y - b.y) < 1.25 && marshDistance(a, b) <= radius;

export function marshWalkable(x: number, z: number) {
  const { bounds, basin } = marshLayout;
  return Math.abs(x) <= bounds.x && Math.abs(z) <= bounds.z &&
    (Math.abs(x) >= basin.x || z >= basin.south || z <= basin.north);
}

export function marshHeight(x: number, z: number, _state?: unknown) {
  return marshWalkable(x, z) ? 0 : marshLayout.basin.water;
}

export function marshMove<T extends Position & { yaw: number }>(from: T, to: Position, step: number): T {
  const dx = to.x - from.x, dz = to.z - from.z, distance = Math.hypot(dx, dz);
  if (distance < .0001) return from;
  const mix = Math.min(step, distance) / distance;
  return { ...from, x: from.x + dx * mix, z: from.z + dz * mix,
    y: from.y + (to.y - from.y) * mix, yaw: Math.atan2(dx, dz) };
}
