import { failThreadglassTrace, pinThreadglassTrace, releaseThreadglassTrace, reuseThreadglassTrace, startThreadglassTrace } from './threadglassTrace';
import { threadglassFinalPlate, type ThreadglassState } from './threadglassState';
import { threadglassDistance, threadglassLayout as at, threadglassModes, threadglassNear, threadglassOnKnotEye, threadglassPlateName, threadglassReaders,
  type ThreadglassActor, type ThreadglassMode, type ThreadglassPlate, type ThreadglassReader } from './threadglassLayout';

type Action = { type: 'read'; reader: ThreadglassReader; label: string }
  | { type: 'mode'; mode: ThreadglassMode; label: string }
  | { type: 'pin' | 'lock' | 'reuse' | 'resin' | 'take' | 'deliver'; label: string };

export function threadglassAction(state: ThreadglassState, actor: ThreadglassActor): Action | undefined {
  if (state.phase === 'survey') {
    const reader = threadglassReaders.find(side => !state.readers[side] && threadglassNear(actor, at.readers[side]));
    if (reader) return { type: 'read', reader, label: `Read the ${reader} fabric strip` };
  }
  if (state.phase === 'return') {
    if (state.folio.kind === 'ready' && threadglassNear(actor, state.folio)) return { type: 'take', label: 'Lift the released folio' };
    if (state.folio.carrier === actor.id && threadglassNear(actor, at.worktable)) return { type: 'deliver', label: 'Set the folio on the south worktable' };
  }
  if (state.phase !== 'archive') return;
  const final = threadglassFinalPlate(state);
  if (final && state.activePlate === final && threadglassNear(actor, at.latches[final])) {
    return { type: 'lock', label: `Lock the ${final} latch` };
  }
  const trace = state.trace;
  if (trace.status === 'recording') {
    const tail = trace.samples.at(-1);
    if (trace.mode === 'knot' && tail && threadglassNear(actor, tail, 1.2) && !trace.samples.some(sample => sample.knot)) {
      const position = trace.owner === actor.id ? actor : tail;
      const atEye = final && threadglassOnKnotEye(position, final);
      return { type: 'pin', label: atEye ? `Tie this footprint to the ${final} latch` : 'Pin a pause into this footprint' };
    }
    return;
  }
  if (trace.status === 'armed' || trace.status === 'failed') {
    if (trace.reusable && state.warden.phase === 'idle' && threadglassNear(actor, at.traceStart, 1.65)) {
      return { type: 'reuse', label: 'Replay the same footsteps' };
    }
    const mode = threadglassModes.find(option => threadglassNear(actor, at.modes[option]));
    if (mode) return { type: 'mode', mode, label: mode === 'line' ? 'Select running chalk' : 'Select knot chalk' };
    if (state.resin === 'available' && threadglassNear(actor, at.resinDesk, 1.5)) return { type: 'resin', label: 'Prepare the seed resin' };
  }
}

function traceCommand(state: ThreadglassState, actor: ThreadglassActor) {
  if (state.phase !== 'archive') return;
  if (state.trace.status === 'recording') return state.trace.owner === actor.id ? 'release' : undefined;
  if (!threadglassNear(actor, at.traceStart, 1.65)) return;
  if (state.warden.phase === 'approach' || state.warden.phase === 'replay') return 'recall';
  if (state.warden.phase === 'idle') return 'record';
}

const traceLabels = { release: 'Release the recorded trail', recall: 'Recall the Warden', record: 'Start recording footsteps' };

export function threadglassAttack(state: ThreadglassState, actor: ThreadglassActor) {
  const command = traceCommand(state, actor);
  return command ? traceLabels[command] : undefined;
}

function keeperTarget(state: ThreadglassState, partySize: number) {
  return state.phase === 'archive' && partySize === 1 && !state.helper ? threadglassFinalPlate(state) : null;
}

export function threadglassTool(state: ThreadglassState, partySize: number) {
  const final = keeperTarget(state, partySize);
  return final ? `Send keeper to ${final} latch` : undefined;
}

function seatLatch(state: ThreadglassState): ThreadglassState {
  const final = threadglassFinalPlate(state), resinUsed = state.resin === 'used' || undefined;
  if (!final || state.activePlate !== final || state.beat === 3) return state;
  const beat = (state.beat + 1) as 1 | 2 | 3;
  const notice = beat === 3 ? 'The Crown seal released the folio. Lift it and carry it to the south worktable.'
    : `${threadglassPlateName(final)} latch locked. Check the next plate order and record a fresh trail.`;
  const next: ThreadglassState = { ...state, beat, phase: beat === 3 ? 'return' : 'archive', prefix: 0, retained: 0, activePlate: null,
    helper: null, trace: { ...state.trace, status: 'armed', owner: null, pauseUntil: 0, endUntil: 0, latchHold: null },
    warden: { ...state.warden, phase: 'returning', target: null }, notice,
    checkpoint: beat === 3 ? { phase: 'return', beat, resinUsed } : { phase: 'archive', beat, resinUsed } };
  return beat === 3 ? { ...next, folio: { ...state.folio, kind: 'ready' } } : next;
}

