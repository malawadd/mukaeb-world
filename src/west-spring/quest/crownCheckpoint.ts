import { crownLanes } from '../dungeon/crownLayout';
import type { CrownProgress, CrownRecord } from '../dungeon/crownState';

export type CrownCheckpoint = CrownProgress;

function readRecord(value: unknown, index: number): CrownRecord | undefined {
  if (!value || typeof value !== 'object') return;
  const { route, lane, catches, echo, dispatchSupport, cableCatch } = value as Record<string, unknown>;
  const rail = crownLanes.find(id => id === lane);
  const count = index === 2 ? 2 : 1;
  if (!rail || (route !== 'public' && route !== 'service') || catches !== count ||
    typeof echo !== 'boolean' || typeof dispatchSupport !== 'boolean') return;
  if (cableCatch !== undefined && (cableCatch !== true || index !== 1 || !echo || !dispatchSupport)) return;
  return { route, lane: rail, catches: count, echo, dispatchSupport, ...(cableCatch ? { cableCatch: true } : {}) };
}

export function readCrownCheckpoint(value: unknown): CrownCheckpoint | undefined {
  if (!value || typeof value !== 'object') return;
  const { solved, records: saved, outcome } = value as Record<string, unknown>;
  if ((solved !== 0 && solved !== 1 && solved !== 2 && solved !== 3) || !Array.isArray(saved) || saved.length !== solved) return;
  const records: CrownRecord[] = [];
  for (let index = 0; index < saved.length; index++) {
    const record = readRecord(saved[index], index);
    if (!record) return;
    records.push(record);
  }
  const expected = solved === 3 ? records[2].route : null;
  if (expected !== outcome) return;
  return { solved, records, outcome: expected };
}

export function advanceCrownCheckpoint(current: CrownCheckpoint | undefined, next: CrownCheckpoint) {
  if (current && next.solved <= current.solved) return current;
  const valid = readCrownCheckpoint(next);
  if (!valid) return current;
  if (current && current.records.some((record, index) => {
    const compared = valid.records[index];
    return record.route !== compared.route || record.lane !== compared.lane || record.catches !== compared.catches ||
      record.echo !== compared.echo || record.dispatchSupport !== compared.dispatchSupport || record.cableCatch !== compared.cableCatch;
  })) return current;
  return valid;
}
