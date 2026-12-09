import { loomDistance, loomLayout, type LoomMirrorId } from './loomLayout';
import { loomChangeMirror, loomMove, type LoomMoth, type LoomState } from './loomState';

function litMirror(state: LoomState) {
  const available = state.mirrors.filter(mirror => !mirror.owner && !mirror.fouled &&
    (!state.screen || Math.abs(mirror.x) > .4 || Math.abs(mirror.z) > 5.4) &&
    state.beams.some(beam => loomDistance(beam.to, mirror) < .03 && beam.mode === 'narrow'));
  return available.sort((a, b) => loomDistance(a, state.moth) - loomDistance(b, state.moth))[0];
}

function stopMoth(moth: LoomMoth, tick: number) {
  return { ...moth, mode: 'forage' as const, target: null, cooldown: tick + 180 };
}

function lureMoth(state: LoomState): LoomState {
  const moth = loomMove(state.moth, loomLayout.receivers.diffuser, .115);
  const seated = loomDistance(moth, loomLayout.receivers.diffuser) < .25;
  return { ...state, moth: { ...moth, mode: seated ? 'perch' : 'sweep', target: 'diffuser' } };
}

function approachMirror(state: LoomState, target: LoomMirrorId): LoomState {
  const { moth, tick } = state, mirror = state.mirrors.find(entry => entry.id === target);
  if (!mirror || litMirror(state)?.id !== target) {
    return { ...state, moth: stopMoth(moth, tick), notice: 'The moth banks away from the dark mirror.' };
  }
  if (moth.mode === 'tell' && tick < moth.until) return state;
  const next = loomMove(moth, mirror, .164);
  if (loomDistance(next, mirror) > .26) return { ...state, moth: { ...next, mode: 'sweep' } };
  const fouled = loomChangeMirror(state, target, entry => ({ ...entry, fouled: true }));
  return { ...fouled, fouls: fouled.fouls + 1, moth: { ...stopMoth(next, tick), mode: 'perch', until: tick + 90 },
    notice: 'Mica dust stopped the beam. Polish the dull mirror, or move the spare onto another live route.' };
}

export function loomWildlife(state: LoomState): LoomState {
  const { moth, tick } = state;
  if (state.phase === 'batch' && (state.diffuserUntil > tick || state.lit.includes('diffuser'))) return lureMoth(state);
  if (moth.target === 'diffuser') return { ...state, moth: stopMoth(moth, tick) };
  if (moth.target) return approachMirror(state, moth.target);
  if (moth.mode === 'perch' && tick < moth.until) return state;
  const threat = state.phase === 'batch' && tick >= moth.cooldown ? litMirror(state) : undefined;
  if (threat) return { ...state, moth: { ...moth, mode: 'tell', target: threat.id, until: tick + 66 },
    notice: 'The moth fans its wings at the narrow beam. Widen it, lure the moth, or protect that mirror.' };
  const perch = loomLayout.perches[moth.forage];
  const next = loomMove(moth, perch, .054);
  const forage = loomDistance(next, perch) < .16 ? (moth.forage + 1) % loomLayout.perches.length : moth.forage;
  return { ...state, moth: { ...next, mode: 'forage', forage } };
}