function workAction(state: ThreadglassState, actor: ThreadglassActor, action: Action, party: readonly ThreadglassActor[]): ThreadglassState {
  switch (action.type) {
    case 'read': {
      const readers = { ...state.readers, [action.reader]: true };
      const notice = action.reader === 'west' ? 'The west strip shows a moving line. Recorded footsteps keep their original pace.'
        : 'The east strip shows a knot. On a gold eye, it holds the Warden while the latch worker approaches.';
      return readers.west && readers.east ? { ...state, readers, phase: 'archive', checkpoint: { phase: 'archive', beat: 0 },
        notice: `${notice} Both arches are open.` } : { ...state, readers, notice };
    }
    case 'mode': return { ...state, mode: action.mode, notice: action.mode === 'line'
      ? 'Running chalk selected. Hold still on the final plate to record a longer latch opening.'
      : 'Knot chalk selected. At the gold eye, E ties the Warden to that footprint until the latch worker arrives. Elsewhere it pins a short pause.' };
    case 'resin': return { ...state, resin: 'ready', notice: 'Seed resin is ready. It keeps one imprinted plate if that replay fails.' };
    case 'pin': {
      const author = party.find(member => member.id === state.trace.owner);
      return author ? pinThreadglassTrace(state, author) : state;
    }
    case 'lock': return seatLatch(state);
    case 'reuse': return reuseThreadglassTrace(state);
    case 'take': return { ...state, folio: { kind: 'carried', carrier: actor.id, x: actor.x, z: actor.z },
      notice: 'The folio is in hand. Walk it back through either arch to the south worktable.' };
    case 'deliver': return { ...state, phase: 'clear', folio: { ...at.worktable, kind: 'delivered', carrier: null },
      checkpoint: { phase: 'clear', beat: 3, resinUsed: state.resin === 'used' || undefined }, notice: 'The three imprint proofs and the borrowed folio reached the worktable.' };
  }
}

function workAttack(state: ThreadglassState, actor: ThreadglassActor): ThreadglassState {
  switch (traceCommand(state, actor)) {
    case 'release': return releaseThreadglassTrace(state, actor);
    case 'record': return startThreadglassTrace(state, actor);
    case 'recall': return failThreadglassTrace(state, 'The replay was recalled. Look over the footprints and decide whether to reuse them.', true);
    default: return state;
  }
}

const helperStart = { x: 1.3, z: 12.6 };

function helperPath(plate: ThreadglassPlate) {
  const x = at.gates[plate === 'west' ? 'west' : 'east'].x;
  return [{ x, z: 6.4 }, { x, z: 2.5 }, at.latches[plate]];
}

export function advanceThreadglassHelper(state: ThreadglassState): ThreadglassState {
  const helper = state.helper;
  if (!helper) return state;
  if (helper.ready) return state.activePlate === helper.plate ? seatLatch(state) : state;
  const path = helperPath(helper.plate), target = path[helper.leg];
  const distance = threadglassDistance(helper, target);
  if (distance <= .16) {
    const leg = helper.leg + 1;
    return { ...state, helper: { ...helper, leg, ready: leg >= path.length },
      notice: leg >= path.length ? `The keeper reached the ${helper.plate} latch and is waiting for the Warden.` : state.notice };
  }
  const dx = target.x - helper.x, dz = target.z - helper.z;
  return { ...state, helper: { ...helper, x: helper.x + dx * .154 / distance, z: helper.z + dz * .154 / distance, heading: Math.atan2(dx, dz) } };
}

export function workThreadglass(previous: ThreadglassState, party: readonly ThreadglassActor[]) {
  let state = previous;
  const used = new Set<string>();
  for (const actor of party) {
    const action = actor.interact ? threadglassAction(state, actor) : undefined;
    const key = action?.type === 'read' ? action.reader : action?.type;
    if (action && key && !used.has(key)) {
      state = workAction(state, actor, action, party);
      used.add(key);
    }
    const final = actor.cast ? keeperTarget(state, party.length) : null;
    if (final) {
      state = { ...state, helper: { ...helperStart, y: 0, plate: final, heading: Math.PI, leg: 0, ready: false },
        notice: `The keeper is walking to the ${final} latch.` };
    }
    if (actor.attack && !used.has('ring')) {
      const next = workAttack(state, actor);
      if (next !== state) used.add('ring');
      state = next;
    }
  }
  return state;
}
