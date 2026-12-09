import type { Point } from '../../free-roam/sim/types';
import {
  loomChargeLimit, loomDistance, loomLayout, loomLiftNotch, loomNear, loomNearest, loomPinNames,
  type LoomActor, type LoomMirrorId, type LoomPin, type LoomStation, type LoomShutter,
} from './loomLayout';
import { loomChangeMirror, loomInitialMirrors, loomPark, type LoomMirror, type LoomState } from './loomState';

type LoomAction = { station: LoomStation } | { mirror: LoomMirrorId } | { pin: LoomPin } | null;
const pins = Object.entries(loomLayout.pins) as [LoomPin, Point][];
const stations = Object.entries(loomLayout.stations) as [LoomStation, Point][];
const stationPriority = .18;
const nextShutter: Record<LoomShutter, LoomShutter> = { narrow: 'wide', wide: 'closed', closed: 'narrow' };
export const loomHeld = (state: LoomState, actor: LoomActor) => state.mirrors.find(mirror => mirror.owner === actor.id);

function stationActive(state: LoomState, station: LoomStation) {
  if (station === 'amber') return state.phase === 'proof' && !state.armed;
  if (station === 'lift') return state.phase === 'batch' && !state.latch && state.lift >= loomLiftNotch;
  if (station === 'blue' || station === 'polish') return false;
  if (station === 'inspect') return state.phase === 'inspect' || state.phase === 'batch' && (state.marks.amber || state.marks.blue);
  if (station === 'freight') return !!state.options.freight && state.phase === 'batch';
  if (station === 'diffuser') return state.phase === 'batch';
  return true;
}

export function loomInteraction(state: LoomState, actor: LoomActor): LoomAction {
  const carried = loomHeld(state, actor);
  if (carried) {
    const openPins = pins.filter(([id]) => !(state.prism && id === 'west-line') &&
      !state.mirrors.some(mirror => !mirror.owner && mirror.pin === id));
    const pin = loomNearest(actor, openPins);
    return pin ? { pin } : null;
  }
  const mirror = loomNearest(actor, state.mirrors.filter(value => !value.owner).map(value => [value.id, value]));
  const station = loomNearest(actor, stations.filter(([id]) => stationActive(state, id)));
  if (station && (!mirror || loomDistance(actor, loomLayout.stations[station]) <=
    loomDistance(actor, state.mirrors.find(value => value.id === mirror)!) + stationPriority)) return { station };
  return mirror ? { mirror } : null;
}

function gradeReady(state: LoomState) {
  return state.marks.amber && state.marks.blue ? 'paired' : 'repair';
}

function stationPrompt(state: LoomState, id: LoomStation) {
  if (id === 'shutter') return { narrow: 'Widen the shutter', wide: 'Close the shutter', closed: 'Open the narrow shutter' }[state.shutter];
  if (id === 'amber') return 'Fit the amber test tile';
  if (id === 'lift') return 'Lock the raised freight tray';
  if (id === 'reset') return 'Return both mirrors to their cradles';
  if (id === 'diffuser') return 'Draw the moth to the diffuser';
  if (id === 'freight') return state.options.freight === 'market'
    ? state.prism ? 'Rack the split prism' : 'Fit the split prism' : state.screen ? 'Roll back the crew screen' : 'Brace the crew screen';
  if (id === 'inspect') {
    if (state.phase === 'inspect') return `Inspect and seal ${state.inspectGrade === 'paired' ? 'the export lot' : 'the repair lot'}`;
    return gradeReady(state) === 'paired' ? 'Release the paired blank' : 'Release as repair stock';
  }
  return null;
}

export function loomPrompt(state: LoomState, actor: LoomActor) {
  const action = loomInteraction(state, actor);
  if (!action) return null;
  if ('pin' in action) return `Set mirror into the ${loomPinNames[action.pin]}`;
  if ('mirror' in action) return 'Grip mirror';
  return stationPrompt(state, action.station);
}

export function loomShiftShutter(state: LoomState, shutter: LoomShutter) {
  const notice = { narrow: 'The narrow beam delivers the most light. It attracts the moth.',
    wide: 'The wide beam is gentler. Receivers charge more slowly.', closed: 'The beam is off. You can polish a mounted mirror safely.' }[shutter];
  return { ...state, shutter, notice };
}

export function loomLure(state: LoomState) {
  return { ...state, diffuserUntil: state.tick + 540, notice: 'Diffuser open. The moth has a brighter perch for nine seconds.' };
}

