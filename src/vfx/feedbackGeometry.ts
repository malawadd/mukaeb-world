import { clamp } from './art';
import type { Vec3 } from './model';

export { clamp, offset as pin } from './art';
import { offset as pin } from './art';

export const sand = 0xcb9365;
export const salt = 0xffeac5;
export const clay = 0x9b4e3b;
export const enamel = 0x48b9af;
export const ink = 0x335358;
export const ember = 0xf6aa56;

const sweep = 2 * Math.PI;
export const soften = (value: number) => 1 - (1 - clamp(value)) ** 2;

export function turn(
  center: Vec3, radiusX: number, radiusZ: number,
  start = 0, end = sweep, segments = 16, lift = 0,
): Vec3[] {
  return Array.from({ length: segments + 1 }, (_, index) => {
    const angle = start + (end - start) * index / segments;
    return pin(center, Math.cos(angle) * radiusX, lift, Math.sin(angle) * radiusZ);
  });
}

export function upright(
  center: Vec3, width: number, height: number, start = 0, end = sweep, segments = 12,
): Vec3[] {
  return Array.from({ length: segments + 1 }, (_, index) => {
    const angle = start + (end - start) * index / segments;
    return pin(center, Math.cos(angle) * width, Math.sin(angle) * height);
  });
}

export function chip(center: Vec3, size: number, roll: number, kind: 'sliver' | 'flint' | 'tile' = 'flint'): Vec3[] {
  const outline = kind === 'sliver'
    ? [[-.14, -.55], [-.22, .48], [.10, .73], [.17, -.49]]
    : kind === 'tile'
      ? [[-.48, -.30], [-.45, .40], [.37, .49], [.47, -.27]]
      : [[-.62, -.19], [-.20, .55], [.21, .40], [.51, -.34], [.05, -.46]];
  const sin = Math.sin(roll), cos = Math.cos(roll);
  return outline.map(([x, y]) => pin(center, size * (x * cos - y * sin), size * (x * sin + y * cos), x * size * .36));
}
