import type { Point } from '../../free-roam/sim/types';
import { emptyThreadglassTrace, threadglassCapacity, threadglassFinalPlate, threadglassNextPlate, threadglassPlan,
  type ThreadglassKnotHold, type ThreadglassSample, type ThreadglassState, type ThreadglassWarden } from './threadglassState';
import { threadglassBlocked, threadglassDistance, threadglassLayout as at, threadglassNear, threadglassOnKnotEye, threadglassPlateName,
  threadglassPlates, type ThreadglassActor } from './threadglassLayout';

const sampleTicks = 3;
const knotSlackTicks = 330;
const knotWorkTicks = 90;
const pointOf = (point: Point) => ({ x: point.x, z: point.z });
const face = (from: Point, to: Point) => Math.atan2(to.x - from.x, to.z - from.z);

export function startThreadglassTrace(state: ThreadglassState, actor: ThreadglassActor): ThreadglassState {
  return { ...state, prefix: state.retained, activePlate: null,
    trace: { ...emptyThreadglassTrace(state.mode), status: 'recording', owner: actor.id, started: state.tick, samples: [{ ...pointOf(actor), at: 0 }] },
    notice: state.mode === 'knot' ? 'Footsteps are recording. Tie a footprint on the final plate’s gold eye to hold the Warden there.'
      : 'Footsteps are recording. Walk the marks in order and end beside the final plate. J releases the Warden.' };
}

export function failThreadglassTrace(state: ThreadglassState, notice: string, mayReuse = false): ThreadglassState {
  const retain = state.resin === 'ready' && state.prefix > state.retained && state.beat !== 0 && state.beat !== 3;
  const retained = retain ? Math.min(1, state.prefix) : state.retained;
  const checkpoint = retain && state.beat !== 3 ? { phase: 'archive' as const, beat: state.beat, resinUsed: true, retained } : state.checkpoint;
  const trace = { ...state.trace, status: 'failed' as const, owner: null, reusable: mayReuse && state.trace.reachedFinal,
    pauseUntil: 0, endUntil: 0, latchHold: null };
  const warden = state.warden.phase === 'idle' ? state.warden : { ...state.warden, phase: 'returning' as const, target: null };
  return { ...state, trace, warden, checkpoint, retained, resin: retain ? 'used' : state.resin, prefix: retained, activePlate: null,
    faults: state.faults + 1, notice: retain ? `${notice} Seed resin kept the first impression for the next pass.` : notice };
}

function updateSamples(state: ThreadglassState, actor: ThreadglassActor, pin = false): ThreadglassState {
  const trace = state.trace, last = trace.samples.at(-1);
  const elapsed = state.tick - trace.started;
  if (!last || elapsed === last.at || (!pin && elapsed - last.at < sampleTicks)) return state;
  if (threadglassDistance(last, actor) > Math.max(.5, (elapsed - last.at) * .135)) {
    return failThreadglassTrace(state, 'The chalk skipped a step. Return to the recording ring and make a continuous trail.');
  }
  const sample = { ...pointOf(actor), at: elapsed };
  return { ...state, trace: { ...trace, samples: [...trace.samples, sample] } };
}

function release(state: ThreadglassState): ThreadglassState {
  const trace = state.trace, home = trace.samples[0];
  if (!home || !trace.samples.some(sample => threadglassDistance(home, sample) > 1.8)) {
    return failThreadglassTrace(state, 'The strip holds no usable trail. Walk from the recording ring through the marked plates.');
  }
  return { ...state, prefix: state.retained, trace: { ...trace, status: 'recorded', owner: null, clock: 0, index: 0,
      pauseUntil: 0, endUntil: 0, reachedFinal: false, reusable: false, latchHold: null },
    warden: { ...state.warden, phase: 'approach', target: home }, notice: 'The Warden is walking to the first footprint. Follow its replay and work the final latch.' };
}

export function reuseThreadglassTrace(state: ThreadglassState): ThreadglassState {
  if (state.trace.status !== 'failed' || !state.trace.reusable || state.warden.phase !== 'idle') return state;
  return release(state);
}

export function releaseThreadglassTrace(state: ThreadglassState, actor: ThreadglassActor) {
  const next = updateSamples(state, actor);
  return next.trace.status === 'failed' ? next : release(next);
}

export function pinThreadglassTrace(state: ThreadglassState, actor: ThreadglassActor) {
  const next = updateSamples(state, actor, true);
  if (next.trace.status !== 'recording') return next;
  const last = next.trace.samples.at(-1);
  if (!last) return next;
  const plate = threadglassFinalPlate(next);
  const tied = plate && threadglassOnKnotEye(last, plate);
  return { ...next, trace: { ...next.trace, samples: [...next.trace.samples.slice(0, -1), { ...last, knot: true }] },
    notice: tied ? `Footprint tied to the ${threadglassPlateName(plate)} latch. Walk on toward the handle before releasing the trail.`
      : 'Pause pinned. The Warden will linger here, then follow the rest of the trail.' };
}

export function recordThreadglassTrace(state: ThreadglassState, party: readonly ThreadglassActor[]) {
  if (state.trace.status !== 'recording') return state;
  const author = party.find(actor => actor.id === state.trace.owner);
  if (!author) return failThreadglassTrace(state, 'The recorder left the trail. Another worker can start at the ring.');
  const next = updateSamples(state, author);
  return next.trace.status === 'recording' && next.tick - next.trace.started >= threadglassCapacity(next.supply) ? release(next) : next;
}

