import { gorgeShelves } from '../dungeon/gorgeLayout';
import type { GorgeProgress } from '../dungeon/gorgeState';

export const gorgePhases = ['survey', 'crossing', 'rescue', 'return', 'clear'] as const;

export type GorgeCheckpoint = GorgeProgress;

export function readGorgeCheckpoint(value: unknown): GorgeCheckpoint | undefined {
  if (!value || typeof value !== 'object') return;
  const { phase, surveyed, route, rider, record, drops, outcome, loadedDrops, recordAtDesk,
    riderCatch, recordCatch, returnLine, rigFreight, rigProved, riderReceived } = value as Record<string, unknown>;
  const stage = gorgePhases.find(entry => entry === phase);
  if (!stage || typeof surveyed !== 'boolean' || typeof record !== 'boolean' || typeof drops !== 'number' ||
    !Number.isSafeInteger(drops) || drops < 0 || (route !== null && route !== 'windward' && route !== 'saddle') ||
    (rider !== 'waiting' && rider !== 'secured' && rider !== 'home')) return;
  if (stage === 'clear') {
    if (rider !== 'home' || !route || (outcome !== 'express' && outcome !== 'refuge' && outcome !== 'cable')) return;
  } else if (outcome !== null || rider === 'home') return;
  if (stage === 'return' && (rider !== 'secured' || !route)) return;
  if (loadedDrops !== undefined && (typeof loadedDrops !== 'number' || !Number.isSafeInteger(loadedDrops) || loadedDrops < 0 || loadedDrops > drops)) return;
  if (recordAtDesk !== undefined && (typeof recordAtDesk !== 'boolean' || recordAtDesk && (!record || stage === 'survey' || stage === 'crossing'))) return;
  const caughtRiderAt = gorgeShelves.find(([id]) => id === riderCatch)?.[0];
  const caughtRecordAt = gorgeShelves.find(([id]) => id === recordCatch)?.[0];
  if (riderCatch !== undefined && (!caughtRiderAt || stage !== 'return' || !loadedDrops)) return;
  if (recordCatch !== undefined && (!caughtRecordAt || !record || recordAtDesk || !drops || (stage !== 'return' && stage !== 'rescue'))) return;
  if (returnLine !== undefined && (returnLine !== 'catch' || (stage !== 'return' && stage !== 'clear'))) return;
  if (rigFreight !== undefined && (stage !== 'return' || (rigFreight !== 'rider' && rigFreight !== 'record' && rigFreight !== 'both'))) return;
  if (rigProved !== undefined && (rigProved !== true || (stage !== 'return' && stage !== 'clear'))) return;
  if (riderReceived !== undefined && (riderReceived !== true || stage !== 'return' || !rigProved || caughtRiderAt)) return;
  if ((rigFreight === 'rider' || rigFreight === 'both') && (riderReceived || caughtRiderAt)) return;
  if ((rigFreight === 'record' || rigFreight === 'both') && (!record || recordAtDesk || caughtRecordAt)) return;
  if (outcome === 'cable' && (!rigProved || !recordAtDesk)) return;
  return { phase: stage, surveyed, route, rider, record, drops, loadedDrops: loadedDrops ?? 0, recordAtDesk: recordAtDesk ?? false,
    riderCatch: caughtRiderAt, recordCatch: caughtRecordAt, outcome: outcome as GorgeCheckpoint['outcome'],
    returnLine, rigFreight, rigProved, riderReceived } as GorgeCheckpoint;
}

export function advanceGorgeCheckpoint(current: GorgeCheckpoint | undefined, next: GorgeCheckpoint) {
  if (!current) return next;
  const progress = gorgePhases.indexOf(next.phase) - gorgePhases.indexOf(current.phase);
  if (progress < 0 || current.phase === 'clear') return current;
  if (progress > 0 || next.route !== current.route || next.surveyed !== current.surveyed || next.rider !== current.rider ||
    next.record !== current.record || next.recordAtDesk !== current.recordAtDesk || next.drops !== current.drops ||
    next.riderCatch !== current.riderCatch || next.recordCatch !== current.recordCatch || next.returnLine !== current.returnLine ||
    next.rigFreight !== current.rigFreight || next.rigProved !== current.rigProved || next.riderReceived !== current.riderReceived ||
    (next.loadedDrops ?? 0) > (current.loadedDrops ?? 0)) return next;
  return current;
}
