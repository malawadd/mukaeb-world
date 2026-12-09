import { loomAct, loomHeld, loomInteraction, loomPrompt, loomHandTool, loomStrike } from './loomActions';
import { loomCallCrew, loomCrewPrompt, loomRunCrew } from './loomCrew';
import { loomLiftNotch, loomPinNames, type LoomActor, type LoomPhase } from './loomLayout';
import { loomRunPress, loomTrace } from './loomOptics';
import { loomCarryMirrors, type LoomState } from './loomState';
import { loomWildlife } from './loomWildlife';

export { loomChargeLimit, loomLayout, loomLiftTop, loomOpticalY, loomPinNames } from './loomLayout';
export type { LoomActor, LoomBeam, LoomFreight, LoomGrade, LoomMark, LoomMirrorId, LoomOptions, LoomPhase,
  LoomPin, LoomProgress, LoomShutter, LoomStation, LoomStop } from './loomLayout';
export { createLoom, loomGrade, loomProgress } from './loomState';
export type { LoomHelper, LoomMirror, LoomMoth, LoomState } from './loomState';

export function stepLoom(previous: LoomState, actors: readonly LoomActor[], tick: number): LoomState {
  if (previous.phase === 'clear' || tick <= previous.tick) return previous;
  const solo = actors.length === 1, party = actors.length > 1 ? [...actors].sort((a, b) => a.id.localeCompare(b.id)) : actors;
  const actedStations = new Set<string>();
  let state = loomCarryMirrors({ ...previous, tick }, party);
  for (const actor of party) {
    if (actor.interact) {
      const action = loomInteraction(state, actor);
      const station = action && 'station' in action ? action.station : null;
      if (!station || !actedStations.has(station)) state = loomAct(state, actor);
      if (station) actedStations.add(station);
    }
    if (state.phase === 'clear') return state;
    if (actor.attack) state = loomHandTool(state, actor);
    if (actor.cast && solo) state = loomCallCrew(state, actor);
  }
  state = loomRunCrew(loomCarryMirrors(state, party), solo);
  const light = { ...state, ...loomTrace(state) };
  const wildlife = loomWildlife(light);
  return loomRunPress(wildlife.fouls === light.fouls ? wildlife : { ...wildlife, ...loomTrace(wildlife) });
}

export type LoomGuide = { objective: string; detail: string; notice: string; prompt: string | null; warning: boolean; attack?: string; tool?: string };

const phaseNames: Record<LoomPhase, string> = {
  proof: 'Test tile', lift: 'Freight lift', batch: 'Twin-mark batch', inspect: 'Lot inspection', clear: 'Workshop receipt',
};

function objective(state: LoomState) {
  const { phase, marks } = state;
  if (phase === 'clear') return 'Bring the sealed lot back to Razan at Kiln Forecourt.';
  if (phase === 'inspect') return state.inspectGrade === 'paired' ? 'Inspect the paired blank and seal the export lot.' : 'Seal the repair lot or return the blank for its second mark.';
  if (phase === 'proof') return state.armed ? 'Keep the straight amber lane lit until the receiver prints the test tile.' : 'Follow the straight beam to the lit amber press and fit a test tile.';
  if (phase === 'lift') return state.lit.includes('lift') ? 'Keep the lift beam steady until the tray rises.'
    : 'Seat a north-facing mirror inside the gold double arrows on the right rail.';
  if (marks.amber && marks.blue) return 'Follow the blue-and-gold tiles to Idris’s bench on the entrance-right side.';
  if (state.lift < loomLiftNotch) return 'Use the right-hand gold arrows to raise the freight tray again.';
  if (state.mirrors.some(mirror => mirror.fouled)) return 'Restore the beam. Widen the shutter to polish, or route around the dull mirror.';
  if (!state.latch && state.lit.includes('lift')) return 'Lock the tray at the back-right lift, or spend its stored pressure to print sooner.';
  if (marks.amber) return 'Aim north from the blue diamond at the center turn. Amber is already fixed.';
  if (marks.blue) return 'Clear the straight amber lane, or take the blank to Idris’s blue-and-gold bench for a repair lot.';
  return 'Imprint amber on the straight lane or blue through the center turn. Formed marks stay fixed.';
}

function detail(state: LoomState, actor: LoomActor) {
  const held = loomHeld(state, actor);
  const mark = (id: 'amber' | 'blue') => state.marks[id] ? 'fixed' : `${Math.floor(state.charge[id])}%`;
  const status = state.phase === 'lift' ? `Lift ${Math.floor(state.lift * 100)}%` :
    state.phase === 'proof' ? `Amber test ${mark('amber')}` : `Amber ${mark('amber')} · Blue ${mark('blue')}`;
  const illumination = state.lit.length ? state.lit.map(id => id[0].toUpperCase() + id.slice(1)).join(' + ') : 'No receiver lit';
  const aim = held ? ['straight', 'north turn', 'west return', 'south turn'][Math.round(held.angle / (Math.PI / 4))] : null;
  const grip = held ? ` · Holding ${held.fouled ? 'dull mirror' : aim} from ${held.pin ? loomPinNames[held.pin] : 'the rack'}` : '';
  const fixture = state.prism ? ' · Split prism' : state.screen ? ' · Crew screen' : '';
  const tray = state.phase === 'batch' ? state.latch ? ' · Tray locked' : state.lift < loomLiftNotch ? ' · Tray below press'
    : ` · Tray on pressure ${Math.max(0, Math.ceil((state.holdUntil - state.tick) / 60))}s` : '';
  const crew = state.helper.job === 'shutter' ? ' · Izel is heading to the shutter'
    : state.helper.job === 'polish' ? ' · Izel is heading to the dull mirror' : state.helper.job === 'diffuser' ? ' · Izel is heading to the diffuser' : '';
  return `${phaseNames[state.phase]} · ${status} · ${illumination}${tray}${fixture}${grip}${crew}`;
}

export function loomGuide(state: LoomState, actor: LoomActor, partySize = 1): LoomGuide {
  const warning = state.moth.mode === 'tell' || state.moth.mode === 'sweep' && state.moth.target !== 'diffuser' ||
    state.mirrors.some(mirror => mirror.fouled) || state.phase === 'batch' && !state.latch && state.holdUntil - state.tick < 170;
  const finishWithFreeHands = state.phase === 'batch' && state.marks.amber && state.marks.blue && loomHeld(state, actor);
  return { objective: finishWithFreeHands ? 'Set down the mirror in an empty socket before visiting Idris’s blue-and-gold bench.' : objective(state),
    detail: detail(state, actor), notice: state.notice,
    prompt: state.phase === 'clear' ? 'Return to West Spring' : loomPrompt(state, actor), warning,
    attack: loomStrike(state, actor), tool: partySize === 1 ? loomCrewPrompt(state, actor) : undefined };
}
