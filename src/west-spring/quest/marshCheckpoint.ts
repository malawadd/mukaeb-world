import type { MarshProgress } from '../dungeon/marshState';

export type MarshCheckpoint = MarshProgress;

export function readMarshCheckpoint(value: unknown): MarshCheckpoint | undefined {
  if (!value || typeof value !== 'object') return;
  const { solved, intake, outcome } = value as Record<string, unknown>;
  if (solved !== 0 && solved !== 1 && solved !== 2 && solved !== 3) return;
  if (solved > 0 ? intake !== 'reed' && intake !== 'stone' : intake !== null) return;
  if (solved === 3 ? outcome !== 'nursery' && outcome !== 'growers' : outcome !== null) return;
  return { solved, intake: intake as MarshProgress['intake'], outcome: outcome as MarshProgress['outcome'] };
}

export function advanceMarshCheckpoint(current: MarshCheckpoint | undefined, next: MarshCheckpoint) {
  if (!next.solved || current && (next.solved <= current.solved || current.intake !== next.intake)) return current;
  return readMarshCheckpoint(next) ?? current;
}
