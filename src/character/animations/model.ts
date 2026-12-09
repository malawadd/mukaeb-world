import type { FaceReaction } from '../faceDrawing';

export const FPS = 24;

export const effectIds = [
  'fire-bolt', 'frost-shard', 'lobbed-orb', 'charge-aura', 'lightning-release', 'earth-burst',
  'beam', 'ward', 'healing-pulse', 'enchantment', 'summon-ring', 'blink', 'fizzle',
] as const;
export type EffectId = typeof effectIds[number];
export type Vec3 = readonly [number, number, number];
export type Joint = { position: Vec3; rotation: Vec3; meshScale?: Vec3 };
export type Face = 'neutral' | 'focused' | 'hurt' | 'effort' | 'happy' | 'blink' | 'rest';
export type Equipment = 'none' | 'hand' | 'back';
export type Item = 'none' | 'cube' | 'bread' | 'bitten-bread' | 'bottle';
export const jointChannels = ['body', 'leftHand', 'rightHand', 'leftFoot', 'rightFoot', 'leftCoat', 'rightCoat'] as const;
export type JointChannel = typeof jointChannels[number];

type PoseState = { face: Face; sword: Equipment; shield: Equipment; item: Item; hidden: boolean; turn: number; faceReaction?: FaceReaction };
export type Pose = Partial<Record<JointChannel, Joint> & PoseState>;
export type ResolvedPose = Record<JointChannel, Joint> & PoseState;
export type Key = readonly [frame: number, pose: Pose];
export type Cue = { frame: number; name: string };
export type TravelKey = readonly [frame: number, displacement: Vec3];

type ClipDefinition = {
  id: string;
  label: string;
  frames: number;
  keys: readonly Key[];
  playback?: 'once' | 'loop' | 'hold';
  cues?: readonly Cue[];
  travel?: readonly TravelKey[];
  effects?: readonly EffectId[];
};
export type Clip = Required<ClipDefinition>;

const zero: Vec3 = [0, 0, 0];
export const unitScale: Vec3 = [1, 1, 1];
const neutral: Joint = { position: zero, rotation: zero };

export function joint(x = 0, y = 0, z = 0, pitch = 0, yaw = 0, roll = 0): Joint {
  return { position: [x, y, z], rotation: [pitch, yaw, roll] };
}

export const key = (frame: number, pose: Pose): Key => [frame, pose];
export const cue = (frame: number, name: string): Cue => ({ frame, name });

export function defineClip(clip: ClipDefinition): Clip {
  return {
    ...clip, playback: clip.playback ?? 'once', travel: clip.travel ?? [], effects: clip.effects ?? [],
    cues: [...(clip.cues ?? [])].sort((a, b) => a.frame - b.frame),
  };
}

function between<T>(keys: readonly (readonly [number, T])[], frame: number) {
  const after = keys.findIndex(([time]) => time > frame);
  const start = keys[after < 0 ? keys.length - 1 : Math.max(0, after - 1)];
  const end = keys[after < 0 ? keys.length - 1 : after];
  const weight = end[0] > start[0] ? (frame - start[0]) / (end[0] - start[0]) : 0;
  return { start: start[1], end: end[1], weight };
}

const mix = (a: number, b: number, t: number) => a + (b - a) * t;
function blend(a: Vec3, b: Vec3, t: number): Vec3 {
  return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
}

export function sampleClip(clip: Clip, frame: number): ResolvedPose {
  const at = Math.max(0, clip.playback === 'loop' && frame > clip.frames ? frame % clip.frames : Math.min(frame, clip.frames));
  const { start, end, weight } = between(clip.keys, at);
  function channel(id: JointChannel): Joint {
    const a = start[id] ?? neutral;
    if (weight === 0) return a;
    const b = end[id] ?? neutral;
    return {
      position: blend(a.position, b.position, weight), rotation: blend(a.rotation, b.rotation, weight),
      ...(a.meshScale || b.meshScale ? { meshScale: blend(a.meshScale ?? unitScale, b.meshScale ?? unitScale, weight) } : {}),
    };
  }
  return {
    body: channel('body'), leftHand: channel('leftHand'), rightHand: channel('rightHand'),
    leftFoot: channel('leftFoot'), rightFoot: channel('rightFoot'), leftCoat: channel('leftCoat'), rightCoat: channel('rightCoat'),
    face: start.face ?? 'neutral', sword: start.sword ?? 'none', shield: start.shield ?? 'none',
    item: start.item ?? 'none', hidden: start.hidden ?? false, turn: mix(start.turn ?? 0, end.turn ?? 0, weight),
    ...(start.faceReaction ? { faceReaction: start.faceReaction } : {}),
  };
}

export function sampleTravel(clip: Clip, frame: number): Vec3 {
  if (!clip.travel.length) return zero;
  const at = Math.max(clip.travel[0][0], Math.min(frame, clip.travel.at(-1)![0]));
  const { start, end, weight } = between(clip.travel, at);
  return blend(start, end, weight);
}
