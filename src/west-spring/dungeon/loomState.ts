import type { Point, Position } from '../../free-roam/sim/types';
import {
  loomChargeLimit, loomLayout, loomOpticalY, loomSpareIntegrity,
  type LoomActor, type LoomBeam, type LoomMirrorId, type LoomOptions, type LoomPin, type LoomProgress,
  type LoomShutter, type LoomStop,
} from './loomLayout';

export type LoomMirror = Position & { id: LoomMirrorId; angle: number; owner: string | null; fouled: boolean; pin: LoomPin | null };
export type LoomMoth = Position & { yaw: number; mode: 'forage' | 'tell' | 'sweep' | 'perch'; target: LoomMirrorId | 'diffuser' | null;
  until: number; forage: number; cooldown: number };
export type LoomHelperJob = 'polish' | 'shutter' | 'diffuser';
export type LoomHelper = Position & { yaw: number; job: LoomHelperJob | null; mirror: LoomMirrorId | null };
export type LoomState = LoomProgress & {
  options: LoomOptions;
  tick: number;
  shutter: LoomShutter;
  mirrors: readonly LoomMirror[];
  beams: readonly LoomBeam[];
  lit: readonly LoomStop[];
  charge: Record<LoomStop, number>;
  moth: LoomMoth;
  helper: LoomHelper;
  armed: boolean;
  inspectGrade: LoomProgress['grade'];
  lift: number;
  latch: boolean;
  holdUntil: number;
  prism: boolean;
  screen: boolean;
  spare: boolean;
  diffuserUntil: number;
  dropNoticeUntil: number;
  notice: string;
};

export function loomPark(mirror: LoomMirror, pin: LoomPin): LoomMirror {
  return { ...mirror, ...loomLayout.pins[pin], y: loomOpticalY, pin, owner: null };
}

export function loomInitialMirrors() {
  const base = { x: 0, y: loomOpticalY, z: 0, angle: Math.PI / 4, owner: null, fouled: false, pin: null };
  return [loomPark({ ...base, id: 'left' }, 'center-rest'), loomPark({ ...base, id: 'right' }, 'east-rest')];
}

export function createLoom(options: LoomOptions = {}, progress?: LoomProgress): LoomState {
  const phase = progress?.phase ?? 'proof';
  const marks = progress?.marks ?? { amber: false, blue: false };
  const grade = progress?.grade ?? null;
  const transferRaised = phase === 'batch' || phase === 'inspect' || phase === 'clear';
  return {
    options, tick: 0, phase, marks: { ...marks }, grade, fouls: progress?.fouls ?? 0,
    shutter: 'narrow', mirrors: loomInitialMirrors(), beams: [], lit: [],
    charge: { amber: marks.amber ? loomChargeLimit : 0, blue: marks.blue ? loomChargeLimit : 0,
      lift: transferRaised ? loomChargeLimit : 0, diffuser: 0 },
    moth: { ...loomLayout.perches[0], y: 2.82, yaw: 0, mode: 'forage', target: null, until: 0, forage: 1, cooldown: 0 },
    helper: { ...loomLayout.helper, y: 0, yaw: 0, job: null, mirror: null },
    armed: transferRaised,
    inspectGrade: phase === 'inspect' ? marks.amber && marks.blue ? 'paired' : 'repair' : null,
    lift: transferRaised ? 1 : 0, latch: transferRaised, holdUntil: 0,
    prism: false, screen: false, spare: (options.integrity ?? 0) >= loomSpareIntegrity && phase !== 'clear' && !progress?.spareUsed,
    spareUsed: progress?.spareUsed ?? false,
    diffuserUntil: 0, dropNoticeUntil: 0, notice: '',
  };
}

export function loomProgress(state: LoomState): LoomProgress {
  return { phase: state.phase, marks: { ...state.marks }, grade: state.grade, fouls: state.fouls, spareUsed: state.spareUsed };
}

export const loomGrade = (state: LoomState) => state.grade;

export function loomChangeMirror(state: LoomState, id: LoomMirrorId, transform: (mirror: LoomMirror) => LoomMirror): LoomState {
  return { ...state, mirrors: state.mirrors.map(mirror => mirror.id === id ? transform(mirror) : mirror) };
}

export function loomCarryMirrors(state: LoomState, actors: readonly LoomActor[]): LoomState {
  let cancelled = false;
  const occupied = new Set(state.mirrors.filter(mirror => !mirror.owner).map(mirror => mirror.pin));
  const mirrors = state.mirrors.map(mirror => {
    if (!mirror.owner) return mirror;
    const actor = actors.find(candidate => candidate.id === mirror.owner);
    if (!actor) {
      cancelled = true;
      const pins = [mirror.pin, 'center-rest', 'east-rest', 'west-rest'] as const;
      const pin = pins.find(candidate => candidate && !occupied.has(candidate) && !(candidate === 'west-line' && state.prism));
      const free = pin ?? 'west-rest';
      occupied.add(free);
      return loomPark(mirror, free);
    }
    const yaw = actor.yaw ?? 0;
    return { ...mirror, x: actor.x + Math.sin(yaw) * .74, z: actor.z + Math.cos(yaw) * .74, y: actor.y + 1.16 };
  });
  if (cancelled) return { ...state, mirrors, notice: 'The unattended mirror was returned to a free socket.' };
  return { ...state, mirrors };
}

export function loomMove<T extends Position & { yaw: number }>(body: T, to: Point, step: number): T {
  const dx = to.x - body.x, dz = to.z - body.z, distance = Math.hypot(dx, dz);
  if (distance < .0001) return body;
  const amount = Math.min(distance, step) / distance;
  return { ...body, x: body.x + dx * amount, z: body.z + dz * amount, yaw: Math.atan2(dx, dz) };
}
