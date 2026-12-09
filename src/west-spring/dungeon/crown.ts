import { crownBraceTool, crownCarried, crownHasReturnCradle, crownMoveCarried, crownNearestLoose, crownQualifies, crownRollBallast, crownTetheredCradle } from './crownBallast';
import { crownAdvance, crownConclude, crownImpact } from './crownCycle';
import { crownCompanionRail, crownLaneNames, crownOther, crownOutletSide, crownRouteNames, type CrownActor } from './crownLayout';
import { createCrown, crownPreferred, crownProgress, crownRecommendedRail, type CrownState } from './crownState';
import { crownHelp, crownHelperPrompt, crownOrder, crownPrompt, crownWork, crownWorkPriority } from './crownWork';

export { crownHeight, crownLaneNames, crownLanes, crownLayout, crownRouteNames } from './crownLayout';
export type { CrownActor, CrownCycle, CrownLane, CrownPhase, CrownRoute } from './crownLayout';
export { createCrown, crownProgress } from './crownState';
export type { CrownBallast, CrownBoss, CrownHelper, CrownOptions, CrownProgress, CrownRecord, CrownState, CrownThreat } from './crownState';
export { crownCarried } from './crownBallast';

export function retryCrown(state: CrownState) {
  const checkpoint = createCrown(state.options, crownProgress(state));
  return { ...checkpoint, tick: state.tick, gate: state.gate, attempts: state.attempts,
    notice: 'Crew has restocked the unsolved run. The secured outlets stay open.' };
}

export function stepCrown(previous: CrownState, actors: readonly CrownActor[], tick: number): CrownState {
  if (previous.phase === 'clear' || tick <= previous.tick) return previous;
  const solo = actors.length === 1;
  let state = crownMoveCarried({ ...previous, tick, hits: [], impulses: {} }, actors);
  const party = [...actors].sort((a, b) => crownWorkPriority(state, a) - crownWorkPriority(state, b) || a.id.localeCompare(b.id));
  let operatedWheel = false;
  for (const actor of party) {
    const wheel = crownWorkPriority(state, actor) === 1;
    if (wheel && operatedWheel) continue;
    state = crownWork(state, actor);
    operatedWheel ||= wheel;
    if (actor.cast && solo) state = crownOrder(state, solo);
  }
  state = crownAdvance(crownHelp(crownMoveCarried(state, party), solo));
  return crownConclude(crownImpact(crownRollBallast(state), party));
}

export type CrownGuide = { objective: string; detail: string; notice: string; prompt: string | null;
  warning: boolean; attack?: string; tool?: string };

function objective(state: CrownState) {
  if (state.phase === 'clear') return 'Bring the secured outlet record back to Salma in West Spring.';
  if (state.phase === 'settle') return state.lastAttempt === 'solved' ? 'The catch is secure. Let the track return to level.' : 'Wait on the side gallery as the crew resets this run.';
  if (state.phase === 'tell') return 'Clear the marked rails. Watch the threatened outlet from the side gallery.';
  if (state.phase === 'sweep') return state.threat?.echo ? 'Keep clear of the reversing backwash. Watch the chocked brace.'
    : 'Watch the ballast roll into the outlet catches from a side gallery.';
  if (!state.gate) return 'Deploy a redirect blade at the bronze wheel, or ask Jun to set it.';
  const lane = crownRecommendedRail(state), paired = crownCompanionRail(lane);
  if (state.cycle === 0) return state.ballast.some(ballast => ballast.status === 'loose')
    ? 'Call the lit rail from the east gallery, or ask Safi from outside the marked lane.'
    : `Lift ballast from the three entrance stands and set one weight in the ${crownLaneNames[lane]}.`;
  const loose = state.ballast.some(ballast => ballast.status === 'loose' && ballast.lane === lane);
  if (state.cycle === 1) {
    if (loose && state.ballast.some(ballast => ballast.status === 'chocked' && ballast.lane === paired)) {
      return `The ${crownLaneNames[paired]} chock is set. Call the ${crownLaneNames[lane]} from the gallery.`;
    }
    if (state.options.dispatch === 'cable') {
      const side = crownOutletSide(crownOther(state.gate));
      if (loose && crownHasReturnCradle(state, paired)) return `The cradle is hooked for the reverse catch. Call the ${crownLaneNames[lane]} from the gallery.`;
      if (crownTetheredCradle(state, paired) && !crownHasReturnCradle(state, paired)) {
        return `Move the cradle to the ${side} return stud on the ${crownLaneNames[paired]}, or brace that rail with a regular chock.`;
      }
      return `Load the ${crownLaneNames[lane]}. On the ${crownLaneNames[paired]}, tether the cradle with J at the ${side} stud or chock an ordinary weight.`;
    }
    return `Load the ${crownLaneNames[lane]}. Put a second weight in the ${crownLaneNames[paired]} and use J to chock it before calling.`;
  }
  if (loose && state.ballast.some(ballast => ballast.status === 'loose' && ballast.lane === paired)) {
    return `Both rails are loaded. Call the ${crownLaneNames[lane]} from the gallery.`;
  }
  if (state.ballast.some(ballast => ballast.material === 'cable cradle' && ballast.status === 'loose' && ballast.lane === paired) && state.records[1]?.cableCatch) {
    return `The cable cradle is already staged on the ${crownLaneNames[paired]}. Load the ${crownLaneNames[lane]} and call it for the split sweep.`;
  }
  return `Load a loose weight in the ${crownLaneNames[lane]} and another in the ${crownLaneNames[paired]}. Call the first rail for the split sweep.`;
}

