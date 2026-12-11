import {
  sampleClip, type Clip, type Joint, type ResolvedPose, type Vec3,
} from '../character/animations/model';
import { add, ease, mul, origin, poseBeat, type PoseBeat } from './posePaths';
import { footSoleOffset } from './sockets';
import { curvePose } from './curves';
import { mix } from '../vfx/art';

export const combatStyles = ['current', 'subtle', 'elastic', 'exaggerated'] as const;
export type CombatStyle = typeof combatStyles[number];

export const motionProfiles = {
  current: { label: 'Current', reach: 0, handStretch: 1, shoeStretch: 1, gap: 1.60 },
  subtle: { label: 'Subtle', reach: .20, handStretch: 1.10, shoeStretch: 1.08, gap: 2.15 },
  elastic: { label: 'Elastic', reach: .60, handStretch: 1.28, shoeStretch: 1.15, gap: 2.55 },
  exaggerated: { label: 'Exaggerated', reach: 1.15, handStretch: 1.55, shoeStretch: 1.25, gap: 3.20 },
} satisfies Record<CombatStyle, { label: string; reach: number; handStretch: number; shoeStretch: number; gap: number }>;
type Profile = typeof motionProfiles[CombatStyle];

function atFrame(clip: Clip, frame: number) {
  const at = clip.playback === 'loop' && frame >= clip.frames ? frame % clip.frames : frame;
  return Math.max(0, Math.min(clip.frames, at));
}

function fitted([x, y, z]: Vec3, reach: number): Vec3 {
  return mul([x, y, z], reach / Math.max(1, Math.hypot(x, y, z)));
}

function exaggerateHand(base: Joint, joint: Joint, delta: Vec3, profile: Profile, accent: number, occupied: boolean) {
  const bulge = (profile.handStretch - 1) * accent;
  const amount = occupied ? Math.max(-.10, Math.min(.14, bulge * .56)) : bulge;
  const long = 1 + amount;
  const wide = 1 + amount * (amount > 0 ? .61 : -.28);
  const short = 1 - amount * .37;
  const arc = add(joint.position, mul(base.position, -1));
  const offset = add(arc, fitted(delta, profile.reach));
  const factor = profile.reach / Math.max(profile.reach, Math.hypot(...offset));
  return { ...joint, position: add(base.position, mul(offset, factor)), meshScale: [wide, short, long] as Vec3 };
}

function footAccent(clip: Clip, frame: number, side: 'left' | 'right') {
  let age = Infinity;
  for (const { name, frame: cue } of clip.cues) {
    if (name === `${side}-foot-plant` || name === `${side}-foot-brace` || name === 'feet-plant' || name === 'feet-braced') {
      if (frame >= cue) age = Math.min(age, frame - cue);
      if (clip.playback === 'loop') age = Math.min(age, frame + clip.frames - cue);
    }
  }
  return 1 - ease(age / 5);
}

function accentShoe(clip: Clip, frame: number, foot: Joint, side: 'left' | 'right', profile: Profile) {
  const swing = ease((foot.position[1] - .035) / .38);
  const impact = (1 - swing) * footAccent(clip, frame, side);
  const amount = profile.shoeStretch - 1;
  const meshScale: Vec3 = [1 + .37 * amount * impact, 1 - .70 * amount * impact + .21 * amount * swing,
    1 + amount * Math.max(swing, impact * .52)];
  const stretched = { ...foot, meshScale };
  const nearGround = 1 - ease((foot.position[1] - .035) / .10);
  // Keep the old contact point even when the visible sole squashes or lengthens.
  const pin = mul(add(footSoleOffset(foot), mul(footSoleOffset(stretched), -1)), nearGround);
  const [x, , z] = foot.position;
  const air: Vec3 = [x * .16 * swing * profile.reach, .14 * swing * profile.reach, z * .18 * swing * profile.reach];
  return { ...stretched, position: add(foot.position, add(air, pin)) };
}

function footDrivenBeat(clip: Clip, frame: number, pose: ResolvedPose): PoseBeat {
  const age = frame / clip.frames;
  const once = ease(age * 4) * ease((1 - age) * 3);
  const loop = clip.playback === 'loop';
  const amount = loop ? .68 : once;
  const spread = clip.id.startsWith('dodge-') ? -.26 : clip.id === 'stagger' || clip.id === 'knockback' ? .36 : .13;
  const hand = (joint: Joint, side: -1 | 1): Vec3 => {
    const [, y, z] = joint.position;
    return mul([side * spread, .15 * y, .23 * z], amount);
  };
  const holster = clip.id === 'sword-draw' || clip.id === 'sword-sheathe';
  const brace = clip.id === 'get-up' && frame >= 5 && frame <= 21;
  const rank = .48 * ease((pose.body.position[1] + .17) / .14) - .24;
  return { left: brace ? origin : hand(pose.leftHand, -1), right: holster ? origin : hand(pose.rightHand, 1),
    accent: rank * amount, weight: .32 * amount, tilt: mul(pose.body.rotation, .40) };
}

export function sampleCombatPose(clip: Clip, frame: number, style: CombatStyle, curveWeight = 1): ResolvedPose {
  const base = sampleClip(clip, frame);
  if (style === 'current' || base.hidden) return base;

  const at = atFrame(clip, frame);
  const pose = curvePose(clip, at, base, curveWeight);
  const profile = motionProfiles[style];
  const beat = poseBeat(clip, at) ?? footDrivenBeat(clip, at, pose);
  const amplitude = profile.reach / 1.15;
  const past = at < 2 && clip.playback === 'loop' ? at + clip.frames - 2 : Math.max(0, at - 2);
  const coat = poseBeat(clip, past) ?? beat;
  const sway = mul(coat.tilt, coat.weight * amplitude * .9);
  const handAccent = (delta: Vec3) => beat.accent * Math.min(1, .18 + Math.hypot(...delta) * .96);
  const foot = (id: 'leftFoot' | 'rightFoot') => {
    const a = base[id], b = pose[id];
    const free = ease((a.position[1] - .035) / .10);
    return { ...b, position: mix(a.position, b.position, free), rotation: mix(a.rotation, b.rotation, free) };
  };
  return {
    ...pose,
    body: { ...pose.body, rotation: add(pose.body.rotation, mul(beat.tilt, beat.weight * amplitude)) },
    leftCoat: { ...pose.leftCoat, rotation: add(pose.leftCoat.rotation, sway) },
    rightCoat: { ...pose.rightCoat, rotation: add(pose.rightCoat.rotation, sway) },
    leftHand: exaggerateHand(base.leftHand, pose.leftHand, beat.left, profile, handAccent(beat.left), pose.shield === 'hand'),
    rightHand: exaggerateHand(base.rightHand, pose.rightHand, beat.right, profile, handAccent(beat.right), pose.sword === 'hand'),
    leftFoot: accentShoe(clip, at, foot('leftFoot'), 'left', profile),
    rightFoot: accentShoe(clip, at, foot('rightFoot'), 'right', profile),
  };
}
