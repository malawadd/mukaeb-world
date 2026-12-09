import type { Position } from '../../free-roam/sim/types';
import { mothglassBed, mothglassBeds, mothglassLayout, type MothglassBedId, type MothglassPhase, type MothglassRoom,
  type MothglassSide, type MothglassTone } from './mothglassLayout';

export type MothglassSupply = 'refill' | 'orchard';
export type MothglassCheckpoint = { phase: MothglassPhase; bloomed: readonly MothglassBedId[]; site: MothglassSide | null };
export type MothglassMoth = Position & { yaw: number; mode: 'perch' | 'follow' | 'feeding' | 'folded'; target: MothglassBedId | null; fed: number };
export type MothglassTray = Position & { kind: 'ready' | 'carried' | 'filed' | 'empty'; site: MothglassSide | null; owner: string | null };
export type MothglassKeeper = Position & { job: 'idle' | 'walking' | 'holding' | 'returning'; until: number; yaw: number };
export type MothglassState = {
  phase: MothglassPhase;
  tick: number;
  since: number;
  supply: MothglassSupply;
  ports: Record<MothglassRoom, MothglassSide>;
  tones: Record<MothglassRoom, MothglassTone>;
  bloomed: readonly MothglassBedId[];
  moth: MothglassMoth;
  shadeUntil: number;
  shaded: boolean;
  pulse: 'still' | 'tell' | 'gust';
  tray: MothglassTray;
  keeper: MothglassKeeper;
  scatters: number;
  notice: string;
};

export function readyMothglassLot(bloomed: readonly MothglassBedId[], site: MothglassSide) {
  return mothglassBeds.filter(bed => bed.room === 'gallery' && bed.side === site).every(bed => bloomed.includes(bed.id));
}

export const mothglassLotName = (side: MothglassSide) => side === 'west' ? 'dyers’ lot' : 'orchard lot';
export const mothglassExposed = (supply: MothglassSupply) => supply === 'refill' ? 'west' : 'east';

export function createMothglass(supply: MothglassSupply, saved?: MothglassCheckpoint): MothglassState {
  const phase = saved?.phase ?? 'nursery';
  const room = phase === 'nursery' ? 'nursery' : 'gallery', site = saved?.site ?? null;
  const keeper = { ...mothglassLayout.guide[room], job: 'idle' as const, until: 0, yaw: -.6 };
  const tray: MothglassTray = site ? { ...(phase === 'clear' ? mothglassLayout.desk : mothglassLayout.harvest[site]),
    kind: phase === 'clear' ? 'filed' : 'ready', site, owner: null }
    : { ...mothglassLayout.desk, kind: 'empty', site: null, owner: null };
  return { phase, tick: 0, since: 0, supply, ports: { nursery: 'west', gallery: 'west' },
    tones: { nursery: 'amber', gallery: 'blue' }, bloomed: saved?.bloomed ?? [],
    moth: { ...mothglassLayout.roost[room], yaw: 0, mode: 'perch', target: null, fed: 0 },
    shadeUntil: 0, shaded: false, pulse: 'still', tray, keeper, scatters: 0, notice: '' };
}

export function mothglassProgress(state: MothglassState): MothglassCheckpoint {
  return { phase: state.phase, bloomed: state.bloomed, site: state.tray.site };
}

export function mothglassBeamTarget(state: MothglassState) {
  if (state.phase === 'return' || state.phase === 'clear') return undefined;
  const room = state.phase;
  return mothglassBeds.find(bed => bed.room === room && bed.side === state.ports[room] &&
    (room === 'nursery' || bed.tone === state.tones[room]));
}

export function mothglassFeeds(state: MothglassState, target: MothglassBedId | null) {
  const bed = mothglassBed(target);
  if (!bed || state.bloomed.includes(bed.id) || bed.tone !== state.tones[bed.room]) return false;
  return bed.room === 'nursery' || bed.tone === 'blue' || state.bloomed.includes(bed.side === 'west' ? 'west-near' : 'east-near');
}
