import type { Point, Position } from '../../free-roam/sim/types';

export type CommonDrawPhase = 'prime' | 'shares' | 'weir' | 'return' | 'clear';
export type CommonDrawSupply = 'public' | 'market';
export type CommonDrawWaterPhase = 'prime' | 'shares' | 'weir';
export type CommonDrawActor = Position & { id: string; run: boolean; interact: boolean; attack: boolean; cast?: boolean; yaw?: number };
export type CommonDrawGuide = { objective: string; detail: string; prompt: string | null; attack?: string; tool?: string; notice: string; warning: boolean };
export type CommonDrawValves = {
  prime: 'runoff' | 'cistern';
  first: 'trough' | 'link';
  second: 'spill' | 'beds';
  head: 'ram' | 'ledge';
  tail: 'tailrace' | 'proof';
};
export type CommonDrawValve = keyof CommonDrawValves;
export type CommonDrawOutlet = 'cistern' | 'trough' | 'beds' | 'proof';

export const commonDrawLayout = {
  spawn: { x: 0, z: 14 }, ledgerDesk: { x: 0, z: 12.7 },
  arrivals: { prime: { x: 0, z: 14 }, shares: { x: 0, z: 3.35 }, weir: { x: 0, z: -8.35 }, return: { x: 3.3, z: -20.3 }, clear: { x: 0, z: 13.8 } },
  charges: { prime: { x: -6, z: 12 }, shares: { x: -6, z: 2.3 }, weir: { x: -6, z: -9.5 } },
  valves: { prime: { x: 0, z: 9 }, first: { x: -1, z: 0 }, second: { x: 4, z: -2 }, head: { x: -1, z: -11 }, tail: { x: 4, z: -17 } },
  outlets: { runoff: { x: -6, z: 7 }, cistern: { x: 5, z: 7 }, trough: { x: -6, z: -2 }, beds: { x: 7, z: -5 }, spill: { x: 8, z: 1 }, proof: { x: 6, z: -20 }, tailrace: { x: 9, z: -15 } },
  ramCrossing: { x: -1, z: -16 }, ledgeIn: { x: -7, z: -14 }, ledgeOut: { x: -7, z: -18.6 },
  ledger: { x: 5, z: -21 },
  walls: { prime: 5, shares: -6.5, halfDepth: .36, opening: 2.2 }, bounds: { x: 13, far: -23, near: 16 },
} as const;

const at = commonDrawLayout;
export const commonDrawChannels = {
  primeApproach: [at.charges.prime, at.valves.prime],
  cistern: [at.valves.prime, at.outlets.cistern], runoff: [at.valves.prime, at.outlets.runoff],
  shareApproach: [at.charges.shares, at.valves.first],
  trough: [at.valves.first, at.outlets.trough], link: [at.valves.first, at.valves.second],
  beds: [at.valves.second, at.outlets.beds], spill: [at.valves.second, at.outlets.spill],
  weirApproach: [at.charges.weir, at.valves.head],
  ramApproach: [at.valves.head, at.ramCrossing], ramExit: [at.ramCrossing, at.valves.tail],
  ledgeApproach: [at.valves.head, at.ledgeIn], ledgeTraverse: [at.ledgeIn, at.ledgeOut], ledgeExit: [at.ledgeOut, at.valves.tail],
  proof: [at.valves.tail, at.outlets.proof], tailrace: [at.valves.tail, at.outlets.tailrace],
} as const;
export type CommonDrawChannel = keyof typeof commonDrawChannels;
export const commonDrawPhaseValves = { prime: ['prime'], shares: ['first', 'second'], weir: ['head', 'tail'] } as const;
export const commonDrawCharge = { prime: 6, shares: 5, weir: 10 } as const;
export const commonDrawQuota = { cistern: 5, trough: 5, beds: 5, proof: 8 } as const;

export function commonDrawBlocked(phase: CommonDrawPhase, point: Point, radius = 0) {
  if (Math.abs(point.x) + radius > at.bounds.x || point.z - radius < at.bounds.far || point.z + radius > at.bounds.near) return true;
  const opening = Math.abs(point.x) + radius <= at.walls.opening;
  if (Math.abs(point.z - at.walls.prime) < at.walls.halfDepth + radius) return phase === 'prime' || !opening;
  if (Math.abs(point.z - at.walls.shares) < at.walls.halfDepth + radius) return phase === 'prime' || phase === 'shares' || !opening;
  return false;
}

export const commonDrawDistance = (one: Point, two: Point) => Math.hypot(one.x - two.x, one.z - two.z);
export const commonDrawNear = (actor: Position, point: Point, reach = 1.9) => Math.abs(actor.y) < 1.3 && commonDrawDistance(actor, point) <= reach;
