import type { Point, Position } from '../../free-roam/sim/types';
import type { HollowCheckpoint } from './hollowCheckpoint';
import { hollowLayout, type HollowPhase, type HollowSide, type HollowSupply } from './hollowLayout';

export type HollowKitePhase = 'roost' | 'listening' | 'chase' | 'approach' | 'feeding' | 'returning';
export type HollowKite = Position & { phase: HollowKitePhase; target: Point | null; heading: number };
export type HollowStockKind = 'rack' | 'carried' | 'catch' | 'bed' | 'mature' | 'proof' | 'delivered';
export type HollowStock = Point & { kind: HollowStockKind; carrier: string | null; wrap: 'available' | 'fitted' | 'used' };
export type HollowHelper = Position & { side: HollowSide; heading: number };
export type HollowBellState = {
  phase: HollowPhase; supply: HollowSupply; tick: number;
  samples: Readonly<Record<HollowSide, boolean>>; shutters: Readonly<Record<HollowSide, { dimUntil: number }>>;
  route: HollowSide | null; pair: HollowSide | null; outcome: HollowSupply | null; stock: HollowStock; kite: HollowKite;
  crossing: { side: HollowSide; listenUntil: number; dangerous: boolean; shielded?: boolean } | null;
  helper: HollowHelper | null; until: number; visits: 0 | 1 | 2; distractedUntil: number; drops: number; notice: string;
  bell: { side: HollowSide; at: number } | null; checkpoint?: HollowCheckpoint;
};

export function hollowArrival(state: HollowBellState): Position {
  if (state.phase === 'pair' && state.route) return { ...hollowLayout.pairSpawn[state.route], y: 0 };
  if (state.phase === 'return' && state.pair) return { x: hollowLayout.beds[state.pair].x, z: hollowLayout.beds[state.pair].z + 1.7, y: 0 };
  return { ...hollowLayout.spawn, y: 0 };
}

export function createHollowBell(supply: HollowSupply, checkpoint?: HollowCheckpoint): HollowBellState {
  const phase = checkpoint?.phase ?? 'survey';
  const route = checkpoint && checkpoint.phase !== 'carry' ? checkpoint.route : null;
  const paired = checkpoint?.phase === 'return' || checkpoint?.phase === 'clear' ? checkpoint : null;
  const kind: HollowStockKind = phase === 'clear' ? 'delivered' : phase === 'return' ? 'mature' : phase === 'pair' ? 'catch' : 'rack';
  const anchor = phase === 'clear' ? hollowLayout.returnDesk : paired ? hollowLayout.beds[paired.pair]
    : route ? hollowLayout.catches[route] : hollowLayout.stock;
  return { phase, supply, tick: 0, route, pair: paired?.pair ?? null, outcome: paired?.outcome ?? null,
    samples: { west: phase !== 'survey', east: phase !== 'survey' }, shutters: { west: { dimUntil: 0 }, east: { dimUntil: 0 } },
    stock: { ...anchor, kind, carrier: null, wrap: supply === 'nursery' ? 'available' : 'used' },
    kite: { ...hollowLayout.kiteRoost, y: 4.2, heading: 0, phase: 'roost', target: null },
    crossing: null, helper: null, until: 0, visits: paired ? 2 : 0, distractedUntil: 0, drops: 0, bell: null, checkpoint,
    notice: phase === 'survey' ? 'Listen to both side resonators before carrying the stock.'
      : phase === 'carry' ? 'Both echoes are logged. Choose a gate and carry the stock north.'
        : phase === 'pair' ? 'The crossing is recorded. Recover the stock at the north catch stand.'
          : phase === 'return' ? 'The paired flowers are mature. Collect the lot and walk it back to the south desk.' : 'The matured lot reached the desk.' };
}

export const hollowProgress = (state: HollowBellState) => state.checkpoint;
