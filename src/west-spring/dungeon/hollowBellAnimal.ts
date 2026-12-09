import type { Point } from '../../free-roam/sim/types';
import type { HollowBellState, HollowKite, HollowKitePhase } from './hollowBellState';
import { hollowDistance, hollowLayout, hollowOther, hollowSideName, type HollowActor, type HollowSide } from './hollowLayout';

export const hollowShade = (state: HollowBellState, side: HollowSide) => state.tick < state.shutters[side].dimUntil;
const echoCycle = 360, hushStart = 244;
export const hollowEastHush = (tick: number) => tick % echoCycle >= hushStart;
export const hollowHushChange = (tick: number) => (hollowEastHush(tick) ? echoCycle : hushStart) - tick % echoCycle;

export function hollowGateProtected(state: HollowBellState, side: HollowSide, carrier: HollowActor) {
  if (state.tick < state.distractedUntil) return true;
  if (carrier.run) return false;
  return side === 'west' || hollowShade(state, side) || hollowEastHush(state.tick);
}

export function aimHollowKite(kite: HollowKite, phase: HollowKitePhase, target: Point | null): HollowKite {
  if (!target) return { ...kite, phase, target };
  const dx = target.x - kite.x, dz = target.z - kite.z;
  return { ...kite, phase, target, heading: Math.hypot(dx, dz) > .001 ? Math.atan2(dx, dz) : kite.heading };
}

export function flyHollowKite(kite: HollowKite, speed: number, height: number) {
  const target = kite.target;
  if (!target) return kite;
  const distance = hollowDistance(kite, target), step = Math.min(1, speed / Math.max(distance, .001));
  const lift = Math.max(-.095, Math.min(.095, height - kite.y));
  return { ...kite, x: kite.x + (target.x - kite.x) * step, z: kite.z + (target.z - kite.z) * step, y: kite.y + lift };
}

export function returnHollowKite(state: HollowBellState, notice = state.notice): HollowBellState {
  return { ...state, kite: aimHollowKite(state.kite, 'returning', hollowLayout.kiteRoost), until: 0, notice };
}

export function advanceHollowReturn(state: HollowBellState): HollowBellState {
  if (state.kite.phase !== 'returning') return state;
  const kite = flyHollowKite(state.kite, .19, 4.2);
  if (hollowDistance(kite, hollowLayout.kiteRoost) > .07 || Math.abs(kite.y - 4.2) > .1) return { ...state, kite };
  return { ...state, kite: aimHollowKite(kite, 'roost', null) };
}

export function hollowBedDim(state: HollowBellState, side: HollowSide) {
  return hollowShade(state, side) || (state.supply === 'growers' && state.pair !== null && side === hollowOther(state.pair));
}

export function ringHollowKite(state: HollowBellState, side: HollowSide): HollowBellState {
  if (state.phase === 'carry') {
    return { ...state, bell: { side, at: state.tick }, distractedUntil: state.tick + 205,
      kite: aimHollowKite(state.kite, 'chase', hollowLayout.bells[side]), notice: `${hollowSideName(side)} bell drew the Kite away from the gate. Carry through while it listens.` };
  }
  if (state.phase !== 'pair' || state.stock.kind !== 'bed' || !state.pair || state.kite.phase !== 'roost') return state;
  if (side !== state.pair) {
    return { ...state, bell: { side, at: state.tick }, distractedUntil: state.tick + 132,
      kite: aimHollowKite(state.kite, 'chase', hollowLayout.bells[side]), notice: `The ${side} echo led the Kite away from the seeded bed. Let it roost and ring beside the stock.` };
  }
  return { ...state, bell: { side, at: state.tick }, visits: 0, kite: aimHollowKite(state.kite, 'listening', hollowLayout.beds[side]),
    until: state.tick + 34, notice: `The Kite heard the ${side} bell. Keep the route dim and walk outside its flight path.` };
}

export function advanceHollowFlight(state: HollowBellState, party: readonly HollowActor[]): HollowBellState {
  if (state.kite.phase === 'returning') return advanceHollowReturn(state);
  if (state.kite.phase === 'chase' && state.tick < state.distractedUntil) {
    return { ...state, kite: flyHollowKite(state.kite, .17, 3.45) };
  }
  if (state.kite.phase === 'chase' && !state.crossing) return returnHollowKite(state);
  if (state.phase !== 'pair' || !state.pair || state.kite.phase === 'roost' || state.kite.phase === 'chase') return state;
  if (state.kite.phase === 'listening') {
    if (state.tick < state.until) return state;
    return { ...state, kite: aimHollowKite(state.kite, 'approach', state.kite.target) };
  }
  const side = state.visits ? hollowOther(state.pair) : state.pair;
  const bed = hollowLayout.beds[side];
  if (party.some(actor => actor.run && hollowDistance(actor, state.kite) < 2.8)) {
    return returnHollowKite({ ...state, visits: 0 }, 'Footsteps startled the Kite. The stock is still in the bed. Let it roost before ringing again.');
  }
  const distance = hollowDistance(state.kite, bed);
  if (distance <= 3.8 && !hollowBedDim(state, side)) {
    return returnHollowKite({ ...state, visits: 0 }, `${hollowSideName(side)} glass glared back. Shade that shutter and try the pair again.`);
  }
  if (state.kite.phase === 'approach') {
    const kite = flyHollowKite(state.kite, .136, distance < 2.1 ? 1.25 : 2.6);
    if (hollowDistance(kite, bed) > .12 || kite.y > 1.6) return { ...state, kite };
    return { ...state, kite: aimHollowKite(kite, 'feeding', bed), until: state.tick + 28,
      notice: state.visits ? 'The Kite reached the receiving flowers with pollen.' : 'The Kite brushed the first flowers. Keep the receiving glass dim.' };
  }
  if (state.tick < state.until) return { ...state, kite: flyHollowKite(state.kite, .08, 1.25) };
  if (state.visits === 0) {
    return { ...state, visits: 1, kite: aimHollowKite(state.kite, 'approach', hollowLayout.beds[hollowOther(state.pair)]) };
  }
  if (!state.route) return state;
  const outcome = state.supply;
  return returnHollowKite({ ...state, phase: 'return', visits: 2, outcome,
    checkpoint: { phase: 'return', route: state.route, pair: state.pair, outcome },
    stock: { ...state.stock, ...hollowLayout.beds[state.pair], carrier: null, kind: 'mature' } },
  'Pollen reached both beds in one pass. Collect the matured lot and carry it to the south desk.');
}
