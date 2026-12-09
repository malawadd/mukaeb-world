import { advanceGlassbackTram, glassbackAim, moveGlassbackCharge } from './glassbackHazard';
import { glassbackDistance, glassbackLayout as layout, glassbackMotion, glassbackNear,
  type GlassbackActor, type GlassbackBeat, type GlassbackOptions, type GlassbackPhase, type GlassbackState } from './glassbackLayout';
import { glassbackBell, glassbackCanCalm, glassbackWorkPoint, workGlassback } from './glassbackWork';

export { glassbackGuide } from './glassbackGuide';
export { glassbackBeats, glassbackLayout } from './glassbackLayout';
export { glassbackBrace } from './glassbackWork';
export type { GlassbackActor, GlassbackOptions, GlassbackPhase, GlassbackState, GlassbackSide, GlassbackThreat } from './glassbackLayout';

const defaults: GlassbackOptions = { load: 'light', gallery: 'quiet', orchard: 'reserve' };
const apronBrief = [
  'The Matron follows the echo. Aim a shutter toward the bell you want to ring.',
  'The freight clamp is free. Aim a shutter at one of the next bells to crack the brittle crust.',
  'The first two rail sections are clear. Approach a den bell slowly with the shutters dark for a quiet lead.',
  'The Matron is in her den and the line is clear.',
] as const;

export function createGlassback(options: Partial<GlassbackOptions> = {}, cleared: GlassbackState['cleared'] = 0): GlassbackState {
  const strength = Number.isFinite(options.integrity) ? options.integrity! : 100;
  return { options: { ...defaults, ...options }, cleared, beat: Math.min(cleared, 2) as GlassbackBeat, phase: cleared === 3 ? 'clear' : 'setup',
    tick: 0, phaseStarted: 0, until: 0, matron: { ...(cleared === 3 ? layout.dens.west : layout.home), y: 0, yaw: 0 }, threat: null,
    tram: { x: 0, y: 0, z: layout.tramStops[cleared], integrity: Math.min(100, Math.max(15, strength)) },
    hits: [], struck: [], lit: null, lure: null, ordered: null, litAtLock: false, freightHit: false, dampedUntil: 0,
    supply: 'available', repairs: 0, records: [],
    helpers: [{ id: 'roya', job: 'shutter', x: -2.5, y: 0, z: 12.1, yaw: Math.PI },
      { id: 'zayd', job: 'runner', x: 2.5, y: 0, z: 12.1, yaw: Math.PI }],
    notice: apronBrief[cleared] };
}

function phase(state: GlassbackState, next: GlassbackPhase, duration = 0): GlassbackState {
  return { ...state, phase: next, phaseStarted: state.tick, until: duration ? state.tick + duration : 0 };
}

function reset(state: GlassbackState, notice: string) {
  return phase({ ...state, lure: null, litAtLock: false, freightHit: false, threat: null, hits: [], struck: [], notice }, 'setup');
}

function readEcho(state: GlassbackState) {
  const threat = glassbackAim(state);
  if (!threat) return state;
  const yaw = Math.atan2(threat.to.x - threat.from.x, threat.to.z - threat.from.z);
  return { ...state, threat, matron: { ...state.matron, yaw } };
}

export function retryGlassback(state: GlassbackState): GlassbackState {
  if (state.phase === 'clear') return state;
  const fresh = createGlassback(state.options, state.cleared);
  return reset({ ...state, matron: fresh.matron, tram: { ...fresh.tram, integrity: Math.max(45, state.tram.integrity) },
    helpers: fresh.helpers, ordered: null, lit: null, dampedUntil: 0, repairs: state.repairs + 1 },
  'Freight righted at the entrance. The rail sections you freed stay clear.');
}

function acceptWork(state: GlassbackState) {
  if (!state.lure) return state;
  const { beat, lure } = state;
  const cleared = (beat + 1) as GlassbackState['cleared'];
  const records = [...state.records, { beat, side: lure, quiet: beat === 2 && !state.litAtLock, integrity: state.tram.integrity }];
  if (cleared === 3) return phase({ ...state, cleared, records, threat: null, notice: 'The Matron has backed into the den. The freight line is clear.' }, 'clear');
  const notice = cleared === 1 ? 'Clamp free. The tram is rolling to the iron seam.' : 'Splinter removed. The tram is rolling to the shaded den.';
  return reset({ ...state, cleared, records, beat: cleared as GlassbackBeat, ordered: null }, notice);
}

