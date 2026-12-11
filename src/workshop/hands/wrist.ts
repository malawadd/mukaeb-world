import { Euler, MathUtils, Quaternion, Vector3 } from 'three';
import type { Vec3 } from '../../character/animations/model';

// The cuff is at -Y, knuckles at +Y, and the embroidered back at +Z.
// Pitch takes fingers from up through forward to down. Twist rolls the
// palm around the fingers. Spread fans the hands apart and turn steers the arc.
export function wrist(pitch: number, twist: number, spread = 0, turn = 0) {
  return { pitch, twist, spread, turn };
}

export type Wrist = ReturnType<typeof wrist>;

// Blend the authored arcs before composing axes. In particular, down -> up
// should always pass in front of the body, even across an Euler wrap.
export function blendWrist(a: Wrist, b: Wrist, weight: number) {
  const { lerp } = MathUtils;
  return wrist(
    lerp(a.pitch, b.pitch, weight), lerp(a.twist, b.twist, weight),
    lerp(a.spread, b.spread, weight), lerp(a.turn, b.turn, weight),
  );
}

const localY = new Vector3(0, 1, 0);
const spin = new Quaternion(), swing = new Quaternion(), angles = new Euler();

export function wristRotation(side: number, { pitch, twist, spread, turn }: Wrist): Vec3 {
  spin.setFromAxisAngle(localY, side * twist);
  swing.setFromEuler(angles.set(pitch, side * turn, -side * spread, 'YZX'));
  angles.setFromQuaternion(swing.multiply(spin), 'XYZ');
  return [angles.x, angles.y, angles.z];
}

export function restingWrist(id: string, side: number, clock: number) {
  const sway = .058 * Math.sin(clock);
  if (id === 'bare') return wrist(.14 + sway, .25, .08);
  if (id === 'cannon' && side > 0) return wrist(.92 + sway, -.14, -.09);
  if (id === 'magnet') return wrist(2.5 + sway, 2.54, -.12);
  return wrist(2.91 + sway, 2.21 + .092 * Math.cos(clock), -.098 + sway);
}
