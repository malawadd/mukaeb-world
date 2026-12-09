import { aimBellrootStomp, bellrootStompTicks, stepBellrootStomp } from './bellrootHazard';
import { bellrootInBand, bellrootKilnActive, bellrootKilnRoute, bellrootLayout, bellrootNear, bellrootPoses,
  bellrootTensionBand, bellrootWaterActive, bellrootWaterRoute, type BellrootActor, type BellrootOptions,
  type BellrootPhase, type BellrootPose, type BellrootRecord, type BellrootState } from './bellrootLayout';
import { bellrootFaces, bellrootFootingAt, bellrootSpareAvailable, bellrootTieBraced, bellrootWinchNames, workBellroot } from './bellrootWork';

export { bellrootLayout, bellrootPoses, bellrootTensionBand } from './bellrootLayout';
export { bellrootShelter, bellrootStompTicks } from './bellrootHazard';
export type { BellrootActor, BellrootOptions, BellrootPhase, BellrootPose, BellrootRoute, BellrootState, BellrootThreat } from './bellrootLayout';

const defaultOptions: BellrootOptions = { water: 'nursery', kiln: 'basins', span: 'brace', stock: 'living', dry: false };

export function createBellroot(options: Partial<BellrootOptions> = {}): BellrootState {
  return { options: { ...defaultOptions, ...options }, pose: 0, seated: 0, phase: 'rig', tick: 0, phaseStarted: 0, until: 0,
    route: null, tie: { carrier: null, route: null, fray: 0 }, threat: null, tension: 0, winch: 'slack', balancedTicks: 0,
    hits: [], struck: [], crewOrdered: false, waterUsed: false, brakeToolUsed: false, braceUsed: false,
    waterPose: null, brakeToolPose: null, bracePose: null, records: [],
    helpers: [{ id: 'bashir', job: 'winch', x: -2.7, y: 0, z: 11, yaw: Math.PI },
      { id: 'luma', job: 'anchor', x: 2.55, y: 0, z: 11, yaw: Math.PI }],
    notice: 'Take the marked tie. The two approach cleats are yours to choose.' };
}

function phase(state: BellrootState, next: BellrootPhase, duration = 0): BellrootState {
  return { ...state, phase: next, phaseStarted: state.tick, until: duration ? state.tick + duration : 0, balancedTicks: 0, struck: [] };
}

function resetRig(state: BellrootState) {
  return phase({ ...state, route: null, tie: { carrier: null, route: null, fray: 0 }, tension: 0,
    winch: 'slack', threat: null, hits: [] }, 'rig');
}

export function retryBellroot(state: BellrootState): BellrootState {
  if (state.phase === 'clear') return state;
  return { ...resetRig(state), helpers: createBellroot(state.options).helpers,
    notice: 'Crew back at the entrance. Every seated brake is still locked.' };
}

function tearTie(state: BellrootState) {
  return phase({ ...state, route: null, tie: { carrier: null, route: null, fray: 100 }, threat: null,
    tension: 0, winch: 'slack', notice: 'The tie parted. Salvage the clip from the cradle near the entrance.' }, 'recover');
}

function seatBrake(state: BellrootState) {
  if (!state.route) return state;
  const record: BellrootRecord = { pose: state.pose, route: state.route,
    water: bellrootWaterActive(state) ? state.options.water : null, kiln: bellrootKilnActive(state) ? state.options.kiln : null,
    spareBrace: state.bracePose === state.pose, finalTension: state.tension };
  const seated = state.seated + 1;
  const advanced = { ...state, seated, records: [...state.records, record] };
  if (seated >= 3) return phase({ ...advanced, threat: null, hits: [], notice: 'Three brakes seated. The tow drum is clear of the intake.' }, 'clear');
  return { ...resetRig(advanced), pose: seated as BellrootPose, notice: 'Brake seated. Take a fresh tie for the new pose.' };
}

function brakeStep(state: BellrootState, actors: readonly BellrootActor[]) {
  if (state.tick >= state.until) {
    const reset = phase({ ...state, threat: null, notice: 'The slot closed. Keep your tie and reset the pull for the next opening.' }, 'rig');
    return reset;
  }
  if (!state.route) return state;
  const slot = bellrootPoses[state.pose][state.route].brake;
  const reach = state.pose === 1 && state.route === 'upper' && state.options.span === 'high' ? 2.0 : 1.69;
  const workers = actors.filter(actor => actor.attack && bellrootNear(actor, slot, reach));
  if (!workers.length) return state;
  if (!workers.some(actor => bellrootFaces(actor, slot))) return { ...state, notice: 'Face the exposed copper slot to set its brake.' };
  if (!bellrootTieBraced(state, actors)) return { ...state, notice: 'The cleat needs support. Have a runner hold it or fit a brace.' };
  if (!bellrootInBand(state)) {
    return { ...state, notice: state.pose === 2 ? 'Relax the drum to its lower blue band and strike again.'
      : 'Set the winch in the blue band to keep the slot steady.' };
  }
  return seatBrake(state);
}

