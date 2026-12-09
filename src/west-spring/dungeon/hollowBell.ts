import { advanceHollowFlight, aimHollowKite, flyHollowKite, hollowGateProtected, returnHollowKite } from './hollowBellAnimal';
import type { HollowBellState } from './hollowBellState';
import { workHollowBell } from './hollowBellWork';
import { hollowDistance, hollowLayout as at, hollowSideName, hollowSides, type HollowActor, type HollowSide } from './hollowLayout';

export { createHollowBell, hollowArrival, hollowProgress } from './hollowBellState';
export { readHollowCheckpoint, advanceHollowCheckpoint } from './hollowCheckpoint';
export { hollowBellGuide } from './hollowBellGuide';
export { hollowGateBlocked, hollowLayout } from './hollowLayout';
export type { HollowPhase, HollowSide, HollowSupply, HollowActor, HollowGuide } from './hollowLayout';
export type { HollowBellState, HollowKitePhase } from './hollowBellState';
export type { HollowCheckpoint } from './hollowCheckpoint';

function crossedGate(state: HollowBellState, side: HollowSide): HollowBellState {
  return { ...state, phase: 'pair', route: side, crossing: null, checkpoint: { phase: 'pair', route: side },
    notice: `The stock made it through the ${side} gate. Choose a northern flower bed for the seed-lantern.` };
}

function startCrossing(state: HollowBellState, side: HollowSide, carrier: HollowActor): HollowBellState {
  const dangerous = !hollowGateProtected(state, side, carrier);
  const next = { ...state, crossing: { side, dangerous, listenUntil: state.tick + 58 } };
  if (!dangerous) return next;
  return { ...next, kite: aimHollowKite(state.kite, 'listening', { x: carrier.x, z: carrier.z }),
    notice: 'The Kite turned toward the gate. Walk back to shelter, shade the glass, or ring a bell to draw it off.' };
}

function gateSide(oldX: number, oldZ: number, actor: HollowActor) {
  if (oldZ <= at.wall.z || actor.z > at.wall.z) return;
  const fraction = (oldZ - at.wall.z) / (oldZ - actor.z);
  const x = oldX + fraction * (actor.x - oldX);
  return hollowSides.find(side => Math.abs(x - at.gates[side].x) <= at.wall.opening);
}

function followCarry(state: HollowBellState, previous: HollowBellState, actor: HollowActor): HollowBellState {
  const old = previous.stock.carrier === actor.id ? previous.stock : state.stock;
  const crossed = state.crossing ? undefined : gateSide(old.x, old.z, actor);
  if (crossed) state = startCrossing(state, crossed, actor);
  const crossing = state.crossing;
  if (!crossing) return state;
  if (actor.z > at.wall.z + .7) {
    return returnHollowKite({ ...state, crossing: null }, 'The stock is back under cover. Try the same gate or the other approach.');
  }
  if (crossing.shielded || hollowGateProtected(state, crossing.side, actor)) {
    let quiet = crossing.dangerous ? { ...state, crossing: { ...crossing, dangerous: false } } : state;
    if (crossing.dangerous && state.tick >= state.distractedUntil) quiet = returnHollowKite(quiet, 'The Kite lost the signal. Walk the stock through.');
    if (actor.z < .55) return crossedGate(quiet, crossing.side);
    return quiet;
  }
  if (!crossing.dangerous) return startCrossing(state, crossing.side, actor);
  if (state.tick < crossing.listenUntil) return state;
  const kite = flyHollowKite(aimHollowKite(state.kite, 'chase', { x: actor.x, z: actor.z }), .22, 1.4);
  if (hollowDistance(kite, actor) > 2.15 || kite.y > 2.25) return { ...state, kite };
  if (state.stock.wrap === 'fitted') return returnHollowKite({ ...state, kite,
    crossing: { ...crossing, dangerous: false, shielded: true }, stock: { ...state.stock, wrap: 'used' } },
  'The reed wrap held the stock through the startled pass. Keep walking into the grotto.');
  return returnHollowKite({ ...state, kite, crossing: null, drops: state.drops + 1,
    stock: { ...state.stock, ...at.catches[crossing.side], kind: 'catch', carrier: null } },
  `The Kite clipped the exposed stock. Take it from the ${hollowSideName(crossing.side)} catch stand, then walk back south for another pass.`);
}

function advanceStock(state: HollowBellState, previous: HollowBellState, party: readonly HollowActor[]) {
  const { stock } = state;
  if (!stock.carrier) return state;
  const carrying = party.find(actor => actor.id === stock.carrier);
  if (!carrying) {
    const anchor = stock.kind === 'proof' && state.pair ? at.beds[state.pair] : stock;
    const kind = stock.kind === 'proof' ? 'mature' : 'catch';
    return returnHollowKite({ ...state, crossing: null, stock: { ...stock, ...anchor, carrier: null, kind } }, 'The carrier set the stock down. Pick it up to continue.');
  }
  const next = { ...state, stock: { ...stock, x: carrying.x, z: carrying.z } };
  return state.phase === 'carry' ? followCarry(next, previous, carrying) : next;
}

export function stepHollowBell(previous: HollowBellState, party: readonly HollowActor[], tick: number): HollowBellState {
  if (previous.phase === 'clear' || tick <= previous.tick) return previous;
  const ordered = party.length < 2 ? party : [...party].sort((left, right) => left.id < right.id ? -1 : left.id > right.id ? 1 : 0);
  const worked = workHollowBell({ ...previous, tick }, ordered);
  return advanceHollowFlight(advanceStock(worked, previous, ordered), ordered);
}
