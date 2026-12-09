import type { Point, Position } from '../../free-roam/sim/types';
import type { LanternRailSlot } from './lanternRailLayout';

export type GlassbackSide = 'west' | 'east';
export type GlassbackBeat = 0 | 1 | 2;
export type GlassbackPhase = 'setup' | 'listening' | 'locked' | 'charge' | 'opening' | 'calming' | 'recover' | 'clear';

export type GlassbackOptions = {
  load: 'light' | 'ballast'; gallery: 'quiet' | 'rough'; orchard: 'reserve' | 'growers'; integrity?: number;
  sealSlot?: LanternRailSlot; strap?: number;
};
export type GlassbackActor = Position & {
  id: string; yaw?: number; interact: boolean; attack: boolean; cast?: boolean; run: boolean;
};
export type GlassbackThreat = { from: Point; to: Point; width: number };
export type GlassbackHelper = Position & { id: string; yaw: number; job: 'shutter' | 'runner' };
export type GlassbackRecord = { beat: GlassbackBeat; side: GlassbackSide; quiet: boolean; integrity: number };
export type GlassbackState = {
  options: GlassbackOptions;
  phase: GlassbackPhase;
  beat: GlassbackBeat;
  cleared: 0 | 1 | 2 | 3;
  tick: number;
  phaseStarted: number;
  until: number;
  matron: Position & { yaw: number };
  threat: GlassbackThreat | null;
  tram: Position & { integrity: number };
  hits: readonly string[];
  struck: readonly string[];
  lit: GlassbackSide | null;
  lure: GlassbackSide | null;
  helpers: readonly GlassbackHelper[];
  ordered: GlassbackSide | null;
  litAtLock: boolean;
  freightHit: boolean;
  dampedUntil: number;
  supply: 'available' | 'ready' | 'used';
  repairs: number;
  records: readonly GlassbackRecord[];
  notice: string;
};

export const glassbackLayout = {
  spawn: { x: 0, z: 13 }, home: { x: 0, z: -10 }, apron: 10.8,
  panels: { west: { x: -7.25, z: 7.2 }, east: { x: 7.25, z: 7.2 } },
  recovery: { x: 0, z: 11.5 }, supply: { x: -3.1, z: 11.8 },
  tramStops: [9, 3, -3, -12],
  dens: { west: { x: -12.8, z: -11.6 }, east: { x: 12.8, z: -11.6 } },
} as const;

type SidePoints = Record<GlassbackSide, Point>;
export type GlassbackPlan = { title: string; bells: SidePoints; work: SidePoints; width: number };
export const glassbackBeats: readonly [GlassbackPlan, GlassbackPlan, GlassbackPlan] = [
  { title: 'Clear the siding', bells: { west: { x: -9.8, z: 2.6 }, east: { x: 9.8, z: 2.6 } },
    work: { west: { x: 0, z: 4.35 }, east: { x: 0, z: 4.35 } }, width: 1.46 },
  { title: 'Free the iron rail', bells: { west: { x: -10.2, z: -2.1 }, east: { x: 10.2, z: -2.1 } },
    work: { west: { x: -6.6, z: -3.1 }, east: { x: 6.6, z: -3.1 } }, width: 1.85 },
  { title: 'Open the den', bells: { west: { x: -9.2, z: -7.8 }, east: { x: 9.2, z: -7.8 } },
    work: { west: { x: 0, z: -8 }, east: { x: 0, z: -8 } }, width: 2.12 },
];

export const glassbackSides: readonly GlassbackSide[] = ['west', 'east'];
export const glassbackDistance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
export const glassbackNear = (actor: Position, at: Point, reach = 2) => Math.abs(actor.y) < 1.75 && glassbackDistance(actor, at) <= reach;
export const glassbackSide = (x: number): GlassbackSide => x < 0 ? 'west' : 'east';

export function glassbackMotion<T extends Position & { yaw: number }>(body: T, target: Point, speed: number): T {
  const dx = target.x - body.x, dz = target.z - body.z, distance = Math.hypot(dx, dz);
  if (distance < .001) return body;
  const amount = Math.min(1, speed / distance);
  return { ...body, x: body.x + dx * amount, z: body.z + dz * amount, yaw: Math.atan2(dx, dz) };
}
