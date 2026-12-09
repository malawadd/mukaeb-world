import type { Point, Position } from '../../free-roam/sim/types';
import { gorgeDistance, gorgeFacing, gorgeLayout } from './gorgeLayout';
import type { GorgeState, GorgeWake } from './gorgeState';

const shelves = gorgeLayout.shelves;
const bands = [
  { from: shelves.yard, to: shelves.watch, width: 8, top: 24, force: 6.9 },
  { from: shelves.watch, to: shelves.windward, width: 11, top: 36, force: 9.3, route: 'windward' },
  { from: shelves.watch, to: shelves.saddle, width: 9, top: 29, force: 5.3, route: 'saddle' },
  { from: shelves.windward, to: shelves.notch, width: 11, top: 45, force: 7.8, route: 'windward' },
  { from: shelves.saddle, to: shelves.notch, width: 9, top: 45, force: 10.7, route: 'saddle' },
  { from: shelves.recovery, to: shelves.windward, width: 9, top: 35, force: 9.7, route: 'windward' },
  { from: shelves.recovery, to: shelves.depot, width: 7, top: 18, force: 4.7 },
] as const;

export function gorgeCatchHeadwind({ x, y, z }: Position) {
  const edge = Math.min((-2.5 - x) / 1.6, (x + 10.7) / 1.6, (z + 34.5) / 2.4, (-7.9 - z) / 2.4, (39.5 - y) / 2, (y - 16.1) / 2.3);
  return Math.max(0, Math.min(1, edge)) * 4.5;
}

function along(point: Point, from: Point, to: Point) {
  const dx = to.x - from.x, dz = to.z - from.z;
  const t = Math.max(0, Math.min(1, ((point.x - from.x) * dx + (point.z - from.z) * dz) / (dx * dx + dz * dz || 1)));
  return { distance: gorgeDistance(point, { x: from.x + dx * t, z: from.z + dz * t }), t };
}

export function gorgeWind(state: GorgeState, at: Position) {
  const pulse = Math.sin(state.tick / 46), reverse = state.air === 'crosswind';
  let lift = 0, lee = false, lane = 'Still air';
  for (const band of bands) {
    const sample = along(at, band.from, band.to);
    if (sample.distance > band.width || sample.t > .998) continue;
    const side = 'route' in band ? band.route : null;
    const offCenter = sample.distance / band.width;
    const buff = side === state.baffle ? 1.25 : 0;
    const gust = side === 'saddle' ? pulse * (reverse ? 1.85 : .9) : 0;
    const segmentTop = Math.min(band.top, band.from.y + 6.4 + (band.to.y - band.from.y + 1.5) * sample.t);
    const up = Math.max(0, Math.min((band.force + gust + buff) * (1 - offCenter * .58), (segmentTop - at.y) * 2.2));
    if (up <= lift) continue;
    lift = up;
    lane = side === 'saddle' ? 'Saddle gust' : side === 'windward' ? 'Windward lift' : 'Practice lift';
  }
  if (at.z < 1 && at.z > -34 && at.y > 23 && at.y < 36 && Math.abs(at.x) < 9 && lift < 1.25) {
    lift -= reverse ? 2.7 : 2.05;
    lane = 'Lee wash';
    lee = true;
  }
  const wake = state.skimmer.wake;
  const inWake = !!wake && Math.abs(at.y - wake.to.y) < 5 && along(at, wake.from, wake.to).distance < wake.width;
  const drift = (lane === 'Saddle gust' || lee ? (reverse ? -1.45 : .7) + pulse * .94 : pulse * .35) + (inWake ? state.skimmer.side * 3.6 : 0);
  const headwind = gorgeCatchHeadwind(at);
  return { lift, drift, headwind, lane: inWake ? 'Skimmer wake' : headwind > 1.1 ? 'Catch lee headwind' : lane, inWake };
}

function wakeFor(from: Position, to: Position): GorgeWake {
  return { from, to, width: 2.35 };
}

export function gorgeStepSkimmer(state: GorgeState) {
  const { skimmer, tick } = state;
  if (state.phase !== 'rescue' && state.phase !== 'return') return skimmer;
  if (skimmer.mode === 'perch' && tick >= skimmer.until) return { ...skimmer, mode: 'tell' as const, until: tick + 72 };
  if (skimmer.mode === 'tell' && tick >= skimmer.until) {
    return { ...skimmer, mode: 'glide' as const, until: tick + 185 };
  }
  if (skimmer.mode !== 'glide') return skimmer;
  const end = { x: -skimmer.side * 15, z: -32, y: 42 };
  const mix = 1 - (skimmer.until - tick) / 185;
  const next = { x: (1 - mix * 2) * 15 * skimmer.side, z: end.z + Math.sin(mix * Math.PI) * 4.9,
    y: end.y - Math.sin(mix * Math.PI) * 3.2 };
  if (tick >= skimmer.until) return { ...skimmer, ...end, mode: 'perch' as const, until: tick + 315,
    side: skimmer.side === -1 ? 1 as const : -1 as const, wake: null };
  const back = { x: next.x + skimmer.side * 5.6, y: next.y, z: next.z - 1.12 };
  return { ...skimmer, ...next, yaw: gorgeFacing(skimmer, next), wake: wakeFor(back, next) };
}
