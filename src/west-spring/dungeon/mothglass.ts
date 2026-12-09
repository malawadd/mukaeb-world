import type { Position } from '../../free-roam/sim/types';
import { mothglassDistance, mothglassLayout as at, mothglassNear, type MothglassBed } from './mothglassLayout';
import { mothglassBeamTarget, mothglassExposed, mothglassFeeds, type MothglassMoth, type MothglassState } from './mothglassState';
import { applyMothglassWork, type MothglassActor } from './mothglassWork';

const frames = 60;
const galleryCycle = 540;

function breeze(state: MothglassState): MothglassState['pulse'] {
  const age = (state.tick - state.since) % galleryCycle;
  return age < 300 ? 'still' : age < 393 ? 'tell' : 'gust';
}

function travel<T extends Position & { yaw: number }>(body: T, target: Position, speed: number) {
  const dx = target.x - body.x, dz = target.z - body.z, gap = mothglassDistance(body, target), lift = target.y - body.y;
  const factor = Math.min(1, speed / (frames * Math.max(.001, gap)));
  return { ...body, x: body.x + dx * factor, z: body.z + dz * factor,
    y: body.y + Math.sign(lift) * Math.min(Math.abs(lift), speed / 150), yaw: gap > .04 ? Math.atan2(dx, dz) : body.yaw };
}

function mothRoute(moth: MothglassMoth, target: Position) {
  if (moth.z > .72 && target.z < .72) {
    const sill = { x: 0, y: 1.7, z: 3.45 };
    if (moth.z >= sill.z && !mothglassNear(moth, sill, .28)) return sill;
    return { x: 0, y: 1.7, z: .68 };
  }
  return target;
}

function markBloom(state: MothglassState, bed: MothglassBed, moth: MothglassMoth): MothglassState {
  const bloomed = [...state.bloomed, bed.id];
  const entersGallery = state.phase === 'nursery' && bloomed.length === 2;
  return { ...state, bloomed, moth: { ...moth, mode: 'perch', fed: 0, target: null },
    phase: entersGallery ? 'gallery' : state.phase, since: entersGallery ? state.tick : state.since,
    keeper: entersGallery ? { ...state.keeper, ...at.guide.gallery } : state.keeper,
    notice: entersGallery ? 'Nursery complete. The center gate opened. The gallery has its own blue lamp and west-facing prism.'
      : `${bed.name} pollinated. The pollen vane has opened.` };
}

function stepMoth(state: MothglassState): MothglassState {
  if (state.phase === 'return' || state.phase === 'clear') return state;
  const bed = mothglassBeamTarget(state), moth = state.moth;
  const exposed = bed?.room === 'gallery' && bed.tone === 'amber' && bed.side === mothglassExposed(state.supply);
  const blown = exposed && state.pulse === 'gust' && !state.shaded;
  const attract = bed && mothglassFeeds(state, bed.id);
  if (attract && blown) {
    const scattered = moth.target === bed.id && moth.mode !== 'folded';
    return { ...state, moth: { ...travel(moth, mothRoute(moth, at.roost.gallery), 8.2), mode: 'folded', fed: 0, target: null },
      scatters: state.scatters + Number(scattered), notice: scattered ? 'A gust scattered the moth. The earlier blooms are still pollinated.' : state.notice };
  }
  if (!attract) return { ...state, moth: { ...moth, fed: 0, target: null, mode: 'perch' } };
  const arrived = mothglassNear(moth, bed, .57);
  const fed = arrived ? moth.fed + 1 : 0;
  const target = { ...bed, y: arrived ? .85 : 1.48 };
  const next: MothglassMoth = { ...travel(moth, mothRoute(moth, target), 5.4), target: bed.id, fed, mode: arrived ? 'feeding' : 'follow' };
  return fed >= 58 ? markBloom(state, bed, next) : { ...state, moth: next };
}

function stepShade(state: MothglassState, party: readonly MothglassActor[]) {
  let keeper = state.keeper;
  if (keeper.job === 'walking') {
    keeper = travel(keeper, at.plate, 5.8);
    if (mothglassNear(keeper, at.plate, .3)) keeper = { ...keeper, job: 'holding', until: state.tick + 810 };
  } else if (keeper.job === 'holding' && state.tick >= keeper.until) keeper = { ...keeper, job: 'returning' };
  else if (keeper.job === 'returning') {
    keeper = travel(keeper, at.guide.gallery, 5.8);
    if (mothglassNear(keeper, at.guide.gallery, .3)) keeper = { ...keeper, job: 'idle' };
  }
  const shaded = keeper.job === 'holding' || state.shadeUntil > state.tick || party.some(actor => mothglassNear(actor, at.plate, 1.25));
  return { ...state, keeper, shaded };
}

export function stepMothglass(previous: MothglassState, actors: readonly MothglassActor[], tick: number) {
  if (tick <= previous.tick || previous.phase === 'clear') return previous;
  const party = actors.length < 2 ? actors : [...actors].sort((a, b) => a.id.localeCompare(b.id));
  let state = applyMothglassWork({ ...previous, tick }, party);
  if (state.phase === 'gallery') state = stepShade({ ...state, pulse: breeze(state) }, party);
  return stepMoth(state);
}

export function describeMothglassBeam(state: MothglassState) {
  const bed = mothglassBeamTarget(state);
  if (!bed) return '';
  const tone = state.tones[bed.room];
  const reason = state.bloomed.includes(bed.id) ? 'already pollinated' : bed.tone !== tone ? `wants ${bed.tone} glass`
    : mothglassFeeds(state, bed.id) ? state.moth.mode === 'feeding' ? 'moth is feeding' : 'following the beam'
      : 'pollinate this side’s near Moonleaf with blue first';
  return `${tone === 'blue' ? 'Blue' : 'Amber'} beam to ${bed.name} · ${reason}`;
}