export function stepBellroot(previous: BellrootState, party: readonly BellrootActor[], tick: number): BellrootState {
  if (previous.phase === 'clear' || tick <= previous.tick || party.length === 0) return previous;
  const actors = party.length > 1 ? [...party].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0) : party;
  const state = workBellroot({ ...previous, tick, hits: [] }, actors);
  const pose = bellrootPoses[state.pose];
  if (state.route && state.tie.fray >= 100) return tearTie(state);
  switch (state.phase) {
    case 'rig': {
      const ready = state.route && bellrootInBand(state) && bellrootTieBraced(state, actors);
      const balancedTicks = ready ? state.balancedTicks + 1 : 0;
      if (balancedTicks < 15) return { ...state, balancedTicks };
      return phase({ ...state, threat: aimBellrootStomp(state, actors), notice: 'One leg lifted. Read the marked stomp lane.' }, 'windup', pose.windup);
    }
    case 'windup': {
      const aimed = { ...state, threat: aimBellrootStomp(state, actors) };
      return tick >= state.until ? phase({ ...aimed, notice: 'Lane locked. Step out of it, then close on the copper slot.' }, 'locked', pose.lock) : aimed;
    }
    case 'locked':
      return tick >= state.until ? phase(state, 'stomp', bellrootStompTicks) : state;
    case 'stomp': {
      const impacted = stepBellrootStomp(state, actors);
      if (impacted.route && impacted.tie.fray >= 100) return tearTie(impacted);
      if (tick < state.until) return impacted;
      const duration = pose.brake + (bellrootKilnActive(state) ? 138 : 0);
      return phase({ ...impacted, threat: null, notice: state.pose === 2
        ? 'The drum tilted. Slacken to the new band and strike the open slot.' : 'The slot opened. Face it and set the brake.' }, 'brake', duration);
    }
    case 'brake': return brakeStep(state, actors);
    case 'recover': return state;
  }
  return state;
}

function actionPrompt(state: BellrootState, actor: BellrootActor) {
  if (state.phase === 'clear') return 'Return to West Spring';
  if (state.phase === 'recover' && bellrootNear(actor, bellrootLayout.clip, 2.35)) return 'Salvage the torn clip';
  if (state.route && bellrootNear(actor, bellrootLayout.winch, 2.2)) {
    const next = state.winch === 'slack' ? 'wind' : state.winch === 'wind' ? 'hold' : 'slack';
    return state.crewOrdered ? null : `Set winch to ${bellrootWinchNames[next]}`;
  }
  if (state.phase !== 'rig') return null;
  if (bellrootNear(actor, bellrootLayout.toolBench, 2.05) && !state.waterUsed) {
    return state.options.water === 'nursery' ? 'Rig the reed curtain' : 'Connect the lifting jack';
  }
  const footing = bellrootFootingAt(state, actor);
  if (footing && state.tie.carrier === actor.id && !state.route) return `Tie off at the ${footing} cleat`;
  if (footing && state.route === footing && state.tension <= 12) return 'Unclip the tie';
  if (!state.tie.carrier && !state.route && bellrootNear(actor, bellrootLayout.rack, 2.2)) return 'Take the marked tie';
  return null;
}

function objective(state: BellrootState) {
  const title = bellrootPoses[state.pose].title;
  switch (state.phase) {
    case 'rig': return state.route ? `${title}: brace the tie and hold the winch inside the blue band.`
      : state.tie.carrier ? `${title}: carry the marked tie to an upper or lower cleat.` : `${title}: take a marked tie from the rack.`;
    case 'windup': return `${title}: the raised leg shows where the stomp is aiming.`;
    case 'locked': return 'The lane is locked. Move sideways to clear it.';
    case 'stomp': return 'Stay off the marked stone until the drum settles.';
    case 'brake': return state.pose === 2 && !bellrootInBand(state) ? 'Slacken the winch to the new band. Get to the exposed slot.'
      : `Face the ${state.route} copper slot and strike with J.`;
    case 'recover': return 'Recover the clip at the cradle near the entrance.';
    case 'clear': return 'Bring the rescued stock to Nahla’s cutting shelter.';
  }
}

export function bellrootGuide(state: BellrootState, actor: BellrootActor) {
  const band = bellrootTensionBand(state);
  const supplies = bellrootNear(actor, bellrootLayout.toolBench, 2.05) && state.phase === 'rig' && !state.brakeToolUsed;
  const brace = bellrootSpareAvailable(state) && state.phase === 'rig' && state.route && bellrootFootingAt(state, actor) === state.route;
  const attachment = state.options.kiln === 'basins' ? 'glazed sleeve' : 'heat clamp';
  const tool = supplies ? `Fit ${attachment}` : brace ? 'Seat spare brace' : state.crewOrdered ? 'Recall crew' : 'Assign crew';
  const action = supplies ? `K fits the ${attachment} for the ${bellrootKilnRoute(state.options)} brake.`
    : brace ? 'K fits the spare brace.' : state.crewOrdered ? 'K recalls the crew.' : 'K sends Bashir to the winch and Luma to the selected cleat.';
  return { objective: objective(state), detail: `Brakes ${state.seated}/3 · Winch ${bellrootWinchNames[state.winch]} · Tension ${Math.round(state.tension)} (${band.low}–${band.high}) · Fray ${Math.round(state.tie.fray)}. ${action}`,
    prompt: actionPrompt(state, actor), tool, notice: state.notice, warning: state.phase === 'locked' || state.phase === 'stomp' || state.tie.fray > 64 };
}