function walkWarden(warden: ThreadglassWarden, target: Point, speed: number): ThreadglassWarden {
  const distance = threadglassDistance(warden, target);
  const step = Math.min(1, speed / Math.max(distance, .001));
  return { ...warden, x: warden.x + (target.x - warden.x) * step, z: warden.z + (target.z - warden.z) * step,
    heading: distance > .001 ? face(warden, target) : warden.heading, target };
}

function pointAt(samples: readonly ThreadglassSample[], index: number, clock: number) {
  while (index + 1 < samples.length && samples[index + 1].at <= clock) index++;
  const sample = samples[index], tail = samples[index + 1];
  const amount = tail ? (clock - sample.at) / (tail.at - sample.at) : 0;
  return { index, sample, point: tail ? { x: sample.x + (tail.x - sample.x) * amount, z: sample.z + (tail.z - sample.z) * amount }
    : pointOf(sample) };
}

function walkBack(state: ThreadglassState): ThreadglassState {
  const { trace, warden } = state;
  let index = trace.index;
  let target = trace.samples[index] ?? at.wardenHome;
  while (index >= 0 && threadglassDistance(warden, target) < .27) target = trace.samples[--index] ?? at.wardenHome;
  const next = walkWarden(warden, target, .32);
  if (index < 0 && threadglassDistance(next, at.wardenHome) < .05) return { ...state, warden: { ...next, phase: 'idle', target: null }, trace: { ...trace, index: 0 } };
  return { ...state, warden: next, trace: { ...trace, index } };
}

function testPlate(state: ThreadglassState): ThreadglassState {
  const contact = threadglassPlates.find(plate => threadglassNear(state.warden, at.plates[plate], 1.22));
  if (!contact) return state.activePlate ? { ...state, activePlate: null } : state;
  const plan = threadglassPlan(state), expected = threadglassNextPlate(state);
  if (contact !== expected) {
    if (plan.slice(0, state.prefix).includes(contact)) return { ...state, activePlate: null };
    return failThreadglassTrace(state, `The Warden touched ${threadglassPlateName(contact)} before ${expected ? threadglassPlateName(expected) : 'the next imprint'}. Record the listed order.`);
  }
  if (state.prefix === plan.length - 1) {
    return { ...state, activePlate: contact, trace: { ...state.trace, reachedFinal: true },
      notice: `The Warden is on ${threadglassPlateName(contact)}. Lock the matching latch while it is here.` };
  }
  return { ...state, prefix: state.prefix + 1, activePlate: null,
    notice: `${threadglassPlateName(contact)} imprinted. The same trail must lead on to ${threadglassPlateName(plan[state.prefix + 1])}.` };
}

function holdKnot(state: ThreadglassState, hold: ThreadglassKnotHold, party: readonly ThreadglassActor[]): ThreadglassState {
  const name = threadglassPlateName(hold.plate);
  if (state.tick >= hold.until) return failThreadglassTrace(state, `The ${name} knot slipped before the latch locked. Ready a keeper or get closer, then replay the same footsteps.`, true);
  if (hold.phase === 'working' || !party.some(actor => threadglassNear(actor, at.latches[hold.plate]))) return state;
  return { ...state, trace: { ...state.trace, latchHold: { ...hold, phase: 'working', until: state.tick + knotWorkTicks } },
    notice: `The knot is pulling taut. Lock the ${name} latch now.` };
}

export function advanceThreadglassWarden(state: ThreadglassState, party: readonly ThreadglassActor[]): ThreadglassState {
  const { warden, trace } = state;
  if (warden.phase === 'idle') return state;
  if (warden.phase === 'returning') return walkBack(state);
  if (warden.phase === 'approach') {
    const first = trace.samples[0], next = walkWarden(warden, first, .17);
    if (threadglassDistance(next, first) > .03) return { ...state, warden: next };
    return { ...state, warden: { ...next, phase: 'replay' }, trace: { ...trace, status: 'playing' } };
  }
  if (trace.latchHold) return holdKnot(state, trace.latchHold, party);
  if (trace.endUntil) return state.tick < trace.endUntil ? state : failThreadglassTrace(state, trace.reachedFinal
    ? 'The final latch was missed. Ready a keeper and reuse the trail from the ring, or record a new one.'
    : `The trail ended before ${threadglassPlateName(threadglassNextPlate(state) ?? 'crown')}. Extend the next trail through that plate.`, true);
  if (state.tick < trace.pauseUntil) return state;
  const clock = trace.clock + 1, { index, sample, point } = pointAt(trace.samples, trace.index, clock);
  if (threadglassBlocked('archive', point, at.wardenRadius)) {
    return failThreadglassTrace(state, 'The Warden clipped the edge of the trail. Guide it through the middle of the arch.');
  }
  const moved = threadglassDistance(warden, point) > .001;
  const next = { ...warden, ...point, heading: moved ? face(warden, point) : warden.heading, target: point };
  const newlyPinned = sample.knot && (index !== trace.index || trace.clock === 0);
  const pauseUntil = newlyPinned ? state.tick + 105 : 0;
  const endUntil = index === trace.samples.length - 1 ? state.tick + (state.supply === 'felt' ? 145 : 95) + (sample.knot ? 70 : 0) : 0;
  const tested = testPlate({ ...state, warden: next, trace: { ...trace, clock, index, pauseUntil, endUntil } });
  const final = tested.activePlate;
  if (!newlyPinned || !final || !threadglassOnKnotEye(sample, final)) return tested;
  return { ...tested, trace: { ...tested.trace, pauseUntil: 0, endUntil: 0, latchHold: { plate: final, phase: 'waiting', until: state.tick + knotSlackTicks } },
    notice: `The knot is holding the Warden at ${threadglassPlateName(final)}. Reach that latch before it slips.` };
}
