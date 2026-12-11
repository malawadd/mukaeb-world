import { MathUtils } from 'three';
import { getClip } from '../../character/animations/catalog';
import { FPS, type ResolvedPose } from '../../character/animations/model';
import { offset } from '../../vfx/art';
import { motionSeconds } from '../../workshop/catalog';
import { poseAt } from '../../workshop/hands/motion';
import { wrist, wristRotation } from '../../workshop/hands/wrist';
import { blendPose } from '../curves';
import { sampleCombatPose } from '../poses';
import { activeStep, type Sequence, type Step } from './sequence';

const { lerp, smoothstep } = MathUtils;
export const playerScale = .86;
export const playerAngle = 1.46;
type Hand = { scale: number; curl: number; power: number };
export type Performance = {
  pose: ResolvedPose;
  hands: Hand[];
  gloves: number;
  gauntlets: number;
  frost: number;
  sword: number;
  advance: number;
};

function ready(): Performance {
  const idle = poseAt('gloves', 'idle', 0);
  return { pose: idle.pose, hands: idle.hands, sword: 0, gloves: 1, gauntlets: 0, frost: 0, advance: 0 };
}

function perform(step: Step, time: number, height: number): Performance {
  const { move } = step;
  const local = time - step.start;
  const at = move.start + local;
  const distance = Math.min(...move.hits.map(frame => Math.abs(local - frame)));
  const accent = 1 - smoothstep(distance, 0, 7);
  const adjust = (height - 1.49) * accent;
  if (move.clip) {
    const pose = sampleCombatPose(getClip(move.clip)!, at, 'elastic');
    const leftHand = { ...pose.leftHand, rotation: wristRotation(-1, wrist(.83 + .54 * accent, 1.22, -.17)) };
    const present = 1 - smoothstep(local, 0, 6);
    const rightHand = { ...pose.rightHand, position: offset(pose.rightHand.position, -.23 * present, adjust * .76, .89 * present) };
    return {
      pose: { ...pose, leftHand, rightHand }, sword: 1, gloves: 1, frost: 0, gauntlets: 0,
      hands: [{ scale: .83, curl: .72 - .36 * accent, power: 0 }, { scale: .78, curl: .98, power: accent }],
      advance: .13 + .29 * accent,
    };
  }
  const motion = move.motion!;
  const frame = poseAt(move.gear, motion, Math.min(1, at / (motionSeconds[motion] * FPS)));
  const { pose } = frame;
  const gauntlet = move.gear === 'gauntlets';
  // Keep the companion hand clear of the face as the foreground glove crosses.
  for (const [index, hand] of frame.hands.entries()) {
    const joint = index ? pose.rightHand : pose.leftHand;
    const focus = hand.power * accent;
    const inset = move.gear === 'gloves' ? .49 : .28;
    const drop = move.gear === 'gloves' ? .23 * (1 - hand.power) : 0;
    joint.position = offset(joint.position, -hand.side * inset * focus, gauntlet ? 0 : adjust * focus - drop, .25 * focus);
  }
  const advance = move.gear === 'frost' ? .83 : gauntlet ? .74 : .61;
  const carry = smoothstep(local, 0, move.hits[0]) * (1 - smoothstep(local, move.hits.at(-1)!, move.length + 3));
  return {
    pose: { ...pose, turn: -.09 }, hands: frame.hands, sword: 0, advance: .19 + advance * (.55 * carry + .45 * accent),
    gloves: Number(move.gear === 'gloves'), gauntlets: Number(gauntlet), frost: Number(move.gear === 'frost'),
  };
}

function transition(a: Performance, b: Performance, weight: number): Performance {
  if (weight <= 0) return a;
  if (weight >= 1) return b;
  const mix = (x: number, y: number) => lerp(x, y, weight);
  return {
    pose: blendPose(a.pose, b.pose, weight),
    advance: mix(a.advance, b.advance), sword: mix(a.sword, b.sword),
    gloves: mix(a.gloves, b.gloves), gauntlets: mix(a.gauntlets, b.gauntlets), frost: mix(a.frost, b.frost),
    hands: a.hands.map((hand, i) => ({
      curl: mix(hand.curl, b.hands[i].curl), scale: mix(hand.scale, b.hands[i].scale), power: mix(hand.power, b.hands[i].power),
    })),
  };
}

function linkedPose(sequence: Sequence, time: number, height: number) {
  const step = activeStep(sequence, time);
  if (!step) return ready();
  const first = sequence.steps[0];
  const opening = () => sequence.playback === 'loop' && first.move.clip ? perform(first, 0, height) : ready();
  const recover = (action: Performance, end: number) => transition(action, opening(), smoothstep(time - end, 0, 14));
  const current = perform(step, time, height);
  const age = time - step.start;
  if (age < 6) {
    const previous = sequence.steps[step.index - 1];
    let outgoing = previous ? perform(previous, time, height) : opening();
    if (previous && step.start > previous.end) outgoing = recover(outgoing, previous.end);
    return transition(outgoing, current, smoothstep(age, 0, 6));
  }
  if (time >= step.end) return recover(current, step.end);
  return current;
}

export function sampleSequence(sequence: Sequence, time: number, height: number) {
  const frame = linkedPose(sequence, time, height);
  const { pose, advance } = frame;
  // Open the torso toward the audience while the floating hands travel across the court.
  const [pitch, yaw, roll] = pose.body.rotation;
  const stride = advance / playerScale;
  const lift = .101 * Math.sin(Math.min(1, stride) * Math.PI);
  frame.pose = {
    ...pose,
    body: { ...pose.body, rotation: [pitch, .72 * yaw - .66, roll] },
    leftFoot: { ...pose.leftFoot, position: offset(pose.leftFoot.position, 0, lift, -.18 * stride) },
    rightFoot: { ...pose.rightFoot, position: offset(pose.rightFoot.position, 0, 0, -.78 * stride) },
  };
  return frame;
}
