import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Point, Position } from '../../free-roam/sim/types';
import { beam } from './orchardArtKit';

export type LanternChamber = 'yard' | 'gallery' | 'matron';
export type LanternArtPlayer = Position & { yaw?: number };
export type Fixture = { at: Point; halfWidth: number; halfDepth: number; height: number };

export const lanternColors = {
  slate: 0x393949, dark: 0x302b36, ochre: 0xba7953, clay: 0x9e624d, wood: 0x754d36,
  brass: 0xcb9851, copper: 0xa75d44, cream: 0xf0d1a0, amber: 0xffcf7b, flame: 0xff9258,
  frost: 0xa3f0ef, cold: 0xa6d9ea, blue: 0x74c5ed, cobalt: 0x536fa3, purple: 0x7e6996, teal: 0x428e8b,
  jade: 0x83dbb4, peril: 0xff7063, rust: 0x854d3f, rose: 0xcb78a1, pale: 0xe9eef7,
};

export function lanternGroup(id: string, at: Point, boxes: readonly CubeArt[], y = 0, groundEffect = false): PropGroup {
  return { id: `lantern-${id}`, x: at.x, z: at.z, y, boxes, groundEffect };
}

export function lanternLens(at: Position, color: number, scale = 1): CubeArt[] {
  const { x, y, z } = at;
  return [
    craft(x, y, z, .68 * scale, .16 * scale, .65 * scale, lanternColors.slate, 'tile', 'dressed'),
    craft(x, y + .16 * scale, z, .52 * scale, .50 * scale, .50 * scale, color, 'lamp', 'dressed'),
    craft(x, y + .66 * scale, z, .71 * scale, .14 * scale, .67 * scale, lanternColors.copper, 'tile', 'dressed'),
    craft(x, y + .80 * scale, z, .29 * scale, .11 * scale, .28 * scale, lanternColors.brass, 'tile', 'dressed'),
    ...[-1, 1].flatMap(a => [-1, 1].map(b => craft(x + a * .246 * scale, y + .143 * scale, z + b * .235 * scale,
      .068 * scale, .54 * scale, .068 * scale, lanternColors.slate, 'tile'))),
  ];
}

export function glassGrowth(at: Position, size: number, color: number, seed: number, count = 4): CubeArt[] {
  const prisms: CubeArt[] = [];
  for (let i = 0; i < count; i++) {
    const angle = hash(seed, i, 19) * Math.PI * 2, radius = i ? size * (.12 + hash(i, seed, 102) * .55) : 0;
    const x = at.x + Math.sin(angle) * radius, z = at.z + Math.cos(angle) * radius;
    const high = size * (i === 0 ? 1.34 : .47 + hash(seed, i, 43) * .58), width = size * (.15 + hash(i, seed, 5) * .16);
    const glow = i % 3 === 0 ? lanternColors.blue : color;
    prisms.push({ ...craft(x, at.y, z, width * 1.29, high * .74, width, shade(glow, .76 + hash(seed, i, 61) * .33),
      'salt', 'outcrop', angle), riseX: high * .14 });
    prisms.push({ ...craft(x + width * .09, at.y + high * .69, z, width * .86, high * .27, width * .89,
      shade(glow, 1.18), i % 2 ? 'salt' : 'lamp', 'outcrop', angle), riseX: high * .22 });
  }
  return prisms;
}

export function braceBeam(a: Position, b: Position, scale: number, color: number) {
  return [beam(a, b, .20 * scale, .23 * scale, color),
    craft(a.x, a.y - .05, a.z, .31 * scale, .12 * scale, .32 * scale, lanternColors.copper, 'tile', 'dressed'),
    craft(b.x, b.y - .05, b.z, .31 * scale, .12 * scale, .32 * scale, lanternColors.copper, 'tile', 'dressed')];
}