function beginSetup(state: GlassbackState, actors: readonly GlassbackActor[]) {
  const quiet = actors.find(actor => actor.interact && glassbackCanCalm(state, actor));
  const quietSide = quiet && glassbackBell(state, quiet);
  if (quietSide) {
    const bait = state.options.orchard === 'reserve' && state.supply === 'ready';
    return phase({ ...state, lure: quietSide, litAtLock: false, supply: bait ? 'used' : state.supply,
      notice: bait ? 'The Matron is taking the reserve shoot into its den.' : 'The Matron is heading into the dark den. Walk while it settles.' }, 'calming');
  }
  const caller = actors.find(actor => actor.attack && glassbackBell(state, actor));
  const lure = caller && glassbackBell(state, caller);
  if (!lure) {
    if (state.beat === 2 && actors.some(actor => actor.interact && glassbackBell(state, actor))) {
      return { ...state, notice: state.lit ? 'Close the lit shutter for a quiet lead.' : 'Approach the den bell without running.' };
    }
    return { ...state, matron: glassbackMotion(state.matron, layout.home, .085) };
  }
  const listening = phase({ ...state, lure, struck: [], freightHit: false,
    notice: state.lit === lure ? 'The Matron heard the bell. Step sideways when its charge locks.'
      : 'The Matron is searching for the echo. Aim a shutter at that bell before it locks.' }, 'listening', state.options.gallery === 'rough' ? 104 : 128);
  return readEcho(listening);
}

function finishPass(state: GlassbackState) {
  if (state.tram.integrity <= 0) {
    return phase({ ...state, threat: null, ordered: null, notice: 'The tram tipped. Use the recovery crank on the entrance apron.' }, 'recover');
  }
  if (!state.litAtLock) return reset(state, 'The echo went into the rail. Aim at the same side as the bell and try again.');
  if (state.beat === 2) return phase({ ...state, threat: null, notice: 'The Matron is following the light into the den.' }, 'calming');
  const braced = state.dampedUntil > state.tick;
  const notice = state.beat === 0 ? braced ? 'The damper is holding the center clamp open. Release it with E.'
    : 'The rail is clear. Follow the cyan arrows to release the center clamp with E.'
    : `The ${state.lure} crust cracked. Pry out its bright splinter with J.`;
  const duration = state.beat === 1 ? 0 : (state.options.gallery === 'rough' ? 420 : 487) + (braced ? 255 : 0);
  return phase({ ...state, threat: null, notice }, 'opening', duration);
}

function settling(state: GlassbackState, actors: readonly GlassbackActor[]) {
  if (!state.lure) return reset(state, 'Lead the Matron toward one of the side dens.');
  const baited = state.options.orchard === 'reserve' && state.supply === 'used';
  const disturbed = !baited && actors.some(actor => actor.run && glassbackDistance(actor, state.matron) < 4.3);
  if (!state.litAtLock && disturbed) return reset(state, 'The Matron heard running. Approach the den bell at a walk and try again.');
  const den = layout.dens[state.lure];
  const matron = glassbackMotion(state.matron, den, state.litAtLock ? .23 : baited ? .195 : .154);
  return glassbackDistance(matron, den) < .02
    ? phase({ ...state, matron, notice: 'The Matron settled. Release the rail latch at the center pin.' }, 'opening')
    : { ...state, matron };
}

export function stepGlassback(previous: GlassbackState, party: readonly GlassbackActor[], tick: number): GlassbackState {
  if (tick <= previous.tick) return previous;
  if (previous.phase === 'clear') return advanceGlassbackTram({ ...previous, tick, hits: [] });
  if (party.length === 0) return previous;
  const actors = party.length > 1 ? [...party].sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0) : party;
  const next = advanceGlassbackTram({ ...previous, tick, hits: [] });
  if (next.phase === 'recover') {
    return actors.some(actor => actor.interact && glassbackNear(actor, layout.recovery, 2.2)) ? retryGlassback(next) : next;
  }
  const state = workGlassback(next, actors);
  switch (state.phase) {
    case 'setup': return beginSetup(state, actors);
    case 'listening': {
      const aimed = readEcho(state);
      if (tick < state.until) return aimed;
      return phase({ ...aimed, litAtLock: aimed.lure === aimed.lit,
        notice: aimed.lure === aimed.lit ? 'The side lane locked. Dodge toward clear ground.' : 'The freight lane locked. Clear it or use the apron.' }, 'locked', 51);
    }
    case 'locked': return tick >= state.until ? phase(state, 'charge') : state;
    case 'charge': {
      const moved = moveGlassbackCharge(state, actors);
      return moved.finished ? finishPass(moved.state) : moved.state;
    }
    case 'calming': return settling(state, actors);
    case 'opening': {
      const tool = glassbackWorkPoint(state);
      if (state.until && tick >= state.until) return reset(state, 'The approach closed. Ring the bell again when the shutter is in place.');
      if (tool && actors.some(actor => (state.beat === 1 ? actor.attack : actor.interact) && glassbackNear(actor, tool, 2.1))) return acceptWork(state);
      return state;
    }
    default: return state;
  }
}
