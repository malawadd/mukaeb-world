import type { LoomGrade, LoomProgress } from '../dungeon/loomLayout';

export const loomPhases = ['proof', 'lift', 'batch', 'inspect', 'clear'] as const;
export type LoomCheckpoint = LoomProgress;

export function readLoomCheckpoint(value: unknown): LoomCheckpoint | undefined {
  if (!value || typeof value !== 'object') return;
  const { phase, marks, grade, fouls, spareUsed } = value as Record<string, unknown>;
  const step = loomPhases.find(name => name === phase);
  if (!step || !marks || typeof marks !== 'object' || typeof fouls !== 'number' || !Number.isSafeInteger(fouls) || fouls < 0) return;
  if (spareUsed !== undefined && typeof spareUsed !== 'boolean') return;
  const { amber, blue } = marks as Record<string, unknown>;
  if (typeof amber !== 'boolean' || typeof blue !== 'boolean') return;
  if ((step === 'proof' || step === 'lift') && (amber || blue)) return;
  if (step === 'clear') {
    if (grade !== (amber && blue ? 'paired' : amber || blue ? 'repair' : null) || grade === null) return;
  } else if (grade !== null) return;
  if (step === 'inspect' && !amber && !blue) return;
  return { phase: step, marks: { amber, blue }, grade: grade as LoomGrade | null, fouls, spareUsed: !!spareUsed };
}

export function advanceLoomCheckpoint(current: LoomCheckpoint | undefined, next: LoomCheckpoint) {
  if (!current) return next;
  if (current.spareUsed && !next.spareUsed) next = { ...next, spareUsed: true };
  const difference = loomPhases.indexOf(next.phase) - loomPhases.indexOf(current.phase);
  if (difference > 0) return next;
  if (current.phase === 'inspect' && next.phase === 'batch' && next.fouls >= current.fouls &&
    (!current.marks.amber || next.marks.amber) && (!current.marks.blue || next.marks.blue)) return next;
  if (difference < 0 || current.phase === 'clear') return current;
  const newImprint = next.marks.amber && !current.marks.amber || next.marks.blue && !current.marks.blue;
  return newImprint || next.fouls > current.fouls || next.spareUsed && !current.spareUsed ? next : current;
}
