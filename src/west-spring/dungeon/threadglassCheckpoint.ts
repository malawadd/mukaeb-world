import type { ThreadglassBeat } from './threadglassLayout';

export type ThreadglassCheckpoint = { phase: 'archive'; beat: Exclude<ThreadglassBeat, 3>; resinUsed?: boolean; retained?: number }
  | { phase: 'return' | 'clear'; beat: 3; resinUsed?: boolean };

export function readThreadglassCheckpoint(value: unknown): ThreadglassCheckpoint | undefined {
  if (!value || typeof value !== 'object') return;
  const { phase, beat, resinUsed, retained } = value as Record<string, unknown>;
  if (resinUsed !== undefined && typeof resinUsed !== 'boolean') return;
  if ((phase === 'return' || phase === 'clear') && beat === 3 && retained === undefined) return { phase, beat, resinUsed };
  if (phase !== 'archive' || (beat !== 0 && beat !== 1 && beat !== 2)) return;
  if (retained !== undefined && (retained !== 1 || beat === 0 || !resinUsed)) return;
  return { phase, beat, resinUsed, retained };
}

const order = (point: ThreadglassCheckpoint) => point.phase === 'clear' ? 4 : point.beat;

export function advanceThreadglassCheckpoint(current: ThreadglassCheckpoint | undefined, next: ThreadglassCheckpoint): ThreadglassCheckpoint {
  if (!current) return next;
  if (order(next) < order(current) || (current.resinUsed && !next.resinUsed)) return current;
  if (order(next) > order(current)) return next;
  return current.phase === 'archive' && next.phase === 'archive' && next.retained && !current.retained ? next : current;
}
