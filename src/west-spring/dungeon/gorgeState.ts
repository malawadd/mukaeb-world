import type { Player, Position, RoamInput } from '../../free-roam/sim/types';
import { gorgeLayout, gorgeSurfaceAt, type GorgeRoute, type GorgeSurface } from './gorgeLayout';

export type GorgePhase = 'survey' | 'crossing' | 'rescue' | 'return' | 'clear';
export type GorgeOutcome = 'express' | 'refuge' | 'cable';
export type GorgeOptions = { lot?: 'paired' | 'repair'; reversed?: boolean };
export type GorgeProgress = { phase: GorgePhase; surveyed: boolean; route: GorgeRoute | null;
  rider: 'waiting' | 'secured' | 'home'; record: boolean; recordAtDesk?: boolean; drops: number;
  loadedDrops?: number; riderCatch?: GorgeSurface; recordCatch?: GorgeSurface; outcome: GorgeOutcome | null;
  returnLine?: 'catch'; rigFreight?: 'rider' | 'record' | 'both'; rigProved?: true; riderReceived?: true };
export type GorgeActor = { id: string; input: RoamInput };
export type GorgePilot = Player & { mode: 'ground' | 'flight' | 'recover'; surface: GorgeSurface | null;
  vY: number; pitch: number; flare: number; recoveryUntil: number; last: GorgeSurface; drop: boolean };
export type GorgeFreight = Position & { owner: string | null; status: 'waiting' | 'carried' | 'catch' | 'home' | 'slung' | 'received' };
export type GorgeRig = { mode: 'dock' | 'haul' | 'rewind' | 'return'; progress: number; speed: number; brake: boolean; proved: boolean };
export type GorgeWake = { from: Position; to: Position; width: number };
export type GorgeSkimmer = Position & { yaw: number; mode: 'perch' | 'tell' | 'glide'; wake: GorgeWake | null;
  until: number; side: -1 | 1 };
export type GorgeHelper = Position & { id: string; yaw: number; job: 'baffle' | 'net' | 'landmark'; until: number };
export type GorgeState = {
  phase: GorgePhase;
  options: GorgeOptions;
  tick: number;
  surveyed: boolean;
  route: GorgeRoute | null;
  rider: GorgeFreight;
  record: GorgeFreight;
  drops: number;
  loadedDrops: number;
  outcome: GorgeOutcome | null;
  pilots: Record<string, GorgePilot>;
  baffle: GorgeRoute;
  net: 'open' | 'folded';
  skimmer: GorgeSkimmer;
  helpers: readonly GorgeHelper[];
  anchor: GorgeSurface;
  notice: string;
  air: 'steady' | 'crosswind';
  returnLine: 'direct' | 'catch';
  rig: GorgeRig;
};

export const gorgeEmptyInput: RoamInput = { x: 0, z: 0, run: false, interact: false, attack: false,
  launch: false, ascend: false, descend: false };

const homeOf = (progress?: GorgeProgress): GorgeSurface => {
  if (progress?.phase === 'clear') return 'depot';
  if (progress?.rigFreight) return 'recovery';
  if (progress?.riderReceived && (!progress.record || progress.recordAtDesk)) return 'depot';
  const catchShelf = progress?.riderCatch ?? progress?.recordCatch;
  if (catchShelf) return catchShelf;
  if (progress?.phase === 'rescue') return progress.route ?? 'watch';
  if (progress?.phase === 'return') return 'notch';
  return progress?.phase === 'crossing' ? 'watch' : 'yard';
};

export function gorgeSpawn(surface: GorgeSurface): GorgePilot {
  const { x, y, z } = gorgeLayout.shelves[surface];
  return { x, y, z, yaw: Math.PI, speed: 0, gait: 'idle', ride: 'foot', health: 6, swingTick: null, hitTick: null,
    dismountQueued: false, mode: 'ground', surface, last: surface, vY: 0, pitch: 0, flare: 0, recoveryUntil: 0, drop: false };
}

