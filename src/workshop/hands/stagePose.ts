import { MathUtils } from 'three';
import { joint, type Joint, type Vec3 } from '../../character/animations/model';
import { footSoleOffset } from '../../combat-motion/sockets';
import type { poseAt } from './motion';
import { blendWrist, type Wrist } from './wrist';

const { lerp, smoothstep } = MathUtils;
export type StagePose = ReturnType<typeof stagePose>;

export function stagePose(frame: ReturnType<typeof poseAt>, motion: string, t: number) {
  const special = motion === 'special';
  const ramp = (from: number, to: number) => smoothstep(t, from, to);
  const hold = (a: number, b: number, c: number, d: number) => ramp(a, b) * (1 - ramp(c, d));
  const beat = (start: number, peak: number, end: number) => hold(start, peak, peak, end);
  const weight = hold(0, .145, .787, 1);
  const peak = special ? .63 : motion === 'action' ? .54 : .42;
  const energy = beat(peak - .089, peak, peak + .174) + (motion === 'action' ? beat(.221, .295, .367) : 0);
  const load = hold(.045, special ? .32 : .193, peak - .116, peak);
  const echo = beat(peak, peak + .126, peak + .305);
  const { pose } = frame;
  pose.turn = lerp(pose.turn, .122, weight);
  if (weight > .25) {
    pose.faceReaction = {
      expression: energy > .86 ? 'effort' : t < peak + .14 ? 'focused' : undefined,
      happy: t > peak + .14, blink: t > .801 ? pose.faceReaction?.blink : load > .62 ? .18 : 0,
    };
  }

  function mix(a: Vec3, b: Vec3): Vec3 {
    return [lerp(a[0], b[0], weight), lerp(a[1], b[1], weight), lerp(a[2], b[2], weight)];
  }

  function blend(source: Joint, target: Joint) {
    source.position = mix(source.position, target.position);
    source.rotation = mix(source.rotation, target.rotation);
  }

  function hand(side: number, position: Vec3, wrist: Wrist, curl: number, power: number, scale = 1) {
    const [x, y, z] = position;
    const state = frame.hands[side < 0 ? 0 : 1];
    const socket = side < 0 ? pose.leftHand : pose.rightHand;
    socket.position = mix(socket.position, [x - side * 1.15, y - .98, z - .4]);
    state.wrist = blendWrist(state.wrist, wrist, weight);
    state.scale = lerp(1, scale, weight);
    state.power = weight * MathUtils.clamp(power, 0, 1);
    state.curl = lerp(state.curl, MathUtils.clamp(curl, 0, 1), weight);
  }

  function body(position: Vec3, rotation: Vec3, jump = 0) {
    const [x, y, z] = position;
    const flare = .071 + .36 * jump + .122 * echo + .075 * energy;
    blend(pose.body, joint(x, y + jump, z, ...rotation));
    blend(pose.leftCoat, joint(0, 0, 0, -.13 * echo, 0, -flare + .29 * rotation[1]));
    blend(pose.rightCoat, joint(0, 0, 0, -.13 * echo, 0, flare + .29 * rotation[1]));
    frame.leap = Math.min(1, jump * 1.8);
  }

  // Foot translations start and end on separate beats. During a pivot the sole stays over its anchor.
  function step(side: number, width: number, stride: number, heel: number, jump = 0, tuck = 0) {
    const start = side < 0 ? .016 : .146;
    const finish = side < 0 ? .862 : .742;
    const set = hold(start, start + .116, finish, finish + .116);
    const lift = Math.sin(set * Math.PI);
    const foot = joint(0, 0, 0, heel + .21 * lift + tuck, side * (.1 + .195 * set), side * .08);
    const [dx, dy, dz] = footSoleOffset(foot);
    foot.position = [side * width * set - dx, .125 * lift + jump - .16 - dy + .006, .034 + stride * set - dz];
    blend(side < 0 ? pose.leftFoot : pose.rightFoot, foot);
  }
  return { motion, special, t, ramp, hold, beat, energy, load, echo, body, hand, step };
}
