import type { HollowPhase, HollowSide, HollowSupply } from './hollowLayout';

export type HollowCheckpoint = { phase: 'carry' } | { phase: 'pair'; route: HollowSide } | {
  phase: 'return' | 'clear'; route: HollowSide; pair: HollowSide; outcome: HollowSupply;
};

const ranks: Record<HollowPhase, number> = { survey: 0, carry: 1, pair: 2, return: 3, clear: 4 };

export function readHollowCheckpoint(value: unknown): HollowCheckpoint | undefined {
  if (!value || typeof value !== 'object') return;
  const { phase, route, pair, outcome } = value as Record<string, unknown>;
  if (phase === 'carry') return { phase };
  if (route !== 'west' && route !== 'east') return;
  if (phase === 'pair') return { phase, route };
  if ((phase === 'return' || phase === 'clear') && (pair === 'west' || pair === 'east') && (outcome === 'nursery' || outcome === 'growers')) {
    return { phase, route, pair, outcome };
  }
}

export function advanceHollowCheckpoint(current: HollowCheckpoint | undefined, next: HollowCheckpoint): HollowCheckpoint {
  if (!current) return next;
  if (ranks[next.phase] <= ranks[current.phase]) return current;
  if (current.phase !== 'carry' && (next.phase === 'carry' || next.route !== current.route)) return current;
  if (current.phase === 'return' && (next.phase !== 'clear' || next.pair !== current.pair || next.outcome !== current.outcome)) return current;
  return next;
}
