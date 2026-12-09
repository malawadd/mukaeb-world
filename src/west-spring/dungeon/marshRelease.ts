import { marshDistance, marshFits, marshLayout, marshMove, marshOutcomeNames, marshSign, marshWeightNames,
  type MarshOutcome, type MarshWeight } from './marshLayout';
import { marshNewShoals, type MarshShoal, type MarshState } from './marshState';

export const marshGateOpen = (state: MarshState) => !!state.gate && state.gateUntil > state.tick;
export const marshHerdSwimming = (state: MarshState) => state.shoals.some(shoal => shoal.status === 'swimming');

export function marshWedgeGate(state: MarshState, side: MarshOutcome, weight: MarshWeight): MarshState {
  const fits = marshFits(weight, side);
  const duration = !fits ? 112 : weight === 'clay' ? 480 : 680;
  return { ...state, gate: side, gateUntil: state.tick + duration,
    notice: fits ? `The ${marshWeightNames[weight]} is holding the ${marshOutcomeNames[side]} gate. Signal the lookout.`
      : `The ${marshWeightNames[weight]} is slipping in the ${marshOutcomeNames[side]} gate. Use the other weight.` };
}

export function marshSignal(state: MarshState): MarshState {
  const { gate, heron, tick } = state;
  if (!gate || !marshGateOpen(state)) return { ...state, notice: 'Wedge a release gate before sounding the lookout reed.' };
  const target = gate === 'nursery' ? marshLayout.beds.stone : marshLayout.beds.reed;
  return { ...state, lookoutUntil: tick + 590, heron: { ...heron, mode: 'stalking', target, until: tick + 195 },
    notice: 'The lookout reed sounded across the pool. Watch the heron move away from the chosen gate.' };
}

export const marshHeronClear = (state: MarshState) => !!state.gate && state.lookoutUntil > state.tick &&
  state.heron.mode === 'resting' && state.heron.x * marshSign(state.gate) < -5;

export function marshReleaseShoals(state: MarshState): MarshState {
  if (state.shoals.some(shoal => shoal.status !== 'penned')) return state;
  if (!marshGateOpen(state)) return { ...state, notice: 'The pen needs an open gate into the nursery or the produce beds.' };
  if (!marshHeronClear(state)) return { ...state, notice: 'Keep the pen closed until the lookout draws the heron away.' };
  return { ...state, shoals: state.shoals.map(shoal => ({ ...shoal, status: 'swimming' })),
    notice: `The juveniles are loose. Brush the water at the lit marker to lead them into the ${marshOutcomeNames[state.gate!]} current.` };
}

export function marshBrushShoals(state: MarshState, side: MarshOutcome): MarshState {
  if (!marshHerdSwimming(state)) return { ...state, notice: 'Open the shoal pen before brushing the water.' };
  return { ...state, brush: { ...marshLayout.brushes[side], y: -.08, side, until: state.tick + 140 },
    notice: `The reed brush made a wake toward the ${marshOutcomeNames[side]}.` };
}

function repositionHeron(state: MarshState): MarshState['heron'] {
  const { tick, heron } = state;
  if (heron.mode === 'stalking' && heron.target && tick < state.lookoutUntil) {
    const moving = marshMove(heron, heron.target, .101);
    return marshDistance(moving, heron.target) > .14 ? moving
      : { ...moving, mode: 'resting', target: null, until: state.lookoutUntil };
  }
  if (tick < state.lookoutUntil) return heron;
  const moving = marshMove(heron, marshLayout.heronHome, .066);
  return { ...moving, mode: marshDistance(moving, marshLayout.heronHome) <= .11 ? 'perched' : 'recovering',
    target: null, until: 0 };
}

function swim(state: MarshState, shoal: MarshShoal, gate: MarshOutcome): MarshShoal {
  if (shoal.status !== 'swimming') return shoal;
  const sign = marshSign(gate), outlet = marshLayout.outlets[gate];
  const { brush, tick } = state;
  const brushAge = brush ? 140 - (brush.until - tick) : 0;
  const brushing = brush && brush.until > tick &&
    Math.abs(shoal.x - brush.x - marshSign(brush.side) * brushAge * .043) < 3.6;
  const inChannel = sign * shoal.x > 1.63;
  const nudge = brushing ? marshSign(brush.side) * 2.15 : 0;
  const lateral = nudge + (inChannel ? sign * 2.35 : Math.sin(shoal.id + tick * .026) * .11);
  const currentZ = inChannel ? (outlet.z + (shoal.id - 1) * .24 - shoal.z) * 2.1 : Math.sin(tick * .044 + shoal.id) * .14;
  const vx = shoal.vx + (lateral - shoal.vx) * .072, vz = shoal.vz + (currentZ - shoal.vz) * .059;
  const x = shoal.x + vx / 60, z = shoal.z + vz / 60;
  return sign * x >= sign * outlet.x - .23 ? { ...shoal, x, z, vx: 0, vz: 0, status: 'settled' }
    : { ...shoal, vx, vz, x, z };
}

function scatter(state: MarshState): MarshState {
  return { ...state, shoals: state.shoals.map(shoal => ({ ...shoal, status: 'scattered' })), retryAt: state.tick + 166,
    brush: null, lookoutUntil: 0,
    notice: marshGateOpen(state) ? 'The heron returned and the shoals scattered. Wait for the crew to pen them again.'
      : 'The gate dropped before the shoals reached it. The crew is gathering them for another release.' };
}

function regather(state: MarshState): MarshState {
  const penned = marshNewShoals();
  if (state.tick >= state.retryAt) return { ...state, shoals: penned,
    notice: 'The shoals are back in the pen. Wedge a gate, signal the lookout, then brush soon after release.' };
  const shoals = state.shoals.map((shoal, index) => {
    const { x, y, z } = marshMove({ ...shoal, yaw: 0 }, penned[index], .056);
    return { ...shoal, x, y, z, vx: (x - shoal.x) * 60, vz: (z - shoal.z) * 60 };
  });
  return { ...state, shoals };
}

export function marshAdvanceRelease(state: MarshState): MarshState {
  state = { ...state, heron: repositionHeron(state), brush: state.brush && state.brush.until > state.tick ? state.brush : null };
  if (state.shoals.some(shoal => shoal.status === 'scattered')) return regather(state);
  if (!marshHerdSwimming(state)) return state;
  const gate = state.gate;
  if (!gate || !marshGateOpen(state) || !marshHeronClear(state)) return scatter(state);
  const shoals = state.shoals.map(shoal => swim(state, shoal, gate));
  if (!shoals.every(shoal => shoal.status === 'settled')) return { ...state, shoals };
  return { ...state, shoals, solved: 3, outcome: gate, phase: 'clear', brush: null,
    notice: `All three shoals settled in the ${marshOutcomeNames[gate]}. Take the release record back to West Spring.` };
}