function ballastSummary(state: CrownState, actor: CrownActor) {
  const held = crownCarried(state, actor.id), route = state.gate ?? crownPreferred(state.options);
  if (held?.material === 'cable cradle' && state.cycle === 1) return `Holding cable cradle · ${crownOutletSide(crownOther(route))} stud for backwash`;
  if (held) return `Holding ${held.material} · ${crownQualifies(state, held, route) ? 'fits' : 'too light or heavy for'} ${crownRouteNames[route]}`;
  const staged = state.ballast.filter(ballast => ballast.lane && (ballast.status === 'loose' || ballast.status === 'chocked' || ballast.status === 'tethered'));
  const caught = state.ballast.filter(ballast => ballast.status === 'caught' && ballast.outlet === route && crownQualifies(state, ballast, route)).length;
  const returnCatch = state.ballast.some(ballast => ballast.status === 'caught' && ballast.outlet === crownOther(route) && ballast.cableReleasedTick !== undefined);
  const summary = staged.map(ballast => `${crownLaneNames[ballast.lane!]} ${ballast.status === 'chocked' ? 'chocked'
    : ballast.status === 'tethered' ? `cradle hooked ${ballast.x < 0 ? 'west' : 'east'}`
    : crownQualifies(state, ballast, route) ? 'loaded' : 'load unsuitable'}`).join(' · ');
  const status = summary || (caught ? `Caught ${caught}` : 'Ballast at the rack');
  return returnCatch ? `${status} · Cradle caught on return` : status;
}

export function crownGuide(state: CrownState, actor: CrownActor, partySize = 1): CrownGuide {
  const nearby = crownNearestLoose(state, actor), threat = state.threat;
  const brace = crownBraceTool(state, nearby);
  const status = threat ? `${threat.echo ? 'Backwash' : 'Sweep'} toward ${crownRouteNames[threat.outlet]}` :
    state.gate ? `Blade to ${crownRouteNames[state.gate]}` : 'Blade parked';
  const remaining = Math.ceil(Math.max(0, state.until - state.tick) / 60);
  const timing = state.phase === 'tell' ? ` · Sweep in ${remaining}s` : state.phase === 'sweep' ? ` · Proof in ${remaining}s` : '';
  const dispatch = state.options.dispatch === 'cable' ? ' · Cable freight' : '';
  const detail = `${state.solved}/3 outlets secured · ${status}${timing} · ${ballastSummary(state, actor)}${dispatch}`;
  return { objective: objective(state), detail, notice: state.notice, prompt: crownPrompt(state, actor), warning: !!threat,
    attack: state.phase === 'settle' || state.phase === 'clear' ? undefined : brace, tool: crownHelperPrompt(state, partySize === 1) };
}
