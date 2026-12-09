import { crownCarried, crownChock, crownDrop, crownDropRail, crownGrip, crownHasReturnCradle, crownNearestLoose } from './crownBallast';
import { crownArmed } from './crownCycle';
import { crownCompanionRail, crownLaneNames, crownLanes, crownLayout, crownNear, crownOther, crownOutletSide, crownRouteNames,
  crownStepToward, type CrownActor, type CrownLane, type CrownRoute } from './crownLayout';
import { crownCableRelay, crownPreferred, crownRack, crownRecommendedRail, type CrownState } from './crownState';

const workReach = 2.7;

function crownPanel(actor: CrownActor) {
  return crownLanes.find(lane => crownNear(actor, crownLayout.panels[lane], workReach)) ?? null;
}

const needsRestock = (state: CrownState) => state.ballast.some(item => item.status !== 'rack' &&
  !(item.material === 'cable cradle' && item.status === 'loose' && item.x === 0 && item.lane === crownCableRelay(state)));

export function crownWorkPriority(state: CrownState, actor: CrownActor) {
  if (!actor.interact || crownCarried(state, actor.id)) return 0;
  if (crownNear(actor, crownLayout.wheel, workReach)) return 1;
  return crownPanel(actor) ? 2 : 0;
}

function setGate(state: CrownState, gate: CrownRoute | null): CrownState {
  const brace = gate && state.options.dispatch === (gate === 'public' ? 'refuge' : 'express');
  const fittedCradle = state.options.dispatch === 'cable' && state.cycle === 2 && state.records[1]?.cableCatch;
  const note = fittedCradle ? 'The fitted cradle can lock either socket. Add ballast to the other rail.'
    : gate && state.options.dispatch === 'cable' && state.cycle === 1
    ? `The cable’s return stud is on the ${crownOutletSide(crownOther(gate))} side of the companion rail.`
    : gate === 'public' ? brace ? 'The refuge brace accepts all weights.' : 'The public socket needs stone ballast.'
    : brace ? 'The express vent accepts all weights.' : 'Use clay or the lighter ashlar in the service socket.';
  return { ...state, gate, notice: gate ? `Blade deployed toward ${crownRouteNames[gate]}. ${note}` : 'Blade parked. Choose an outlet before opening a sweep.' };
}

function nextGate(state: CrownState) {
  const preferred = crownPreferred(state.options);
  if (!state.gate) return preferred;
  return crownOther(state.gate);
}

export function crownPrompt(state: CrownState, actor: CrownActor) {
  if (state.phase === 'clear') return 'Return to West Spring';
  if (state.phase === 'settle') return null;
  const carrying = crownCarried(state, actor.id);
  if (carrying) {
    const lane = crownDropRail(actor);
    if (!lane) return null;
    return carrying.material === 'cable cradle' ? `Set the cable cradle in the ${crownLaneNames[lane]}` : `Set ${carrying.material} in the ${crownLaneNames[lane]}`;
  }
  if (state.phase === 'rig' && crownNear(actor, crownLayout.wheel, workReach)) return `Deploy blade toward ${crownRouteNames[nextGate(state)]}`;
  if (state.phase === 'rig' && needsRestock(state) && crownNear(actor, crownLayout.reset, workReach)) return 'Restock the entrance ballast';
  const lane = state.phase === 'rig' ? crownPanel(actor) : null;
  if (lane) return `Ring the ${crownLaneNames[lane]} call plate`;
  const loose = crownNearestLoose(state, actor);
  if (!loose || Math.abs(loose.velocity) >= 1.3) return null;
  return loose.material === 'cable cradle' ? 'Lift the cable cradle' : `Lift ${loose.material} ballast`;
}

export function crownWork(state: CrownState, actor: CrownActor): CrownState {
  if (state.phase === 'clear' || state.phase === 'settle') return state;
  if (actor.attack) return crownChock(state, actor);
  if (!actor.interact) return state;
  const carrying = crownCarried(state, actor.id);
  if (carrying) return crownDrop(state, actor, carrying);
  if (state.phase === 'rig' && crownNear(actor, crownLayout.wheel, workReach)) return setGate(state, nextGate(state));
  if (state.phase === 'rig' && needsRestock(state) && crownNear(actor, crownLayout.reset, workReach)) {
    if (state.ballast.some(item => item.owner)) return { ...state, notice: 'Set down held ballast before reloading the rack.' };
    return { ...state, ballast: crownRack(state.options, state), notice: crownCableRelay(state) && state.options.dispatch === 'cable'
      ? 'The crew returned the cradle to its split rail and restocked the other weights.' : 'Ballast returned to the rack. Completed outlets stay secure.' };
  }
  const lane = state.phase === 'rig' ? crownPanel(actor) : null;
  if (lane) return crownArmed(state, lane);
  const loose = crownNearestLoose(state, actor);
  return loose && Math.abs(loose.velocity) < 1.3 ? crownGrip(state, actor, loose) : state;
}

function helperRail(state: CrownState) {
  const staged = crownLanes.filter(lane => state.ballast.some(item => item.status === 'loose' && item.lane === lane));
  const recommended = crownRecommendedRail(state), best = [recommended, ...staged.filter(lane => lane !== recommended)];
  return best.find(lane => staged.includes(lane) && (state.cycle === 0 || (state.cycle === 1
    ? state.ballast.some(item => item.status === 'chocked' && item.lane === crownCompanionRail(lane)) || crownHasReturnCradle(state, crownCompanionRail(lane))
    : staged.includes(crownCompanionRail(lane))))) ?? null;
}

const crewAvailable = (state: CrownState, solo: boolean) => state.phase === 'rig' && solo && !state.helpers.some(helper => helper.busy);

export function crownHelperPrompt(state: CrownState, solo: boolean) {
  if (!crewAvailable(state, solo)) return undefined;
  if (!state.gate) return `Ask Jun to deploy the ${crownRouteNames[crownPreferred(state.options)]} blade`;
  const lane = helperRail(state);
  return lane ? `Ask Safi to call the ${crownLaneNames[lane]} from the gallery` : undefined;
}

export function crownOrder(state: CrownState, solo: boolean): CrownState {
  if (!crewAvailable(state, solo)) return state;
  const job = state.gate ? 'signal' : 'gate';
  const lane = job === 'signal' ? helperRail(state) : null;
  if (job === 'signal' && !lane) return state;
  return { ...state, helpers: state.helpers.map(helper => helper.job === job
    ? { ...helper, busy: true, lane, route: job === 'gate' ? crownPreferred(state.options) : null, readyAt: state.tick + 28 } : helper),
    notice: 'Crew order received. Keep the floor clear when the side signal sounds.' };
}

export function crownHelp(state: CrownState, solo: boolean): CrownState {
  let next = state;
  const helpers = state.helpers.map(helper => {
    if (!helper.busy) return helper;
    if (!solo || state.phase !== 'rig') return { ...helper, busy: false, lane: null, route: null };
    const target = helper.job === 'gate' ? crownLayout.wheel : crownLayout.panels[helper.lane!];
    if (!crownNear(helper, target, .35)) return crownStepToward(helper, target, .085);
    if (state.tick < helper.readyAt) return helper;
    if (helper.job === 'gate' && helper.route) next = setGate(next, helper.route);
    if (helper.job === 'signal' && helper.lane) next = crownArmed(next, helper.lane);
    return { ...helper, busy: false, lane: null, route: null };
  });
  return { ...next, helpers };
}
