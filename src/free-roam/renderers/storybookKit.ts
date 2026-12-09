import { groundHeight } from '../sim/terrain';
import type { Position } from '../sim/types';
import { box, finish, hash, shade, type CubeArt, type Finish, type Silhouette } from './cubeArt';

export type PropGroup = Position & {
  id: string;
  boxes: readonly CubeArt[];
  roof?: boolean;
  groundEffect?: boolean;
  cutaway?: { width: number; depth: number; bottom: number };
};

export const colors = {
  sandstone: 0xc48a66, terra: 0xae694e, pale: 0xe6b58b, grout: 0x88624f,
  darkStone: 0x766052, salt: 0xd9d4b8, glaze: 0x307576, deepGlaze: 0x255557, warmGlaze: 0x529a91,
  oldTimber: 0x745643, wood: 0x986a49, lintel: 0x3c3b3a, ochre: 0xc79044,
  blueCloth: 0x544e70, linen: 0xe0a85b, lamp: 0xf2b964, water: 0x3c979e, waterShadow: 0x2c707e, reed: 0x8e895a,
};

export function craft(x: number, y: number, z: number, w: number, h: number, d: number, color: number,
  material: Finish, shape?: Silhouette, yaw?: number) {
  return finish(box(x, y, z, w, h, d, color, yaw), material, shape);
}

export function groupArt(id: string, x: number, z: number, art: CubeArt[], y = groundHeight(x, z)): PropGroup {
  const edge = art.reduce((max, item) => Math.max(max, item.z + item.d * .16), 0);
  return { id, x, y, z: z + edge, boxes: art.map((item) => ({ ...item, x: item.x + x, y: item.y + y, z: item.z + z })) };
}

export function lampPost(x: number, z: number, id: string, height = 2.3, y = groundHeight(x, z)) {
  const { darkStone, oldTimber, deepGlaze, terra } = colors;
  return groupArt(id, x, z, [
    craft(0, 0, 0, .66, .17, .65, darkStone, 'stone', 'dressed'),
    craft(0, .15, 0, .34, .24, .33, terra, 'brick'),
    craft(0, .39, 0, .16, height - .66, .16, oldTimber, 'timber'),
    craft(0, height - .29, 0, .41, .42, .39, deepGlaze, 'tile'),
    craft(0, height + .11, 0, .56, .12, .53, deepGlaze, 'tile', 'dressed'),
  ], y);
}

export function pottery(x: number, y: number, z: number, scale: number, color: number): CubeArt[] {
  return [
    craft(x, y, z, scale * .66, scale * .16, scale * .64, shade(color, .77), 'tile', 'dressed'),
    craft(x, y + scale * .16, z, scale * .78, scale * .53, scale * .76, color, 'tile', 'outcrop'),
    craft(x, y + scale * .67, z, scale * .47, scale * .10, scale * .46, shade(color, 1.13), 'tile', 'dressed'),
    craft(x, y + scale * .76, z, scale * .29, scale * .013, scale * .26, colors.lintel, 'brick'),
  ];
}

export function masonryBands(x: number, y: number, z: number, w: number, d: number, h: number): CubeArt[] {
  const result: CubeArt[] = [];
  const { pale, terra, sandstone, grout } = colors;
  const layers = Math.max(3, Math.round(h / 1.12));
  for (let i = 0; i < layers; i++) {
    const t = i / layers;
    const scale = (1 - t * .42) * (.90 + hash(i, 9, 57) * .1);
    const offset = (hash(i, 22, 51) - .5) * .35;
    const base = y + t * h;
    const step = h / layers;
    result.push(craft(x + offset, base, z - offset, w * scale, step + .065, d * scale, i % 3 === 0 ? terra : sandstone, 'stone', 'outcrop'));
    if (i % 2 === 1) result.push(craft(x + offset, base + step * .66, z - offset, w * scale * 1.025,
      .095 + hash(i, 3, 71) * .12, d * scale * 1.018, i % 4 === 1 ? pale : grout, 'stone', 'dressed'));
  }
  return result;
}

export function floorPavers(x: number, z: number, across: number, rows: number, w: number, spacing: number) {
  return Array.from({ length: across * rows }, (_, i) => {
    const col = i % across, row = Math.floor(i / across);
    const px = x + (col - (across - 1) * .5) * spacing, pz = z + (row - (rows - 1) * .5) * spacing;
    const tone = shade((row + col) % 4 === 0 ? colors.terra : colors.pale, .90 + hash(col, row, 401) * .16);
    return craft(px, groundHeight(px, pz) + .011, pz, w, .053, w, tone, 'stone', 'dressed');
  });
}
