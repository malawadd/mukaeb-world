import type { Point, Position } from '../../free-roam/sim/types';

export type CrownRoute = 'public' | 'service';
export type CrownLane = 'high' | 'middle' | 'low';
export type CrownCycle = 0 | 1 | 2;
export type CrownPhase = 'rig' | 'tell' | 'sweep' | 'settle' | 'clear';
export type CrownActor = Position & { id: string; yaw?: number; run: boolean; interact: boolean; attack: boolean; cast?: boolean };

export const crownLayout = {
  bounds: { x: 18, z: 19 }, spawn: { x: 0, y: 0, z: 14 },
  platform: { halfWidth: 11.1, south: 8, north: -9, maximumHeight: .84 },
  wheel: { x: -13, y: 0, z: 8 },
  reset: { x: 9.25, y: 0, z: 12.05 },
  rack: [{ x: -4, y: 0, z: 11 }, { x: 0, y: 0, z: 11 }, { x: 4, y: 0, z: 11 }],
  cableRack: { x: 6.6, y: 0, z: 14.65 }, cableStudX: 5.4, cableStudReach: .72,
  rows: { high: -5, middle: 0, low: 5 },
  panels: { high: { x: 13, y: 0, z: -5 }, middle: { x: 13, y: 0, z: 0 }, low: { x: 13, y: 0, z: 5 } },
  mouths: { public: { x: -9, y: 2.4, z: -12 }, service: { x: 9, y: 2.4, z: -12 } },
  catchX: 10.55,
  riggerX: 6.25,
  bossHome: { x: 0, y: 0, z: -8 },
  bossRest: { x: 0, y: 0, z: -12.5 },
} as const;

export const crownLanes: readonly CrownLane[] = ['high', 'middle', 'low'];
export const crownLaneNames: Record<CrownLane, string> = { high: 'north rail', middle: 'middle rail', low: 'south rail' };
export const crownRouteNames: Record<CrownRoute, string> = { public: 'public gardens', service: 'service spillway' };
export const crownDistance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export const crownNear = (actor: Position, point: Position, radius = 2.3) =>
  Math.abs(actor.y - point.y) < 1.25 && crownDistance(actor, point) <= radius;
export const crownOther = (outlet: CrownRoute): CrownRoute => outlet === 'public' ? 'service' : 'public';
export const crownSign = (outlet: CrownRoute) => outlet === 'public' ? -1 : 1;
export const crownCompanionRail = (lane: CrownLane): CrownLane => lane === 'low' ? 'middle' : 'low';
export const crownDefaultRail = (cycle: CrownCycle): CrownLane => cycle === 0 ? 'low' : cycle === 1 ? 'middle' : 'high';
export const crownCableRails = ['middle', 'low'] as const;
export const crownCableStud = (lane: CrownLane, outlet: CrownRoute) => ({ x: crownSign(outlet) * crownLayout.cableStudX, z: crownLayout.rows[lane] });
export const crownOutletSide = (outlet: CrownRoute) => outlet === 'public' ? 'west' : 'east';

export const crownClamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));

export function crownHeight(x: number, z: number, state?: { tilt: number }) {
  const { halfWidth, south, north, maximumHeight } = crownLayout.platform;
  const across = crownClamp((halfWidth + 2.1 - Math.abs(x)) / 2.1, 0, 1);
  const ends = crownClamp(Math.min(south + 1.6 - z, z - north + 1.6) / 1.6, 0, 1);
  return -(state?.tilt ?? 0) * crownClamp(x / halfWidth, -1, 1) * across * ends * maximumHeight;
}

export function crownStepToward<T extends Position & { yaw: number }>(from: T, to: Position, step: number): T {
  const dx = to.x - from.x, dz = to.z - from.z, distance = Math.hypot(dx, dz);
  if (distance < .0001) return from;
  const move = Math.min(step, distance) / distance;
  return { ...from, x: from.x + dx * move, z: from.z + dz * move, y: from.y + (to.y - from.y) * move, yaw: Math.atan2(dx, dz) };
}