function applyStation(state: LoomState, station: LoomStation, actor: LoomActor): LoomState {
  if (station === 'shutter') return loomShiftShutter(state, nextShutter[state.shutter]);
  if (station === 'amber') return { ...state, armed: true, notice: 'The blank is seated. Watch the amber receiver charge.' };
  if (station === 'lift') return { ...state, latch: true, lift: 1, charge: { ...state.charge, lift: loomChargeLimit },
    notice: 'The mechanical latch holds the freight tray. The beam is free for either receiver.' };
  if (station === 'diffuser') return loomLure(state);
  if (station === 'reset') {
    if (state.mirrors.some(mirror => mirror.owner && mirror.owner !== actor.id)) return { ...state, notice: 'A crewmate is still holding a mirror.' };
    return { ...state, mirrors: loomInitialMirrors().map(mirror => ({ ...mirror, fouled: state.mirrors.some(value => value.id === mirror.id && value.fouled) })),
      notice: 'Both mirrors are back in the south cradles. Formed marks remain fixed.' };
  }
  if (station === 'freight') {
    if (state.options.freight === 'crew') return { ...state, screen: !state.screen,
      notice: state.screen ? 'The crew screen is rolled back.' : 'The crew screen shelters both blue-rail sockets from the moth.' };
    if (!state.prism && state.mirrors.some(mirror => !mirror.owner && mirror.pin === 'west-line')) {
      return { ...state, notice: 'Clear the west junction before fitting the split prism.' };
    }
    return { ...state, prism: !state.prism, notice: state.prism ? 'The split prism is back in its rack.'
      : 'Split prism set. The original lane stays lit and a second beam heads north through the cross-rail.' };
  }
  if (station !== 'inspect') return state;
  if (state.phase === 'inspect') return { ...state, phase: 'clear', grade: state.inspectGrade,
    notice: state.inspectGrade === 'paired' ? 'The double mark passes. Razan can glaze the export jars.'
      : 'One sound mark passes for repair tiles. Razan can use the batch at the forecourt.' };
  return { ...state, phase: 'inspect', inspectGrade: gradeReady(state),
    notice: gradeReady(state) === 'paired' ? 'Both marks are sharp. Inspect and seal the export lot.'
      : 'One mark is sharp. Inspect to seal repair stock, or return the blank for its second mark.' };
}

export function loomAct(state: LoomState, actor: LoomActor): LoomState {
  const action = loomInteraction(state, actor);
  if (!action) {
    if (!loomHeld(state, actor) || state.dropNoticeUntil > state.tick) return state;
    return { ...state, dropNoticeUntil: state.tick + 75, notice: 'Stand beside an empty marked socket to set the mirror down.' };
  }
  if ('station' in action) return applyStation(state, action.station, actor);
  if ('mirror' in action) return loomChangeMirror(state, action.mirror, mirror => ({ ...mirror, owner: actor.id }));
  const carried = loomHeld(state, actor);
  return carried ? loomChangeMirror(state, carried.id, mirror => loomPark(mirror, action.pin)) : state;
}

function handMirror(state: LoomState, actor: LoomActor) {
  return loomHeld(state, actor) ?? state.mirrors.filter(mirror => !mirror.owner && loomNear(actor, mirror))
    .sort((a, b) => loomDistance(a, actor) - loomDistance(b, actor))[0];
}

const canPolish = (state: LoomState, actor: LoomActor) => state.shutter !== 'narrow' || loomNear(actor, loomLayout.stations.polish);

export function loomPolish(state: LoomState, id: LoomMirrorId) {
  return { ...loomChangeMirror(state, id, mirror => ({ ...mirror, fouled: false })), notice: 'The clean mirror catches the light again.' };
}

export function loomHandTool(state: LoomState, actor: LoomActor): LoomState {
  if (state.phase === 'inspect' && loomNear(actor, loomLayout.stations.inspect)) {
    return { ...state, phase: 'batch', inspectGrade: null, notice: 'Blank returned for rework. Its formed marks stay fixed.' };
  }
  const mirror = handMirror(state, actor);
  if (!mirror) return state;
  if (!mirror.fouled) return loomChangeMirror(state, mirror.id, value => ({ ...value, angle: (value.angle + Math.PI / 4) % Math.PI }));
  if (canPolish(state, actor)) return loomPolish(state, mirror.id);
  if (state.spare) return loomPolish({ ...state, spare: false, spareUsed: true }, mirror.id);
  return { ...state, notice: 'Take it to the polish bench, or have the tender widen the shutter while you clean.' };
}

function mirrorTool(state: LoomState, actor: LoomActor, mirror: LoomMirror) {
  if (!mirror.fouled) return 'Rotate the mirror 45°';
  if (canPolish(state, actor)) return 'Polish the dull face';
  return state.spare ? 'Fit the clean spare face' : 'Check the dusty face';
}

export function loomStrike(state: LoomState, actor: LoomActor) {
  if (state.phase === 'inspect' && loomNear(actor, loomLayout.stations.inspect)) return 'Return the blank for rework';
  const mirror = handMirror(state, actor);
  return mirror ? mirrorTool(state, actor, mirror) : undefined;
}
