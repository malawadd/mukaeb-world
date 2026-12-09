import { mix, offset } from '../vfx/art';
import type { Primitive, Vec3 } from '../vfx/model';

export type Bounds = { center: Vec3; axes: readonly [Vec3, Vec3, Vec3]; half: Vec3 };
export type Sweep = { from: Vec3; to: Vec3; radius: number };

export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const relative = (a: Vec3, b: Vec3) => offset(a, -b[0], -b[1], -b[2]);
export const sized = ([x, y, z]: Vec3, scale: number): Vec3 => [x * scale, y * scale, z * scale];

export function yawBounds(center: Vec3, half: Vec3, direction: number): Bounds {
  const yaw = direction * Math.PI / 4;
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return { center, half, axes: [[c, 0, -s], [0, 1, 0], [s, 0, c]] };
}

export function segmentContact({ from, to, radius }: Sweep, bounds: Bounds) {
  const start = relative(from, bounds.center);
  const movement = relative(to, from);
  let entry = 0, exit = 1;
  for (const [index, axis] of bounds.axes.entries()) {
    const point = dot(start, axis), stride = dot(movement, axis);
    const extent = bounds.half[index] + radius;
    if (Math.abs(stride) < 1e-8) {
      if (Math.abs(point) > extent) return undefined;
      continue;
    }
    const a = (-extent - point) / stride, b = (extent - point) / stride;
    entry = Math.max(entry, Math.min(a, b));
    exit = Math.min(exit, Math.max(a, b));
    if (entry > exit) return undefined;
  }
  return { at: mix(from, to, entry), entry };
}

export function outline(bounds: Bounds, color: number, flat = false): Primitive[] {
  const [a, b, c] = bounds.axes.map((axis, index) => sized(axis, bounds.half[index]));
  const at = (x: number, y: number, z: number): Vec3 => [
    bounds.center[0] + x * a[0] + y * b[0] + z * c[0],
    bounds.center[1] + x * a[1] + y * b[1] + z * c[1],
    bounds.center[2] + x * a[2] + y * b[2] + z * c[2],
  ];
  const side = (z: number) => [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([x, y]) => at(x, y, z));
  const front = side(flat ? 0 : 1), back = side(-1);
  const line = (points: Vec3[]): Primitive => ({ points, color, width: .016, alpha: .8, phase: 'impact' });
  const loop = (points: Vec3[]) => line([...points, points[0]]);
  return flat ? [loop(front)] : [loop(front), loop(back), ...front.map((point, index) => line([point, back[index]]))];
}
