import { marshFloat, marshSetSluice } from './marshIntake';
import { marshDistance, marshLayout, marshMove, marshNear, marshOutcomeNames, marshPreferred, marshWeights,
  type MarshActor, type MarshIntake, type MarshOutcome, type MarshWeight } from './marshLayout';
import { marshBoard, marshRaftTool } from './marshRaft';
import { marshBrushShoals, marshGateOpen, marshHerdSwimming, marshReleaseShoals, marshSignal, marshWedgeGate } from './marshRelease';
import type { MarshHelper, MarshOrder, MarshState } from './marshState';

type Station = { job: 'weight'; weight: MarshWeight } | { job: 'sluice'; side: MarshIntake }
  | { job: 'gate'; side: MarshOutcome } | { job: 'launch' | 'board' | 'pen' };

export function marshStation(state: MarshState, actor: MarshActor): Station | undefined {
  const { phase } = state, layout = marshLayout;
  if (phase === 'crossing') return state.raft.status === 'moored' && marshNear(actor, layout.board) ? { job: 'board' } : undefined;
  if (phase === 'clear') return;
  if (phase === 'intake') {
    if (marshNear(actor, layout.launch)) return { job: 'launch' };
    for (const side of ['reed', 'stone'] as const) if (marshNear(actor, layout.sluices[side], 2.2)) return { job: 'sluice', side };
  } else {
    if (marshNear(actor, layout.pen)) return { job: 'pen' };
    for (const side of ['nursery', 'growers'] as const) if (marshNear(actor, layout.gates[side], 2.1)) return { job: 'gate', side };
  }
  const rack = phase === 'intake' ? layout.rack : layout.releaseRack;
  const weight = marshWeights.find(item => marshNear(actor, rack[item], 1.35));
  return weight ? { job: 'weight', weight } : undefined;
}

function dropHeld(state: MarshState, id: string) {
  const { [id]: _weight, ...held } = state.held;
  return { ...state, held };
}

export function marshWork(state: MarshState, actor: MarshActor): MarshState {
  const station = marshStation(state, actor);
  if (!station) return state;
  switch (station.job) {
    case 'weight': return state.held[actor.id] === station.weight ? state : { ...state, held: { ...state.held, [actor.id]: station.weight },
      notice: `You picked up the ${station.weight} clacker.` };
    case 'sluice': return marshSetSluice(state, station.side);
    case 'launch': return marshFloat(state, actor);
    case 'board': return marshBoard(state, actor);
    case 'pen': return marshReleaseShoals(state);
    case 'gate': {
      const weight = state.held[actor.id];
      return weight ? marshWedgeGate(dropHeld(state, actor.id), station.side, weight)
        : { ...state, notice: 'Bring a clacker from the north rack to wedge this gate.' };
    }
  }
}

export function marshToolAt(state: MarshState, actor: MarshActor) {
  if (state.phase === 'crossing' && state.raft.rider === actor.id) return 'raft' as const;
  if (state.phase !== 'release') return;
  if (marshNear(actor, marshLayout.lookout, 1.8)) return 'signal' as const;
  for (const side of ['nursery', 'growers'] as const) if (marshNear(actor, marshLayout.brushes[side], 1.65)) return side;
}

export function marshUseTool(state: MarshState, actor: MarshActor) {
  const tool = marshToolAt(state, actor);
  if (!tool) return state;
  if (tool === 'raft') return marshRaftTool(state);
  return tool === 'signal' ? marshSignal(state) : marshBrushShoals(state, tool);
}

function intakeOrder(state: MarshState, actor: MarshActor): MarshOrder {
  const weight = state.held[actor.id];
  const side = actor.x < -5 ? 'reed' : actor.x > 5 ? 'stone' : weight ? marshPreferred(weight)
    : state.sluice === 'reed' ? 'stone' : 'reed';
  return { job: 'sluice', side };
}

function releaseSide(state: MarshState, actor: MarshActor, weight: MarshWeight): MarshOutcome {
  if (actor.x < -2.5) return 'nursery';
  if (actor.x > 2.5) return 'growers';
  return weight === 'stone' || weight === 'clay' && state.intake === 'stone' ? 'growers' : 'nursery';
}

export function marshOrderFor(state: MarshState, actor: MarshActor): MarshOrder | null {
  if (state.phase === 'intake') return intakeOrder(state, actor);
  if (state.phase === 'crossing' && state.raft.status === 'afloat' && state.raft.rider === actor.id) return { job: 'countersteer' };
  if (state.phase !== 'release') return null;
  if (marshGateOpen(state) && !marshHerdSwimming(state) && state.lookoutUntil <= state.tick) return { job: 'signal' };
  const weight = state.held[actor.id];
  return weight ? { job: 'gate', side: releaseSide(state, actor, weight), weight } : null;
}

export function marshOrderLabel(order: MarshOrder) {
  switch (order.job) {
    case 'sluice': return `Ask Leena to set the ${order.side}-side sluice`;
    case 'gate': return `Hand Leena the clacker for the ${marshOutcomeNames[order.side]} gate`;
    case 'signal': return 'Ask Fadil to sound the lookout reed';
    case 'countersteer': return 'Ask Fadil for the countersteer trim';
  }
}

function roleFor(order: MarshOrder): MarshHelper['role'] {
  return order.job === 'sluice' || order.job === 'gate' ? 'tender' : 'lookout';
}

function orderPoint(order: MarshOrder) {
  if (order.job === 'sluice') return marshLayout.sluices[order.side];
  if (order.job === 'gate') return marshLayout.gates[order.side];
  return order.job === 'signal' ? marshLayout.lookout : marshLayout.board;
}

export function marshCall(state: MarshState, actor: MarshActor): MarshState {
  const order = marshOrderFor(state, actor);
  if (!order) return state;
  const role = roleFor(order);
  if (state.helpers.some(helper => helper.role === role && helper.busy)) return state;
  if (order.job === 'gate') state = dropHeld(state, actor.id);
  return { ...state, helpers: state.helpers.map(helper => helper.role === role
    ? { ...helper, order, target: orderPoint(order), busy: true } : helper),
    notice: `${role === 'tender' ? 'Leena' : 'Fadil'} heard your call.` };
}

function completeOrder(state: MarshState, order: MarshOrder): MarshState {
  if (order.job === 'sluice' && state.phase === 'intake') return marshSetSluice(state, order.side);
  if (order.job === 'gate' && state.phase === 'release') return marshWedgeGate(state, order.side, order.weight);
  if (order.job === 'signal' && state.phase === 'release') return marshSignal(state);
  if (order.job === 'countersteer' && state.phase === 'crossing') {
    const service = state.options.crown === 'service';
    return { ...state, raft: { ...state.raft, assistUntil: state.tick + (service ? 440 : 210) },
      notice: service ? 'The service crew’s long tiller gives extra countersteer against the crosscurrent.'
        : 'Fadil trimmed the oar for a short countersteer against the crosscurrent.' };
  }
  return state;
}

export function marshAdvanceHelpers(state: MarshState, solo: boolean): MarshState {
  if (!solo) return state;
  const completed: MarshOrder[] = [];
  const helpers = state.helpers.map(helper => {
    if (!helper.target || !helper.order) return helper;
    const moved = marshMove(helper, helper.target, .106);
    if (marshDistance(moved, helper.target) > .0001) return moved;
    completed.push(helper.order);
    return { ...moved, ...helper.target, target: null, order: null, busy: false };
  });
  return completed.reduce(completeOrder, { ...state, helpers });
}
