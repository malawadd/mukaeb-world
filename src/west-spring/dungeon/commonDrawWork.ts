import { advanceCommonDrawCheckpoint } from './commonDrawCheckpoint';
import { commonDrawDistance, commonDrawLayout as at, commonDrawNear, commonDrawPhaseValves,
  type CommonDrawActor, type CommonDrawValve } from './commonDrawLayout';
import { commonDrawWaterPhase, rechargeCommonDraw, type CommonDrawState, type CommonDrawLedger } from './commonDrawState';
import { releaseCommonDraw } from './commonDrawWater';

export const commonDrawValveNames: Record<CommonDrawValve, string> = {
  prime: 'brass splitter', first: 'charter fork', second: 'growers’ junction', head: 'head gate', tail: 'tail gate',
};

export const commonDrawValveDestination = {
  runoff: 'Runoff', cistern: 'Cistern', trough: 'Public trough', link: 'Growers’ junction', spill: 'Spill basin',
  beds: 'Growers’ beds', ram: 'Ram throat', ledge: 'Upper ledge', tailrace: 'Tailrace', proof: 'Proof cup',
} as const;

export function commonDrawNextSetting(state: CommonDrawState, valve: CommonDrawValve) {
  switch (valve) {
    case 'prime': return state.valves.prime === 'runoff' ? 'cistern' : 'runoff';
    case 'first': return state.valves.first === 'trough' ? 'link' : 'trough';
    case 'second': return state.valves.second === 'spill' ? 'beds' : 'spill';
    case 'head': return state.valves.head === 'ram' ? 'ledge' : 'ram';
    case 'tail': return state.valves.tail === 'tailrace' ? 'proof' : 'tailrace';
  }
}

function turnValve(state: CommonDrawState, valve: CommonDrawValve, helper = false): CommonDrawState {
  const target = commonDrawNextSetting(state, valve);
  return { ...state, valves: { ...state.valves, [valve]: target }, warning: false,
    notice: `${helper ? 'Asha set the' : 'Set the'} ${commonDrawValveNames[valve]} to ${commonDrawValveDestination[target]}.` };
}

export function commonDrawNearbyValve(state: CommonDrawState, actor: CommonDrawActor) {
  const room = commonDrawWaterPhase(state.phase);
  return room ? commonDrawPhaseValves[room].find(valve => commonDrawNear(actor, at.valves[valve])) : undefined;
}

export function commonDrawHelperJob(state: CommonDrawState): CommonDrawValve | null {
  const room = commonDrawWaterPhase(state.phase);
  return room ? commonDrawPhaseValves[room].find(valve => helperShouldTurn(state, valve)) ?? null : null;
}

function helperShouldTurn(state: CommonDrawState, valve: CommonDrawValve) {
  const { valves, delivered } = state;
  switch (valve) {
    case 'prime': return valves.prime === 'runoff';
    case 'first': return valves.first !== (delivered.trough ? 'link' : 'trough');
    case 'second': return !!delivered.trough && valves.second === 'spill';
    case 'head': return false;
    case 'tail': return valves.tail === 'tailrace';
  }
}

export function advanceCommonDrawHelper(state: CommonDrawState): CommonDrawState {
  const helper = state.helper;
  if (!helper || helper.ready) return state;
  const target = at.valves[helper.job];
  const dx = target.x - helper.x, dz = target.z - helper.z;
  const distance = commonDrawDistance(helper, target);
  const heading = Math.atan2(dx, dz);
  if (distance > .8) {
    const step = 5.1 / 60;
    return { ...state, helper: { ...helper, heading, x: helper.x + dx / distance * step, z: helper.z + dz / distance * step } };
  }
  const worked = helperShouldTurn(state, helper.job) ? turnValve(state, helper.job, true) : state;
  return { ...worked, helper: { ...helper, heading, ready: true } };
}

function returnedThroughGate(ledger: CommonDrawLedger, actor: CommonDrawActor, wall: number) {
  return ledger.z < wall && actor.z >= wall && Math.abs(ledger.x) < at.walls.opening && Math.abs(actor.x) < at.walls.opening
    && commonDrawDistance(ledger, actor) < 1.6;
}

function followLedger(state: CommonDrawState, party: readonly CommonDrawActor[]): CommonDrawState {
  const ledger = state.ledger;
  if (!ledger.carrier) return state;
  const carrier = party.find(actor => actor.id === ledger.carrier);
  if (!carrier) return { ...state, ledger: { ...at.ledger, kind: 'ready', carrier: null, gates: 0 },
    notice: 'The ledger was returned to the proof rack. The water bookings are safe.' };
  let gates = ledger.gates;
  if (gates === 0 && returnedThroughGate(ledger, carrier, at.walls.shares)) gates = 1;
  else if (gates === 1 && returnedThroughGate(ledger, carrier, at.walls.prime)) gates = 2;
  return { ...state, ledger: { ...ledger, x: carrier.x, z: carrier.z, gates } };
}

function workLedger(previous: CommonDrawState, party: readonly CommonDrawActor[]): CommonDrawState {
  const state = followLedger(previous, party);
  if (state.ledger.kind === 'ready') {
    const actor = party.find(actor => actor.interact && commonDrawNear(actor, at.ledger));
    return actor ? { ...state, ledger: { ...state.ledger, x: actor.x, z: actor.z, kind: 'carried', carrier: actor.id },
      notice: 'Ledger in hand. Walk through both center gates to the south desk.' } : state;
  }
  const carrier = party.find(actor => actor.id === state.ledger.carrier && actor.interact && commonDrawNear(actor, at.ledgerDesk));
  if (!carrier || state.ledger.gates !== 2) return state;
  const checkpoint = advanceCommonDrawCheckpoint(state.checkpoint, { phase: 'clear', delivered: state.delivered });
  return { ...state, phase: 'clear', checkpoint, ledger: { ...state.ledger, ...at.ledgerDesk, carrier: null, kind: 'delivered' },
    notice: 'Ledger signed. The public trough, the growers’ beds, and the proof cup are all recorded.' };
}

export function workCommonDraw(previous: CommonDrawState, party: readonly CommonDrawActor[]): CommonDrawState {
  if (previous.phase === 'return') return workLedger(previous, party);
  const room = commonDrawWaterPhase(previous.phase);
  if (!room) return previous;
  let state = previous;
  const touched = new Set<CommonDrawValve>();
  for (const actor of party) {
    if (!actor.interact) continue;
    const valve = commonDrawNearbyValve(state, actor);
    if (valve && !touched.has(valve)) {
      state = turnValve(state, valve);
      touched.add(valve);
    } else if (!valve && !state.pulse && !state.reservoir && commonDrawNear(actor, at.charges[room])) {
      state = { ...rechargeCommonDraw(state, room), warning: false, notice: 'Charge drum filled. Check the gates and release another measured pulse.' };
    }
  }
  const atCharge = party.filter(actor => commonDrawNear(actor, at.charges[room]));
  const job = commonDrawHelperJob(state);
  const caller = party.length === 1 && atCharge.find(actor => actor.cast);
  if (caller && job && (!state.helper || state.helper.ready)) {
    const { x, z } = state.helper ?? caller;
    state = { ...state, helper: { x, z, y: 0, heading: 0, job, ready: false },
      notice: `Asha is walking to the ${commonDrawValveNames[job]}. You can wait for her or turn it yourself.`, warning: false };
  }
  return atCharge.some(actor => actor.attack) ? releaseCommonDraw(state, room) : state;
}
