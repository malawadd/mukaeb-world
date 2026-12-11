import { Euler, Quaternion } from 'three';
import {
  jointChannels, sampleClip, unitScale, type Clip, type Joint, type ResolvedPose, type Vec3,
} from '../character/animations/model';
import { mix } from '../vfx/art';

// Share the velocity on either side of each key, stopping at reversals.
// The harmonic mean keeps unevenly spaced keys inside their authored range.
function tangent(a: number, b: number) {
  return a * b > 0 ? 2 * a * b / (a + b) : 0;
}

const keyPoses = new WeakMap<Clip, ResolvedPose[]>();

export function curvePose(clip: Clip, time: number, linear: ResolvedPose, weight: number): ResolvedPose {
  const keys = clip.keys;
  const i = keys.findIndex(([at]) => at > time) - 1;
  if (weight === 0 || i < 0 || time <= keys[i][0]) return linear;
  let poses = keyPoses.get(clip);
  if (!poses) {
    poses = keys.map(([at]) => sampleClip(clip, at));
    keyPoses.set(clip, poses);
  }
  const loop = clip.playback === 'loop';
  const last = keys.length - 1;
  const previous = i > 0 ? i - 1 : loop ? last - 1 : i;
  const next = i + 1 < last ? i + 2 : loop ? 1 : last;
  const duration = keys[i + 1][0] - keys[i][0];
  const before = keys[i][0] - keys[previous][0] + (i === 0 && loop ? clip.frames : 0);
  const after = keys[next][0] - keys[i + 1][0] + (i + 1 === last && loop ? clip.frames : 0);
  const t = (time - keys[i][0]) / duration;
  const eased = t * t * (3 - 2 * t);
  function curve(p: number, a: number, b: number, q: number) {
    const velocity = (b - a) / duration;
    const enter = before ? tangent((a - p) / before, velocity) : 0;
    const exit = after ? tangent(velocity, (q - b) / after) : 0;
    const offset = (b - a) * (eased - t) + duration * t * (1 - t) * ((1 - t) * enter - t * exit);
    return a + (b - a) * t + weight * offset;
  }
  // Root turn belongs to the original travel track. Only curve the rig joints.
  const result = { ...linear };
  for (const id of jointChannels) {
    const p = poses[previous][id], a = poses[i][id], b = poses[i + 1][id], q = poses[next][id];
    const vector = (key: 'position' | 'rotation'): Vec3 => {
      const axis = (n: number) => curve(p[key][n], a[key][n], b[key][n], q[key][n]);
      return [axis(0), axis(1), axis(2)];
    };
    result[id] = { ...linear[id], position: vector('position'), rotation: vector('rotation') };
  }
  return result;
}

// Across clips, equivalent wrist rotations can have very different XYZ angles.
// Interpolate orientations here and keep full, authored spins within each clip.
function blendJoint(a: Joint, b: Joint, t: number): Joint {
  const from = new Quaternion().setFromEuler(new Euler(...a.rotation));
  const to = new Quaternion().setFromEuler(new Euler(...b.rotation));
  const { x, y, z } = new Euler().setFromQuaternion(from.slerp(to, t));
  return { position: mix(a.position, b.position, t), rotation: [x, y, z],
    meshScale: mix(a.meshScale ?? unitScale, b.meshScale ?? unitScale, t) };
}

export function blendPose(from: ResolvedPose, to: ResolvedPose, weight: number) {
  if (weight <= 0) return from;
  if (weight >= 1) return to;
  const pose = { ...to };
  for (const id of jointChannels) pose[id] = blendJoint(from[id], to[id], weight);
  const angle = to.turn - from.turn;
  pose.turn = from.turn + Math.atan2(Math.sin(angle), Math.cos(angle)) * weight;
  return pose;
}
