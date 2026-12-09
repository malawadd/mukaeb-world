import { marshFits, marshIntakeNames, marshOutcomeNames, marshWeightNames, type MarshActor } from './marshLayout';
import { marshTiedAtSlip } from './marshRaft';
import { marshGateOpen, marshHeronClear, marshHerdSwimming } from './marshRelease';
import { marshRaftIntegrity, type MarshState } from './marshState';
import { marshOrderFor, marshOrderLabel, marshStation, marshToolAt } from './marshWork';

export type MarshGuide = { objective: string; detail: string; notice: string; prompt: string | null;
  warning: boolean; attack?: string; tool?: string };

function objective(state: MarshState, actor: MarshActor) {
  if (state.phase === 'clear') return 'Take the shoal release record back to West Spring.';
  if (state.phase === 'intake') {
    if (state.heron.mode === 'telltale' || state.heron.mode === 'striking') return 'Stand back from the marked roots while the heron strikes.';
    if (state.shell) return state.shell.status === 'snagged' ? 'Let the crew clear the shallow sill.' : 'Follow the floating clacker and watch the heron.';
    if (!state.held[actor.id]) return 'Pick a clacker from the launch rack. Cork suits the reed sill. Stone suits the fast race.';
    if (!state.sluice) return 'Set a sluice at its wheel, or ask Leena to set one.';
    return 'Float your clacker from the launch table. Clay can travel through either sluice.';
  }
  if (state.phase === 'crossing') {
    if (state.raft.status === 'moored') return 'Board the seed raft at the south slip.';
    if (state.raft.status === 'stalled') return 'Call the crew to haul the raft off the reef.';
    if (marshTiedAtSlip(state.raft)) return 'Find the first gap on the left. Cast off when ready, then steer left before paddling across the reef.';
    const course = ['Steer left through the first reef gap.', 'Cross the current to the right-hand gap.',
      'Ease toward the center before the last reef finger.', 'Line up with the north landing and paddle in.'][state.raft.checks];
    return state.raft.brake ? `The anchor is holding. ${course} Nudge with the pole or raise the anchor.` : course;
  }
  if (state.shoals.some(shoal => shoal.status === 'scattered')) return 'Wait for the crew to gather the scattered shoals into the pen.';
  if (marshHerdSwimming(state)) return state.gate === 'nursery'
    ? 'Brush from the east marker to turn the shoals into the reed nursery current.'
    : 'Brush from the west marker to turn the shoals into the produce-beds current.';
  if (state.helpers.some(helper => helper.busy && helper.order?.job === 'gate')) {
    return 'Leena is carrying the wedge. Walk toward the shoal pen while she opens the gate.';
  }
  if (state.helpers.some(helper => helper.busy && helper.order?.job === 'signal')) {
    return 'Fadil is on the way to the lookout. Wait for the Heron clear reading before opening the pen.';
  }
  if (!marshGateOpen(state)) return 'Pick up a clacker on the north bank and wedge the chosen gate. Use cork for reeds or stone for produce beds.';
  if (!marshHeronClear(state)) return state.lookoutUntil > state.tick
    ? 'Wait for the heron to finish moving clear of the open gate.'
    : 'Sound the lookout reed at Fadil’s station, or ask Fadil to draw the heron away.';
  return state.gate === 'nursery' ? 'Open the pen, then step east to brush the shoal toward the nursery before the gate closes.'
    : 'Open the pen, then step west to brush the shoal toward the feeder before the gate closes.';
}

function prompt(state: MarshState, actor: MarshActor) {
  const station = marshStation(state, actor);
  if (!station) return null;
  const weight = state.held[actor.id];
  switch (station.job) {
    case 'weight': return weight === station.weight ? null : `${weight ? 'Swap for' : 'Pick up'} ${marshWeightNames[station.weight]}`;
    case 'sluice': return `Feed the ${marshIntakeNames[station.side]}`;
    case 'gate': return weight ? `Wedge the ${marshOutcomeNames[station.side]} gate` : 'Bring a clacker to this gate';
    case 'launch': return 'Float a clacker from the launch table';
    case 'board': return 'Board the seed raft';
    case 'pen': return 'Open the shoal pen';
  }
}

function attackLabel(state: MarshState, actor: MarshActor) {
  const tool = marshToolAt(state, actor);
  if (tool === 'raft') return state.raft.status === 'stalled' ? 'Haul the raft to the south slip'
    : marshTiedAtSlip(state.raft) ? 'Cast off from the south slip' : state.raft.brake ? 'Raise anchor' : 'Set anchor';
  if (tool === 'signal') return 'Sound the lookout reed';
  if (tool && tool === state.gate && marshHerdSwimming(state)) return `Brush the shoals toward the ${marshOutcomeNames[tool]}`;
}

function detail(state: MarshState, actor: MarshActor) {
  const weight = state.held[actor.id];
  const held = weight ? ` · Holding ${marshWeightNames[weight]}` : '';
  if (state.phase === 'intake') {
    const fit = weight && state.sluice && !marshFits(weight, state.sluice) ? ' · Unsuitable for this flow' : '';
    return `${state.sluice ? marshIntakeNames[state.sluice] : 'Sluices parked'}${held}${fit}`;
  }
  if (state.phase === 'crossing') {
    const { raft, options } = state;
    const aid = raft.assistUntil > state.tick ? ' · Countersteer active' : options.crown === 'service' ? ' · Service tiller ready' : '';
    const mooring = marshTiedAtSlip(raft) ? ' · Tied at the slip' : raft.brake ? ' · Anchor holding' : '';
    return `${raft.checks}/3 reef gaps · Hull ${raft.integrity}/${marshRaftIntegrity(options)}${mooring}${aid}`;
  }
  if (state.phase === 'clear') return `3/3 shoals settled in the ${marshOutcomeNames[state.outcome!]}`;
  const gate = marshGateOpen(state) ? `${marshOutcomeNames[state.gate!]} gate ${Math.ceil((state.gateUntil - state.tick) / 60)}s` : 'Gates closed';
  const safe = marshHeronClear(state) ? ` · Heron clear ${Math.ceil((state.lookoutUntil - state.tick) / 60)}s` : '';
  return `${state.shoals.filter(shoal => shoal.status === 'settled').length}/3 shoals settled · ${gate}${safe}${held}`;
}

export function marshGuide(state: MarshState, actor: MarshActor, partySize = 1): MarshGuide {
  const order = partySize === 1 ? marshOrderFor(state, actor) : null;
  const warning = state.heron.mode === 'telltale' || state.heron.mode === 'striking' || state.raft.status === 'stalled' ||
    marshHerdSwimming(state) && Math.min(state.gateUntil, state.lookoutUntil) - state.tick < 160;
  return { objective: objective(state, actor), detail: detail(state, actor), notice: state.notice, prompt: prompt(state, actor),
    warning, attack: attackLabel(state, actor), tool: order ? marshOrderLabel(order) : undefined };
}
