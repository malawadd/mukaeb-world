import type { Point, Position } from '../../free-roam/sim/types';
import { marshLayout, type MarshIntake, type MarshOutcome, type MarshWeight } from './marshLayout';

export type MarshOptions = { crown?: 'public' | 'service' };
export type MarshProgress = { solved: 0 | 1 | 2 | 3; intake: MarshIntake | null; outcome: MarshOutcome | null };
export type MarshPhase = 'intake' | 'crossing' | 'release' | 'clear';
export type MarshShell = Position & {
  vx: number; vz: number; weight: MarshWeight; side: MarshIntake | null;
  status: 'drifting' | 'snagged' | 'arrived';
};
export type MarshHeron = Position & {
  yaw: number; mode: 'perched' | 'stalking' | 'telltale' | 'striking' | 'recovering' | 'resting';
  target: Position | null; until: number;
};
export type MarshRaft = Position & {
  yaw: number; vx: number; vz: number; rider: string | null; status: 'moored' | 'afloat' | 'stalled' | 'docked';
  integrity: number; checks: number; brake: boolean; impactUntil: number; assistUntil: number;
};
export type MarshShoal = Position & {
  id: number; vx: number; vz: number; status: 'penned' | 'swimming' | 'scattered' | 'settled';
};
export type MarshOrder = { job: 'sluice'; side: MarshIntake }
  | { job: 'gate'; side: MarshOutcome; weight: MarshWeight }
  | { job: 'signal' } | { job: 'countersteer' };
export type MarshHelper = Position & {
  id: 'leena' | 'fadil'; yaw: number; role: 'tender' | 'lookout'; busy: boolean; target: Position | null; order: MarshOrder | null;
};
export type MarshState = MarshProgress & {
  options: MarshOptions; phase: MarshPhase; tick: number; notice: string; retryAt: number; attempts: number;
  sluice: MarshIntake | null; shell: MarshShell | null; held: Readonly<Partial<Record<string, MarshWeight>>>;
  heron: MarshHeron; raft: MarshRaft; helpers: readonly MarshHelper[]; shoals: readonly MarshShoal[];
  gate: MarshOutcome | null; gateUntil: number; lookoutUntil: number;
  brush: (Position & { side: MarshOutcome; until: number }) | null;
  hits: readonly string[]; impulses: Readonly<Record<string, Point>>;
};

export const marshRaftIntegrity = (options: MarshOptions) => options.crown === 'public' ? 4 : 3;

export function marshNewRaft(options: MarshOptions, delivered = false): MarshRaft {
  return { ...(delivered ? marshLayout.raftEnd : marshLayout.raftDock),
    yaw: Math.PI, vx: 0, vz: 0, rider: null, status: delivered ? 'docked' : 'moored',
    integrity: marshRaftIntegrity(options), checks: delivered ? 3 : 0, brake: false, impactUntil: 0, assistUntil: 0 };
}

export function marshNewShoals(): readonly MarshShoal[] {
  const pen = marshLayout.shoalPen;
  return [-.47, 0, .47].map((offset, id) => ({
    ...pen, id, x: pen.x + offset, z: pen.z + (id % 2) * .32, vx: 0, vz: 0, status: 'penned',
  }));
}

export function marshNewHelpers(north: boolean): readonly MarshHelper[] {
  return [
    { ...(north ? { x: -4.8, y: 0, z: -18.2 } : marshLayout.sluices.reed), id: 'leena', yaw: 0, role: 'tender',
      busy: false, target: null, order: null },
    { ...(north ? { x: 3.6, y: 0, z: -18.1 } : { x: 5, y: 0, z: 13 }), id: 'fadil', yaw: 0, role: 'lookout',
      busy: false, target: null, order: null },
  ];
}

export function createMarsh(options: MarshOptions = {}, progress?: MarshProgress): MarshState {
  const solved = progress?.solved ?? 0;
  const phase: MarshPhase = solved === 0 ? 'intake' : solved === 1 ? 'crossing' : solved === 2 ? 'release' : 'clear';
  const outcome = progress?.outcome ?? null;
  const shoals = marshNewShoals().map((shoal): MarshShoal => outcome
    ? { ...shoal, ...marshLayout.outlets[outcome], z: shoal.z - 1.7, status: 'settled' } : shoal);
  return {
    options, solved, phase, intake: progress?.intake ?? null, outcome, tick: 0, attempts: 0, retryAt: 0,
    notice: solved === 0 ? 'Choose a clacker and set a sluice before floating it to the Root Heron.'
      : solved === 1 ? 'The intake is open. Take the seed raft through the three reef gaps.'
      : solved === 2 ? 'The raft is secured. Prepare a gate and have the lookout draw the heron away.'
      : 'The crew has recorded the release.',
    sluice: progress?.intake ?? null, shell: null, held: {},
    heron: { ...(outcome ? marshLayout.heronRest : marshLayout.heronHome),
      yaw: 0, mode: outcome ? 'resting' : 'perched', target: null, until: 0 },
    raft: marshNewRaft(options, solved >= 2), helpers: marshNewHelpers(solved >= 2), shoals,
    gate: outcome, gateUntil: 0, lookoutUntil: 0, brush: null, hits: [], impulses: {},
  };
}

export function marshProgress(state: MarshProgress): MarshProgress {
  return { solved: state.solved, intake: state.intake, outcome: state.outcome };
}

export function marshSeat(state: MarshState): Position & { yaw: number } {
  const { x, y, z, yaw } = state.raft;
  return { x, y, z, yaw };
}

export function marshDismount(state: MarshState): Position {
  return state.raft.status === 'docked' ? marshLayout.landing : marshLayout.board;
}
