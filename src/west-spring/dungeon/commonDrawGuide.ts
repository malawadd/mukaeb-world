import { commonDrawLayout as at, commonDrawNear, type CommonDrawActor, type CommonDrawGuide } from './commonDrawLayout';
import { commonDrawWaterPhase, type CommonDrawState } from './commonDrawState';
import { commonDrawRamForecast } from './commonDrawWater';
import { commonDrawHelperJob, commonDrawNearbyValve, commonDrawNextSetting, commonDrawValveDestination as destination,
  commonDrawValveNames } from './commonDrawWork';

function returnGuide(state: CommonDrawState, actor: CommonDrawActor): CommonDrawGuide {
  const { ledger, notice } = state;
  if (state.phase === 'clear') return { objective: 'The Common Draw is recorded', detail: `${state.delivered.proof} measures reached the proof cup.`, prompt: null, notice, warning: false };
  if (ledger.kind === 'ready') return { objective: 'Collect the proof ledger', detail: 'The ledger rack is beside the northern proof cup.',
    prompt: commonDrawNear(actor, at.ledger) ? 'Lift the proof ledger' : null, notice, warning: false };
  const prompt = ledger.carrier === actor.id && ledger.gates === 2 && commonDrawNear(actor, at.ledgerDesk) ? 'Sign the ledger at the south desk' : null;
  return { objective: 'Carry the ledger to the south desk', detail: `${ledger.gates}/2 center gates crossed. The desk is next to the entrance.`, prompt, notice, warning: false };
}

function waterDetail(state: CommonDrawState, actor: CommonDrawActor) {
  const { valves, phase, delivered, pulse, ram, reservoir, sump } = state;
  if (pulse) return `${pulse.volume} measures in motion · ${state.lastSpill} returned to the sump${phase === 'weir' ? ` · Ram ${ram.tell}` : ''}`;
  if (phase === 'prime') return `${reservoir}/6 charged · ${sump} in the sump · Brass splitter to ${destination[valves.prime]}. The settling box costs one measure.`;
  if (phase === 'shares') {
    if (actor.z > at.walls.prime) return 'Cross the blue-marked opening in the middle of the wall. Turn left to the lit share drum.';
    return `${reservoir}/5 charged · Public ${delivered.trough}/5 · Growers ${delivered.beds}/5 · Fork to ${destination[valves.first]} · Second junction to ${destination[valves.second]}`;
  }
  if (actor.z > at.walls.shares) return 'Cross the next blue-marked opening. The charge drum is left and the tail gate is ahead on the right.';
  const forecast = commonDrawRamForecast(state);
  const directVolume = forecast ? state.supply === 'public' ? 8 : 6 : 10;
  const stock = state.supply === 'public' ? 'The public baffle saves two measures in a shunt.' : 'The market collar keeps the throat clear longer.';
  return `${reservoir}/10 charged · Proof needs 8 · ${destination[valves.head]} to ${destination[valves.tail]} · Ram ${ram.tell}. With the tail aimed at Proof cup, a release now delivers ${directVolume} by the throat or 8 by the ledge. ${stock}`;
}

export function commonDrawGuide(state: CommonDrawState, actor: CommonDrawActor, partySize = 1): CommonDrawGuide {
  const room = commonDrawWaterPhase(state.phase);
  if (!room) return returnGuide(state, actor);
  const valve = commonDrawNearbyValve(state, actor), atDrum = commonDrawNear(actor, at.charges[room]);
  const job = partySize === 1 && atDrum && (!state.helper || state.helper.ready) ? commonDrawHelperJob(state) : null;
  const objective = room === 'prime' ? 'Prime the cistern' : room === 'weir' ? 'Raise the proof cup with eight measures'
    : state.delivered.trough ? 'Send a separate portion to the growers’ beds' : 'Book the public trough before the growers’ beds';
  const prompt = valve ? `Turn the ${commonDrawValveNames[valve]} to ${destination[commonDrawNextSetting(state, valve)]}`
    : atDrum && !state.pulse && !state.reservoir ? 'Wind the drum to recharge' : null;
  const attack = atDrum && !state.pulse && state.reservoir ? `Release ${state.reservoir} measures` : undefined;
  const tool = job ? `Send Asha to the ${commonDrawValveNames[job]}` : undefined;
  return { objective, detail: waterDetail(state, actor), prompt, attack, tool, notice: state.notice, warning: state.warning };
}
