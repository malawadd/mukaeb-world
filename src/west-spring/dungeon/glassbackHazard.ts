import type { Point } from '../../free-roam/sim/types';
import { glassbackBeats, glassbackDistance, glassbackLayout, glassbackMotion, type GlassbackActor, type GlassbackState } from './glassbackLayout';

function distanceFromSegment(point: Point, from: Point, to: Point) {
  const dx = to.x - from.x, dz = to.z - from.z, length = dx * dx + dz * dz;
  if (length === 0) return glassbackDistance(point, from);
  const projection = ((point.x - from.x) * dx + (point.z - from.z) * dz) / length;
  const t = Math.min(1, Math.max(0, projection));
  return Math.hypot(point.x - from.x - dx * t, point.z - from.z - dz * t);
}

export function glassbackAim(state: GlassbackState) {
  if (!state.lure) return null;
  const from = { x: state.matron.x, z: state.matron.z };
  const { bells, work, width } = glassbackBeats[state.beat];
  const to = state.lit === state.lure ? (state.beat === 1 ? work : bells)[state.lure] : { x: state.tram.x, z: state.tram.z };
  return { from, to, width: width + (state.options.gallery === 'rough' ? .34 : 0) };
}

function strikeFreight(state: GlassbackState) {
  const base = (state.options.load === 'ballast' ? 12 : 19) + (state.options.gallery === 'rough' ? 3 : 0);
  const damped = state.tick < state.dampedUntil;
  const damage = damped ? Math.max(3, Math.floor(base * .42)) : base;
  return { ...state, freightHit: true, dampedUntil: 0, tram: { ...state.tram, integrity: Math.max(0, state.tram.integrity - damage) },
    notice: damped ? `The freight damper caught most of the impact. Cargo lost ${damage} integrity.`
      : `The charge hit the tram. Cargo lost ${damage} integrity.` };
}

export function moveGlassbackCharge(state: GlassbackState, actors: readonly GlassbackActor[]) {
  const { threat } = state;
  if (!threat) return { state, finished: true };
  const matron = glassbackMotion(state.matron, threat.to, state.options.gallery === 'rough' ? .29 : .255);
  const hits = [...new Set(actors.filter(actor => actor.z < glassbackLayout.apron && Math.abs(actor.y) < 1.7
    && !state.struck.includes(actor.id) && distanceFromSegment(actor, state.matron, matron) <= threat.width).map(actor => actor.id))];
  const tramInPath = !state.freightHit && distanceFromSegment(state.tram, state.matron, matron) <= threat.width + .65;
  const moved = { ...state, matron, hits, struck: [...state.struck, ...hits] };
  return { state: tramInPath ? strikeFreight(moved) : moved, finished: glassbackDistance(matron, threat.to) < .02 };
}

export function advanceGlassbackTram(state: GlassbackState) {
  const target = glassbackLayout.tramStops[state.cleared];
  if (state.phase !== 'setup' && state.phase !== 'clear') return state;
  const nextZ = state.tram.z + Math.max(-.145, Math.min(.145, target - state.tram.z));
  return nextZ === state.tram.z ? state : { ...state, tram: { ...state.tram, z: nextZ } };
}