export function caughtGorgeFreight(surface: GorgeSurface, record: boolean): GorgeFreight {
  const { x, y, z } = gorgeLayout.shelves[surface];
  return { x: x + (record ? -2.55 : .9), y, z: z + .35, owner: null, status: 'catch' };
}

export function createGorge(options: GorgeOptions = {}, progress?: GorgeProgress): GorgeState {
  const anchor = homeOf(progress), returning = progress?.phase === 'return', complete = progress?.phase === 'clear';
  const guest = gorgeSpawn(anchor);
  const rider: GorgeFreight = complete ? { ...gorgeLayout.dispatch, owner: null, status: 'home' }
    : progress?.riderReceived ? { ...gorgeLayout.cargoArrival, owner: null, status: 'received' }
    : progress?.rigFreight === 'rider' || progress?.rigFreight === 'both' ? { ...gorgeLayout.cargoDock, owner: null, status: 'slung' }
    : progress?.riderCatch ? caughtGorgeFreight(progress.riderCatch, false)
    : returning ? { ...guest, owner: 'guest', status: 'carried' }
      : { ...gorgeLayout.rider, owner: null, status: 'waiting' };
  const recordAtDesk = progress?.recordAtDesk ?? progress?.outcome === 'express';
  const record: GorgeFreight = recordAtDesk ? { ...gorgeLayout.dispatch, owner: null, status: 'home' }
    : progress?.rigFreight === 'record' || progress?.rigFreight === 'both' ? { ...gorgeLayout.cargoDock, owner: null, status: 'slung' }
    : progress?.recordCatch ? caughtGorgeFreight(progress.recordCatch, true)
    : progress?.record && !complete ? { ...guest, owner: 'guest', status: 'carried' }
      : { ...gorgeLayout.record, owner: null, status: 'waiting' };
  return { options, phase: progress?.phase ?? 'survey', tick: 0, surveyed: progress?.surveyed ?? false,
    route: progress?.route ?? null, rider, record, drops: progress?.drops ?? 0, loadedDrops: progress?.loadedDrops ?? 0,
    outcome: progress?.outcome ?? null,
    pilots: { guest }, baffle: options.reversed ? 'saddle' : 'windward', net: 'folded', anchor,
    skimmer: { ...gorgeLayout.skimmer, mode: 'perch', side: -1, yaw: Math.PI / 2, until: 180, wake: null },
    helpers: [{ ...gorgeLayout.baffle, yaw: 0, id: 'meysa', job: 'baffle', until: 0 },
      { ...gorgeLayout.net, yaw: Math.PI, id: 'ramin', job: 'net', until: 0 }],
    notice: '', air: options.reversed ? 'crosswind' : 'steady', returnLine: progress?.returnLine ?? 'direct',
    rig: { mode: 'dock', progress: 0, speed: 0, brake: false, proved: progress?.rigProved ?? false } };
}

export function gorgeProgress(state: GorgeState): GorgeProgress {
  const riderSlung = state.rider.status === 'slung', recordSlung = state.record.status === 'slung';
  return { phase: state.phase, surveyed: state.surveyed, route: state.route,
    rider: state.rider.status === 'home' ? 'home' : state.phase === 'return' ? 'secured' : 'waiting',
    record: state.record.status !== 'waiting', recordAtDesk: state.record.status === 'home',
    drops: state.drops, loadedDrops: state.loadedDrops, outcome: state.outcome,
    riderCatch: state.rider.status === 'catch' ? gorgeSurfaceAt(state.rider) ?? undefined : undefined,
    recordCatch: state.record.status === 'catch' ? gorgeSurfaceAt(state.record) ?? undefined : undefined,
    returnLine: state.returnLine === 'catch' ? 'catch' : undefined,
    rigFreight: riderSlung ? recordSlung ? 'both' : 'rider' : recordSlung ? 'record' : undefined,
    rigProved: state.rig.proved || undefined, riderReceived: state.rider.status === 'received' || undefined };
}
