import type { Position } from '../../free-roam/sim/types';
import { crownCompanionRail, crownDefaultRail, crownLayout, type CrownCycle, type CrownLane, type CrownPhase, type CrownRoute } from './crownLayout';

export type CrownOptions = { dispatch?: 'refuge' | 'express' | 'cable' };
export type CrownBallast = Position & { id: string; material: 'stone' | 'ceramic' | 'cable cradle'; mass: number;
  status: 'rack' | 'loose' | 'carried' | 'chocked' | 'tethered' | 'caught'; owner: string | null; lane: CrownLane | null;
  velocity: number; outlet: CrownRoute | null; capturedTick: number | null; cableReleasedTick?: number };
export type CrownBoss = Position & { yaw: number; mode: 'patrol' | 'brace' | 'push' | 'reset' };
export type CrownThreat = { from: Position; to: Position; width: number; lane: CrownLane; outlet: CrownRoute; echo: boolean };
export type CrownHelper = Position & { id: string; yaw: number; job: 'gate' | 'signal'; busy: boolean;
  lane: CrownLane | null; route: CrownRoute | null; readyAt: number };
export type CrownRecord = { route: CrownRoute; lane: CrownLane; catches: number; echo: boolean; dispatchSupport: boolean; cableCatch?: true };
export type CrownProgress = { solved: 0 | 1 | 2 | 3; records: readonly CrownRecord[]; outcome: CrownRoute | null };
export type CrownPlan = { route: CrownRoute; lane: CrownLane; started: number; second: CrownLane;
  struck: readonly string[]; echo: boolean; echoBraced: boolean };
export type CrownState = CrownProgress & {
  options: CrownOptions;
  cycle: CrownCycle;
  phase: CrownPhase;
  tick: number;
  until: number;
  gate: CrownRoute | null;
  tilt: number;
  threat: CrownThreat | null;
  threats: readonly CrownThreat[];
  plan: CrownPlan | null;
  ballast: readonly CrownBallast[];
  boss: CrownBoss;
  helpers: readonly CrownHelper[];
  hits: readonly string[];
  impulses: Readonly<Record<string, { x: number; z: number }>>;
  lastAttempt: 'waiting' | 'solved' | 'missed';
  attempts: number;
  notice: string;
};

export const crownPreferred = (options: CrownOptions): CrownRoute => options.dispatch === 'express' ? 'service' : 'public';

export function crownCableRelay(state: CrownProgress): CrownLane | null {
  const record = state.records[1];
  return state.solved === 2 && record?.cableCatch ? crownCompanionRail(record.lane) : null;
}

export function crownRecommendedRail(state: CrownState): CrownLane {
  return state.cycle === 2 && state.options.dispatch === 'cable' && crownCableRelay(state) === 'middle' ? 'low' : crownDefaultRail(state.cycle);
}

export function crownRack(options: CrownOptions = {}, progress?: CrownProgress): readonly CrownBallast[] {
  const rack: CrownBallast[] = crownLayout.rack.map((at, index) => ({ ...at, id: ['ashlar', 'clay', 'lintel'][index],
    material: index === 1 ? 'ceramic' : 'stone', mass: [1.38, .86, 1.53][index],
    status: 'rack', owner: null, lane: null, outlet: null, capturedTick: null, velocity: 0 }));
  if (options.dispatch !== 'cable') return rack;
  const lane = progress ? crownCableRelay(progress) : null;
  const at = lane ? { x: 0, y: 0, z: crownLayout.rows[lane] } : crownLayout.cableRack;
  return [...rack, { ...at, id: 'wicker-cradle', material: 'cable cradle', mass: 1.16, status: lane ? 'loose' : 'rack',
    owner: null, lane, outlet: null, capturedTick: null, velocity: 0 }];
}

export function createCrown(options: CrownOptions = {}, progress?: CrownProgress): CrownState {
  const solved = progress?.solved ?? 0;
  const phase = solved === 3 ? 'clear' : 'rig';
  return { options, solved, records: progress?.records ?? [], outcome: progress?.outcome ?? null,
    phase, tick: 0, cycle: Math.min(2, solved) as CrownCycle, until: 0, gate: null, tilt: 0, threat: null, threats: [], plan: null,
    ballast: crownRack(options, progress), boss: { ...(phase === 'clear' ? crownLayout.bossRest : crownLayout.bossHome), yaw: 0, mode: 'patrol' },
    helpers: [{ ...crownLayout.wheel, id: 'jun', yaw: Math.PI / 3, job: 'gate', busy: false, lane: null, route: null, readyAt: 0 },
      { ...crownLayout.panels.low, id: 'safi', yaw: -Math.PI / 2, job: 'signal', busy: false, lane: null, route: null, readyAt: 0 }],
    hits: [], impulses: {}, lastAttempt: 'waiting', attempts: 0, notice: '' };
}

export function crownProgress(state: CrownState): CrownProgress {
  return { solved: state.solved, records: state.records, outcome: state.outcome };
}

export function crownChange(state: CrownState, id: string, change: (ballast: CrownBallast) => CrownBallast): CrownState {
  return { ...state, ballast: state.ballast.map(ballast => ballast.id === id ? change(ballast) : ballast) };
}
