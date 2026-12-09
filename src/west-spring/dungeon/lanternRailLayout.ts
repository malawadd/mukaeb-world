import type { Point, Position } from '../../free-roam/sim/types';

export type LanternRailStage = 'yard' | 'gallery';
export type LanternRailRoom = LanternRailStage | 'complete';
export type LanternRailBranch = 'bank' | 'iron' | 'quiet';
export type LanternRailPackage = 'seal' | 'rootstock';
export type LanternRailSlot = 'left' | 'right';
export type LanternRailActor = Position & { id: string; interact: boolean; attack: boolean; cast: boolean; drive: number; run?: boolean };
export type LanternRailCargo = { shipment: 'light' | 'ballast'; yard: 'bank' | 'iron'; integrity: number;
  sealSlot?: LanternRailSlot; strap?: number };
export type LanternRailResult = LanternRailCargo & { gallery: 'quiet' | 'iron' };

export const lanternRailSpawn = { x: 0, y: 0, z: 13 } as const;
export const lanternRailStations = {
  spawn: lanternRailSpawn, cart: { x: 0, z: 10.7 }, fork: { x: 0, z: 4.2 }, dock: { x: 0, z: -13 },
  switch: { x: 2.50, z: 6.1 }, strap: { x: -4.50, z: 7.6 }, ballast: { x: 7.10, z: 8.50 }, balance: { x: 6.1, z: 5.42 },
  bell: { x: -3.25, z: 4.25 }, siding: { x: -4.15, z: 7.70 },
  seal: { x: -4.10, z: 11.20 }, rootstock: { x: 4.10, z: 11.20 }, crossing: { x: -8.80, z: -4 },
} as const;

export const lanternRailFork = lanternRailStations.cart.z - lanternRailStations.fork.z;
export const lanternRailDistance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export const lanternRailClamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
export const lanternRailSoft = (stage: LanternRailStage) => stage === 'yard' ? 'bank' : 'quiet';
export const lanternRailLabel = (branch: LanternRailBranch) => ({ bank: 'bank loop', iron: 'iron trace', quiet: 'quiet rails' }[branch]);

type Node = readonly [x: number, z: number, y?: number];
type RailPoint = Position & { distance: number };
const trunk: readonly Node[] = [[0, 10.7], [0, 6.1], [0, 4.2]];
const end: Node = [0, -13];

function lerp(a: Position, b: Position, t: number): Position {
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, y: a.y + (b.y - a.y) * t };
}

function rail(branch: readonly Node[]): readonly RailPoint[] {
  const nodes = [...trunk, ...branch, end].map(([x, z, y = .04]) => ({ x, y, z }));
  const rounded = nodes.flatMap((point, i) => i > 2 && i < nodes.length - 1
    ? [lerp(point, nodes[i - 1], .24), lerp(point, nodes[i + 1], .24)] : [point]);
  let distance = 0;
  return rounded.map((point, i) => ({ ...point, distance: i ? distance += lanternRailDistance(rounded[i - 1], point) : 0 }));
}

export const lanternRailPaths = {
  yard: { bank: rail([[-4.7, 2, .12], [-8.3, -3, .21], [-6.9, -8.5, .16], [-3.8, -11.7]]),
    iron: rail([[4.2, 1, .22], [5.7, -5, .08], [3.6, -10, .11]]) },
  gallery: { quiet: rail([[-5.1, 1, .07], [-8.8, -4, .16], [-6.4, -10, .14]]),
    iron: rail([[3.8, 1.3, .23], [7.1, -4.2, .07], [3.4, -10.2, .19]]) },
} as const;

export function lanternRailPath(room: LanternRailRoom, branch: LanternRailBranch) {
  if (room === 'yard') return branch === 'iron' ? lanternRailPaths.yard.iron : lanternRailPaths.yard.bank;
  return branch === 'iron' ? lanternRailPaths.gallery.iron : lanternRailPaths.gallery.quiet;
}

export function lanternRailLength(room: LanternRailRoom, branch: LanternRailBranch) {
  const path = lanternRailPath(room, branch);
  return path[path.length - 1].distance;
}

export function lanternRailTrack(room: LanternRailRoom, branch: LanternRailBranch, progress: number) {
  const path = lanternRailPath(room, branch);
  const next = path.findIndex((p, i) => i > 0 && p.distance >= progress);
  const index = next < 1 ? path.length - 1 : next;
  const a = path[index - 1], b = path[index], length = b.distance - a.distance;
  const point = lerp(a, b, lanternRailClamp((progress - a.distance) / length, 0, 1));
  const yaw = Math.atan2(b.x - a.x, b.z - a.z);
  return { ...point, yaw, slope: (b.y - a.y) / length };
}

export function lanternRailSide(center: Point & { yaw: number }, side: -1 | 1, distance: number): Point {
  return { x: center.x + side * Math.cos(center.yaw) * distance, z: center.z - side * Math.sin(center.yaw) * distance };
}
