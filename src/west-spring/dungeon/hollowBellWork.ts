import { hollowBedDim, hollowShade, ringHollowKite } from './hollowBellAnimal';
import type { HollowBellState, HollowStockKind } from './hollowBellState';
import { hollowDistance, hollowLayout as at, hollowNear, hollowOther, hollowSideName, hollowSides, type HollowActor, type HollowSide } from './hollowLayout';

export const hollowStockName = (state: HollowBellState) => state.supply === 'nursery' ? 'nursery seed-lantern' : 'clean starter tray';
const nearbySide = (actor: HollowActor, points: typeof at.samples | typeof at.shutters | typeof at.beds | typeof at.bells, reach = 1.85) =>
  hollowSides.find(side => hollowNear(actor, points[side], reach));

type Operation = { action: 'listen' | 'seat' | 'shade'; side: HollowSide; label: string }
  | { action: 'take' | 'wrap' | 'lift' | 'deliver'; label: string };

export function hollowOperation(state: HollowBellState, actor: HollowActor): Operation | undefined {
  if (state.phase === 'survey') {
    const side = nearbySide(actor, at.samples);
    if (side && !state.samples[side]) return { action: 'listen', side, label: `Listen at the ${side} resonator` };
    return;
  }
  const stock = state.stock;
  if ((stock.kind === 'rack' || stock.kind === 'catch' || stock.kind === 'mature') && hollowNear(actor, stock)) {
    const detail = stock.kind === 'catch' ? 'Recover the stock' : stock.kind === 'mature' ? 'Collect the matured lot' : `Take the ${hollowStockName(state)}`;
    return { action: 'take', label: detail };
  }
  if (stock.carrier === actor.id && stock.kind === 'proof' && hollowNear(actor, at.returnDesk)) {
    return { action: 'deliver', label: 'Set the matured lot on the desk' };
  }
  if (state.phase === 'carry' && stock.carrier === actor.id && stock.wrap === 'available' && hollowNear(actor, at.stock)) {
    return { action: 'wrap', label: 'Fit the nursery reed wrap' };
  }
  if (state.phase === 'pair' && stock.carrier === actor.id) {
    const side = nearbySide(actor, at.beds);
    if (side) return { action: 'seat', side, label: `Set stock at the ${side} bed` };
  }
  if (state.phase === 'pair' && stock.kind === 'bed' && state.kite.phase === 'roost' && hollowNear(actor, stock)) {
    return { action: 'lift', label: 'Lift the stock and change the pair' };
  }
  if (state.phase === 'carry' || state.phase === 'pair') {
    const side = nearbySide(actor, at.shutters);
    if (side) return { action: 'shade', side, label: hollowShade(state, side) ? `Open the ${side} shutter` : `Shade the ${side} shutter` };
  }
}

function shade(state: HollowBellState, side: HollowSide, dimUntil: number) {
  return { ...state, shutters: { ...state.shutters, [side]: { dimUntil } } };
}

