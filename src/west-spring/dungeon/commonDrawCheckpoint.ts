import { commonDrawQuota as quota, type CommonDrawOutlet, type CommonDrawPhase } from './commonDrawLayout';

export type CommonDrawDelivered = Readonly<Record<CommonDrawOutlet, number>>;
export type CommonDrawCheckpoint = { phase: Exclude<CommonDrawPhase, 'prime'>; delivered: CommonDrawDelivered };

export function readCommonDrawCheckpoint(value: unknown): CommonDrawCheckpoint | undefined {
  if (!value || typeof value !== 'object') return;
  const { phase, delivered } = value as Record<string, unknown>;
  if (!delivered || typeof delivered !== 'object') return;
  const { cistern, trough, beds, proof } = delivered as Record<string, unknown>;
  if (cistern !== quota.cistern || (trough !== 0 && trough !== quota.trough) || typeof proof !== 'number') return;
  if (phase === 'shares' && beds === 0 && proof === 0) return { phase, delivered: { cistern, trough, beds, proof } };
  if (trough !== quota.trough || beds !== quota.beds) return;
  if (phase === 'weir' && proof === 0) return { phase, delivered: { cistern, trough, beds, proof } };
  if ((phase === 'return' || phase === 'clear') && Number.isInteger(proof) && proof >= quota.proof && proof <= 10) {
    return { phase, delivered: { cistern, trough, beds, proof } };
  }
}

const order = (point: CommonDrawCheckpoint) => point.phase === 'shares' ? (point.delivered.trough ? 2 : 1)
  : point.phase === 'weir' ? 3 : point.phase === 'return' ? 4 : 5;

export function advanceCommonDrawCheckpoint(current: CommonDrawCheckpoint | undefined, next: CommonDrawCheckpoint): CommonDrawCheckpoint {
  if (!current) return next;
  if (order(next) <= order(current) || next.delivered.proof < current.delivered.proof) return current;
  return next;
}
