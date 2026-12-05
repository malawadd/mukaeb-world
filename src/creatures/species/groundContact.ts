import type { Vector3 } from 'three';

export function radialHinge(target: Vector3, upper: number, lower: number, side: number) {
  const { x, y, z } = target;
  const radial = Math.hypot(x, z);
  const length = Math.max(Math.abs(upper - lower) + .003, Math.min(upper + lower - .004, Math.hypot(radial, y)));
  const bend = -Math.acos((length ** 2 - upper ** 2 - lower ** 2) / (2 * upper * lower));
  const tilt = Math.atan2(y, radial) - Math.atan2(lower * Math.sin(bend), upper + lower * Math.cos(bend));
  const facing = side < 0 ? Math.PI - Math.atan2(-z, -x) : -Math.atan2(z, x);
  return { facing, tilt, bend };
}

export function stridePath(phase: number, distance: number, duty: number, lift: number) {
  const at = ((phase % 1) + 1) % 1;
  const swing = Math.max(0, (at - duty) / (1 - duty));
  return {
    travel: distance * (at <= duty ? duty / 2 - at : (swing - .5) * duty),
    lift: Math.sin(swing * Math.PI) * lift,
  };
}
