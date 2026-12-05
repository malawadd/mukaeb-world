import type { Group } from 'three';
import { joint, type Joint, type Vec3 } from '../character/animations/model';

export { cue, joint, FPS, type Joint, type Vec3 } from '../character/animations/model';
export type Pose = Readonly<Record<string, Joint>>;
export type PoseKey = readonly [frame: number, pose: Pose];
export type TravelKey = readonly [frame: number, displacement: Vec3];

type ClipDefinition = {
  id: string;
  label: string;
  frames: number;
  keys: readonly PoseKey[];
  playback?: 'once' | 'loop' | 'hold';
  cues?: readonly { frame: number; name: string }[];
  travel?: readonly TravelKey[];
};

export type Clip = Required<ClipDefinition>;
export type CreatureRig = { root: Group; apply(pose: Pose): void };
export type Species = {
  id: string;
  label: string;
  worldHeight: number;
  targetY: number;
  createRig(): CreatureRig;
  clips: readonly Clip[];
};

const neutral = joint();
export const key = (frame: number, pose: Pose): PoseKey => [frame, pose];

export function defineClip(clip: ClipDefinition): Clip {
  return {
    ...clip,
    playback: clip.playback ?? 'once',
    travel: clip.travel ?? [],
    cues: [...(clip.cues ?? [])].sort((a, b) => a.frame - b.frame),
  };
}

export function clipFrame(clip: Pick<Clip, 'frames' | 'playback'>, frame: number) {
  const nonnegative = Math.max(0, frame);
  return clip.playback === 'loop' ? nonnegative % clip.frames : Math.min(nonnegative, clip.frames);
}

export function sampleClip(clip: Clip, frame: number): Pose {
  const at = clipFrame(clip, frame);
  const rightIndex = clip.keys.findIndex(([time]) => time > at);
  if (rightIndex < 0) return clip.keys.at(-1)![1];
  const [start, a] = clip.keys[Math.max(0, rightIndex - 1)];
  if (at === start) return a;
  const [end, b] = clip.keys[rightIndex];
  const amount = (at - start) / (end - start);
  const result: Record<string, Joint> = {};
  for (const name of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const from = a[name] ?? neutral, to = b[name] ?? neutral;
    function mix(left: Vec3, right: Vec3): Vec3 {
      return [
        left[0] + (right[0] - left[0]) * amount,
        left[1] + (right[1] - left[1]) * amount,
        left[2] + (right[2] - left[2]) * amount,
      ];
    }
    result[name] = { position: mix(from.position, to.position), rotation: mix(from.rotation, to.rotation) };
  }
  return result;
}
