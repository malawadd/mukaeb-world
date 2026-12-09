import type { Point } from '../../free-roam/sim/types';
import type { GlassbackActor } from './glassbackLayout';

export type LoomActor = GlassbackActor;
export type LoomPhase = 'proof' | 'lift' | 'batch' | 'inspect' | 'clear';
export type LoomMark = 'amber' | 'blue';
export type LoomGrade = 'paired' | 'repair';
export type LoomFreight = 'market' | 'crew';
export type LoomOptions = { freight?: LoomFreight; integrity?: number };
export type LoomProgress = { phase: LoomPhase; marks: Record<LoomMark, boolean>; grade: LoomGrade | null; fouls: number; spareUsed?: boolean };
export type LoomPin = 'west-rest' | 'center-rest' | 'east-rest' | 'west-line' | 'blue-turn' | 'lift-turn' | 'west-cross' | 'mid-cross' | 'east-cross';
export type LoomMirrorId = 'left' | 'right';
export type LoomStop = LoomMark | 'lift' | 'diffuser';
export type LoomShutter = 'narrow' | 'wide' | 'closed';
export type LoomBeam = { from: Point; to: Point; mode: Exclude<LoomShutter, 'closed'> };

export const loomOpticalY = 2.4;
export const loomLiftTop = 3.2;
export const loomReach = 2.08;
export const loomChargeLimit = 100;
export const loomSpareIntegrity = 80;
export const loomLiftNotch = .88;
export const loomLiftHold = 480;
export const loomLayout = {
  bounds: { x: 13, z: 15 }, spawn: { x: 0, z: 12 },
  emitter: { x: -11, z: 0 },
  receivers: { amber: { x: 10, z: 0 }, blue: { x: 0, z: -10 }, lift: { x: 7, z: -11 }, diffuser: { x: 0, z: 8 } },
  stations: {
    shutter: { x: -10, z: 3 }, amber: { x: 9, z: 2.2 }, blue: { x: 2, z: -9.9 }, lift: { x: 7, z: -11 },
    inspect: { x: 8, z: 5.7 }, polish: { x: -9, z: 6 }, diffuser: { x: 0, z: 8 }, reset: { x: -2, z: 10 },
    freight: { x: -5, z: 6.1 },
  },
  pins: {
    'west-rest': { x: -4, z: 4 }, 'center-rest': { x: 0, z: 4 }, 'east-rest': { x: 7, z: 4 },
    'west-line': { x: -4, z: 0 }, 'blue-turn': { x: 0, z: 0 }, 'lift-turn': { x: 7, z: 0 },
    'west-cross': { x: -4, z: -5 }, 'mid-cross': { x: 0, z: -5 }, 'east-cross': { x: 7, z: -5 },
  } satisfies Record<LoomPin, Point>,
  perches: [{ x: -7, z: -6 }, { x: 4, z: -8 }, { x: 9, z: 5 }, { x: -6, z: 7 }],
  prism: { x: -4, z: 0 },
  helper: { x: -6, z: 8 },
} as const;

export type LoomStation = keyof typeof loomLayout.stations;

export const loomPinNames: Record<LoomPin, string> = {
  'west-rest': 'west cradle', 'center-rest': 'middle cradle', 'east-rest': 'east cradle', 'west-line': 'west junction',
  'blue-turn': 'blue turn', 'lift-turn': 'lift turn', 'west-cross': 'west cross-rail', 'mid-cross': 'middle cross-rail',
  'east-cross': 'east cross-rail',
};

export const loomDistance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export const loomNear = (actor: LoomActor, point: Point) => Math.abs(actor.y) < 1.65 && loomDistance(actor, point) <= loomReach;

export function loomNearest<T extends string>(actor: LoomActor, points: readonly [T, Point][]): T | null {
  let nearest: T | null = null, distance = loomReach + .001;
  for (const [id, point] of points) {
    const candidate = loomDistance(actor, point);
    if (candidate < distance && loomNear(actor, point)) {
      nearest = id;
      distance = candidate;
    }
  }
  return nearest;
}
