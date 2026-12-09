import type { Point, Position } from '../../free-roam/sim/types';
import type { ThreadglassCheckpoint } from './threadglassCheckpoint';
import { threadglassLayout as at, threadglassRoutes, type ThreadglassBeat, type ThreadglassMode, type ThreadglassPhase,
  type ThreadglassPlate, type ThreadglassReader, type ThreadglassSupply } from './threadglassLayout';

export type ThreadglassSample = Point & { at: number; knot?: boolean };
export type ThreadglassKnotHold = { plate: ThreadglassPlate; phase: 'waiting' | 'working'; until: number };
export type ThreadglassTrace = {
  mode: ThreadglassMode; status: 'armed' | 'recording' | 'recorded' | 'playing' | 'failed'; owner: string | null;
  samples: readonly ThreadglassSample[]; started: number; clock: number; index: number; pauseUntil: number; endUntil: number;
  reachedFinal: boolean; reusable: boolean; latchHold: ThreadglassKnotHold | null;
};
export type ThreadglassWarden = Position & { heading: number; phase: 'idle' | 'approach' | 'replay' | 'returning'; target: Point | null };
export type ThreadglassHelper = Position & { heading: number; plate: ThreadglassPlate; leg: number; ready: boolean };
export type ThreadglassFolio = Point & { kind: 'locked' | 'ready' | 'carried' | 'delivered'; carrier: string | null };
export type ThreadglassState = {
  phase: ThreadglassPhase; supply: ThreadglassSupply; tick: number; beat: ThreadglassBeat; mode: ThreadglassMode;
  readers: Readonly<Record<ThreadglassReader, boolean>>; prefix: number; retained: number; activePlate: ThreadglassPlate | null;
  trace: ThreadglassTrace; warden: ThreadglassWarden; helper: ThreadglassHelper | null; folio: ThreadglassFolio;
  resin: 'available' | 'ready' | 'used' | 'none'; checkpoint?: ThreadglassCheckpoint;
  faults: number; notice: string;
};

export const threadglassCapacity = (supply: ThreadglassSupply) => supply === 'felt' ? 1320 : 960;
export const threadglassPlan = (state: ThreadglassState) => threadglassRoutes[state.beat];
export const threadglassNextPlate = (state: ThreadglassState) => threadglassPlan(state)[state.prefix] ?? null;
export const threadglassFinalPlate = (state: ThreadglassState) => threadglassPlan(state).at(-1) ?? null;

export function emptyThreadglassTrace(mode: ThreadglassMode): ThreadglassTrace {
  return { mode, status: 'armed', owner: null, samples: [], started: 0, clock: 0, index: 0, pauseUntil: 0, endUntil: 0,
    reachedFinal: false, reusable: false, latchHold: null };
}

export function createThreadglass(supply: ThreadglassSupply, checkpoint?: ThreadglassCheckpoint): ThreadglassState {
  const phase = checkpoint?.phase ?? 'survey', beat = checkpoint?.beat ?? 0;
  const retained = supply === 'resin' && checkpoint?.phase === 'archive' ? checkpoint.retained ?? 0 : 0;
  const mode = 'line';
  return { phase, supply, tick: 0, beat, mode, readers: { west: phase !== 'survey', east: phase !== 'survey' },
    prefix: retained, retained, activePlate: null, trace: emptyThreadglassTrace(mode),
    warden: { ...at.wardenHome, y: 0, heading: Math.PI, phase: 'idle', target: null }, helper: null,
    folio: { ...(phase === 'clear' ? at.worktable : at.folio), kind: phase === 'clear' ? 'delivered' : phase === 'return' ? 'ready' : 'locked', carrier: null },
    resin: supply === 'felt' ? 'none' : checkpoint?.resinUsed ? 'used' : 'available', checkpoint, faults: 0,
    notice: phase === 'survey' ? 'Read both fabric strips to reveal the first imprint.'
      : phase === 'archive' ? 'Read the next plate order, then start a fresh trail at the recording ring.'
        : phase === 'return' ? 'The three seals released the folio. Carry it to the south worktable.' : 'The folio reached the south worktable.' };
}

export function threadglassArrival(state: ThreadglassState): Position {
  return { ...(state.phase === 'return' ? { ...at.folio, z: at.folio.z + 1.5 } : at.spawn), y: 0 };
}

export const threadglassProgress = (state: ThreadglassState) => state.checkpoint;