function workHollowStation(state: HollowBellState, actor: HollowActor, op: Operation): HollowBellState {
  switch (op.action) {
    case 'listen': {
      const samples = { ...state.samples, [op.side]: true };
      const notice = op.side === 'west' ? 'West echoes low. The covered gate muffles walking footsteps.'
        : 'East echoes sharp. The open gate needs a shaded shutter or its short hush.';
      if (samples.east && samples.west) return { ...state, samples, phase: 'carry', checkpoint: { phase: 'carry' }, notice };
      return { ...state, samples, notice };
    }
    case 'take': {
      const kind: HollowStockKind = state.stock.kind === 'mature' ? 'proof' : 'carried';
      const notice = kind === 'proof' ? 'Proof secured. Carry the matured lot to the south desk.'
        : state.phase === 'pair' ? 'Choose either bed. Set the stock in its cradle with E.'
          : state.stock.kind === 'catch' ? 'Stock recovered. Walk south of the gate, then carry it through on a covered or shaded line.'
            : `The ${hollowStockName(state)} is aboard. West muffles a walk. East is quiet in shade or during its hush.`;
      return { ...state, stock: { ...state.stock, x: actor.x, z: actor.z, kind, carrier: actor.id }, notice };
    }
    case 'wrap': return { ...state, stock: { ...state.stock, wrap: 'fitted' }, notice: 'The reed wrap can save the stock through one startled pass.' };
    case 'seat':
      return { ...state, pair: op.side, visits: 0, stock: { ...state.stock, ...at.beds[op.side], kind: 'bed', carrier: null },
        notice: `The seeded bed is ${op.side}. Shade the glass and ring the ${op.side} bell to start its paired pass.` };
    case 'lift':
      return { ...state, pair: null, visits: 0, stock: { ...state.stock, kind: 'carried', carrier: actor.id, x: actor.x, z: actor.z },
        notice: 'The stock can go in either cradle.' };
    case 'shade': {
      const dimmed = hollowShade(state, op.side);
      return { ...shade(state, op.side, dimmed ? 0 : state.tick + 780),
        notice: dimmed ? `The ${op.side} glass is bright again.` : `The ${op.side} glass is shaded for thirteen seconds.` };
    }
    case 'deliver': {
      const { route, pair, outcome } = state;
      if (!route || !pair || !outcome) return state;
      return { ...state, phase: 'clear', stock: { ...state.stock, ...at.returnDesk, kind: 'delivered', carrier: null },
        checkpoint: { phase: 'clear', route, pair, outcome }, notice: 'The matured lot and its paired-bed proof reached the desk.' };
    }
  }
}

export function hollowBellAt(state: HollowBellState, actor: HollowActor) {
  if (state.phase === 'carry' && state.tick >= state.distractedUntil) return nearbySide(actor, at.bells, 2);
  if (state.phase === 'pair' && state.stock.kind === 'bed' && state.kite.phase === 'roost') return nearbySide(actor, at.bells, 2);
}

export function hollowHelpSide(state: HollowBellState, actor: HollowActor) {
  if (state.helper) return;
  if (state.phase === 'carry' && hollowNear(actor, at.gates.east, 4.8) && !hollowShade(state, 'east')) return 'east';
  if (state.phase === 'pair' && state.pair && actor.z < 0) {
    if (!hollowBedDim(state, state.pair)) return state.pair;
    if (!hollowBedDim(state, hollowOther(state.pair))) return hollowOther(state.pair);
  }
}

function moveHelper(state: HollowBellState): HollowBellState {
  const helper = state.helper;
  if (!helper) return state;
  const target = at.shutters[helper.side], distance = hollowDistance(helper, target);
  if (distance <= .13) return { ...shade(state, helper.side, Math.max(state.shutters[helper.side].dimUntil, state.tick + 650)), helper: null,
    notice: `The shutter tender shaded the ${helper.side} glass.` };
  const dx = target.x - helper.x, dz = target.z - helper.z, step = Math.min(1, .12 / distance);
  return { ...state, helper: { ...helper, x: helper.x + dx * step, z: helper.z + dz * step, heading: Math.atan2(dx, dz) } };
}

export function workHollowBell(previous: HollowBellState, party: readonly HollowActor[]) {
  let state = moveHelper(previous);
  const used = new Set<string>();
  for (const actor of party) {
    const op = actor.interact ? hollowOperation(state, actor) : undefined;
    if (op) {
      const id = 'side' in op ? `${op.action}-${op.side}` : op.action;
      if (!used.has(id)) {
        state = workHollowStation(state, actor, op);
        used.add(id);
      }
    }
    if (actor.cast && party.length === 1) {
      const side = hollowHelpSide(state, actor);
      if (side) state = { ...state, helper: { ...at.pairSpawn[side], y: 0, side, heading: Math.PI },
        notice: `The shutter tender is walking to the ${side} glass.` };
    }
    const bell = actor.attack ? hollowBellAt(state, actor) : undefined;
    if (bell) state = ringHollowKite(state, bell);
  }
  return state;
}
