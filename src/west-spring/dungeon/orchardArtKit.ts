import { hash, shade, type CubeArt, type Finish } from '../../free-roam/renderers/cubeArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Point, Position } from '../../free-roam/sim/types';

export type OrchardChamber = 'span' | 'graft' | 'engine';
export type OrchardArtPlayer = Position & { yaw?: number };
type Height = (x: number, z: number) => number;

export const orchardPigments = {
  ink: 0x35333a, basalt: 0x555052, moss: 0x64775a, fern: 0x91aa67, leaf: 0xa9c785, flower: 0xffcf9c,
  clay: 0xaa745e, sand: 0xcd9b71, chalk: 0xe5bc91, wood: 0x8f624a, reed: 0xaf8f60, root: 0x78513d,
  copper: 0xa6674c, brass: 0xd69a56, teal: 0x588b80, stream: 0x4f8588, glow: 0x9fe5bf, cold: 0xa6d9ea,
  pale: 0xcdb17c, warning: 0xffcd6c, danger: 0xf27555, dead: 0xcb99b2,
};

export function orchardGroup(id: string, at: Point, boxes: readonly CubeArt[], y = 0, onFloor = false): PropGroup {
  return { id: `orchard-${id}`, ...at, y, boxes, groundEffect: onFloor };
}

export function beam(a: Position, b: Position, w: number, h: number, color: number, material: Finish = 'timber'): CubeArt {
  const dx = b.x - a.x, dz = b.z - a.z;
  return {
    ...craft((a.x + b.x) * .5, (a.y + b.y - h) * .5, (a.z + b.z) * .5, w, h,
      Math.max(.20, Math.hypot(dx, dz) + .12), color, material, undefined, Math.atan2(dx, dz)),
    riseZ: b.y - a.y,
  };
}

export function beamAt(a: Point, b: Point, height: Height, width: number, color: number, material: Finish = 'lamp',
  lift = .042, thickness = .026) {
  return beam({ ...a, y: height(a.x, a.z) + lift }, { ...b, y: height(b.x, b.z) + lift }, width, thickness, color, material);
}

export function rock(x: number, y: number, z: number, w: number, h: number, d: number, color: number, seed: number) {
  const pieces: CubeArt[] = [];
  for (let i = 0; i < 5; i++) {
    const tilt = hash(seed, i, 31) - .5, thickness = 1.03 + hash(seed, i, 94) * .13;
    const taper = 1.11 - i * .112;
    const breadth = w * taper * (.87 + hash(i, seed, 24) * .20);
    pieces.push({ ...craft(x + w * tilt * .24, y + h * i / 5, z + d * tilt * .21, breadth,
      h / 5 * thickness + .11, d * taper, shade(color, .73 + hash(seed, i, 90) * .39), 'stone',
      'outcrop', tilt * .6), riseX: tilt * h / 7 });
    if (i % 2) pieces.push(craft(x + w * tilt * .18, y + h * (i + .8) / 5, z + d * tilt * .28,
      breadth * 1.05, .085 + hash(i, seed, 44) * .13, d * taper * 1.015, shade(color, 1.10), 'stone', 'outcrop', tilt * .6));
  }
  return pieces;
}

export function reedClump(x: number, y: number, z: number, size: number, seed: number, flower: boolean): CubeArt[] {
  const boxes: CubeArt[] = [];
  for (let i = 0; i < 5; i++) {
    const a = hash(i, seed, 61) * Math.PI * 2, h = size * (.43 + hash(i, seed, 117));
    const rx = x + Math.sin(a) * size * .48, rz = z + Math.cos(a) * size * .48;
    const top = { x: rx + Math.sin(a) * .18, y: y + h, z: rz + Math.cos(a) * .19 };
    boxes.push(beam({ x, y: y + .032, z }, top, .076 + size * .035, .103,
      shade(orchardPigments.fern, .74 + hash(seed, i, 42) * .41), 'cloth'));
    if (flower && i % 3 === 0) boxes.push(craft(top.x, top.y - .063, top.z, .14 + size * .075, .15 + size * .14,
      .15 + size * .079, i === 0 ? orchardPigments.flower : orchardPigments.pale, 'lamp', 'outcrop'));
  }
  return boxes;
}

export function lensPost(at: Point, height: number, tone: number, lift = 1.32): CubeArt[] {
  const { x, z } = at, p = orchardPigments;
  return [craft(x, height, z, .76, .15, .76, p.basalt, 'stone', 'dressed'),
    craft(x, height + .15, z, .22, lift, .22, p.wood, 'timber', 'dressed'),
    craft(x, height + lift + .15, z, .44, .29, .44, tone, 'lamp', 'dressed'),
    craft(x, height + lift + .44, z, .50, .10, .50, p.pale, 'tile', 'dressed')];
}

export function chevron(at: Point, direction: number, height: Height, tint: number, size = .64): CubeArt[] {
  const vx = Math.sin(direction), vz = Math.cos(direction);
  const nose = { x: at.x + vx * size * .44, z: at.z + vz * size * .44 };
  return [-1, 1].map(side => beamAt({ x: at.x - vx * size * .34 + vz * size * .50 * side,
    z: at.z - vz * size * .34 - vx * size * .50 * side }, nose, height, .081, tint));
}

export function inlay(at: Point, height: Height, tint: number, radius = .95, count = 12) {
  return Array.from({ length: count }, (_, i) => {
    const a = i * Math.PI * 2 / count, x = at.x + Math.sin(a) * radius, z = at.z + Math.cos(a) * radius;
    return craft(x, height(x, z) + .023, z, .080, .036, radius * .36, tint, 'lamp', undefined, a + Math.PI / 2);
  });
}

export function nurseryLantern(at: Position, tone: number, scale = 1) {
  const { x, y, z } = at, p = orchardPigments;
  return [craft(x, y, z, .72 * scale, .15 * scale, .71 * scale, p.root, 'timber', 'dressed'),
    craft(x, y + .15 * scale, z, .51 * scale, .52 * scale, .51 * scale, tone, 'lamp', 'dressed'),
    craft(x, y + .65 * scale, z, .68 * scale, .14 * scale, .67 * scale, p.brass, 'tile', 'dressed'),
    ...[-1, 1].flatMap(a => [-1, 1].map(b => craft(x + a * .24 * scale, y + .11 * scale,
      z + b * .24 * scale, .085 * scale, .61 * scale, .085 * scale, p.root, 'timber')))];
}
