import { aqueductCourt } from '../sim/aqueductLayout';
import { courtWings } from '../sim/aqueductCourtLayout';
import { groundHeight } from '../sim/terrain';
import type { Monument } from '../sim/types';
import { hash, shade, type CubeArt } from './cubeArt';
import { colors as c, craft, floorPavers, pottery, type PropGroup } from './storybookKit';
import { packedGoods, plantedBank, shadeCanopy } from './spineKit';

function balconies(block: Monument, level: number, boxes: CubeArt[]) {
  const { x, z, w, d, h, y, color } = block, face = z + d / 2;
  const floor = y + h * level, pitch = w * .155;
  boxes.push(craft(x, floor - .22, face + .03, w + .042, .113, .25, shade(color, 1.24), 'stone'));
  for (const side of [-1.5, -.5, .5, 1.5]) {
    const at = x + pitch * side;
    boxes.push(craft(at, floor, face + .035, pitch * .59, h * .115, .08, c.lintel, 'timber'),
      craft(at, floor + h * .112, face + .095, pitch * .72, .115, .17, c.pale, 'stone'));
  }
  for (const side of [-1, 1]) {
    boxes.push(craft(x + side * (w / 2 + .033), floor + .06, z - d * .11, .095, h * .12, d * .115,
      c.darkStone, 'timber'));
  }
}

function house(block: Monument, index: number): PropGroup {
  const { id, x, y, z, w, h, d, color } = block;
  const roof = [c.deepGlaze, 0xaa5f42, c.sandstone, 0x448783][index % 4];
  const parts: CubeArt[] = [
    craft(x, y - .06, z, w, h + .06, d, color, 'brick'),
    craft(x, y - .09, z, w + .15, .36, d + .11, shade(color, .83), 'stone', 'dressed'),
    craft(x, y + h - .20, z, w + .36, .17, d + .33, c.pale, 'stone', 'dressed'),
    craft(x, y + h - .062, z, w + .24, .15, d + .23, roof, 'tile', 'dressed'),
    craft(x, y + .02, z + d / 2 + .042, w * .20, Math.min(2.06, h * .43), .098, c.lintel, 'timber'),
  ];
  balconies(block, .56, parts);
  if (h >= 7) balconies(block, .79, parts);
  for (const side of [-1, 1]) {
    parts.push(craft(x + side * (w / 2 - .095), y + h + .086, z, .20, .37, d + .06, color, 'brick'),
      craft(x + side * (w / 2 - .095), y + h + .432, z, .24, .077, d + .119, c.pale, 'stone'));
  }
  if (index % 3 !== 1) {
    const px = x + (index % 2 ? -.91 : .84), pz = z - .42, rise = 1.75 + hash(index, 72) * 1.37;
    parts.push(craft(px, y + h + .07, pz, 1.69, rise, 1.52, shade(color, 1.045), 'brick'),
      craft(px, y + h + .35, pz + .767, .83, rise - .49, .05, c.lintel, 'brick'),
      craft(px, y + h + rise, pz, 1.87, .17, 1.72, roof, 'tile', 'dressed'));
    for (const slat of [-.25, .25]) parts.push(craft(px + slat, y + h + .31, pz + .8, .105, rise - .36, .142, c.pale, 'stone'));
    if (id === 'falls-keeper' || id === 'west-lime-house') {
      parts.push(craft(x - w * .34, y + h - 4, z + d * .506, .68, 3.85, .055, c.glaze, 'cloth'),
        craft(x - w * .34, y + h - 3.76, z + d * .512 + .02, .59, .11, .058, c.linen, 'cloth'));
    }
  }
  return { id, x, y, z, boxes: parts };
}

function shadeWalk(): PropGroup[] {
  const locations = [[-36.1, 10.2, 3.9, 2.78, c.glaze], [-36.8, 14.2, 3.15, 2.96, 0xa95645],
    [-24.8, 14.2, 3.5, 2.64, 0x457b83], [-6.5, 1.9, 5, 3.1, 0x406b82], [3.5, -4.02, 4.3, 3.1, 0xb06d44]];
  return locations.map(([x, z, w, d, color], index) => {
    const y = groundHeight(x, z);
    return { id: `court-aqueduct-shade-${index}`, x, y, z, boxes: [
      ...shadeCanopy(x, y, z, w, d, color, 2.6),
      ...packedGoods(x - w * .23, y, z - d * .15, index % 2 ? c.terra : c.warmGlaze),
    ] };
  });
}

function terraces(): PropGroup[] {
  const { x, z } = aqueductCourt;
  return [
    { id: 'court-waterfront-pavers', x, y: groundHeight(x, z), z: z + 3.4, boxes: floorPavers(x, z + 3.4, 9, 2, 1.1, 1.14) },
    ...[[-35.73, 15.85], [-27.1, 15.77], [-35.2, 1.5], [-28.0, -5.9], [-38.15, 8.5]].map(([px, pz], index) => {
      const y = groundHeight(px, pz);
      return { id: `court-waterfront-trees-${index}`, x: px, z: pz, y, boxes: [
        craft(px, y, pz, 1.21, .24, 1.16, c.grout, 'stone', 'dressed'),
        ...plantedBank(px, pz, index + 17),
        ...pottery(px + .71, y, pz + .28, .48, c.terra),
      ] };
    }),
  ];
}

function insetBridgeDeck(): PropGroup {
  const x = -32, z = 3, y = 5.4;
  const boxes = [craft(x, y - .36, z, 7.96, .345, 3.03, c.sandstone, 'brick'),
    craft(x, y + .005, z, 7.92, .021, 2.95, c.pale, 'stone')];
  for (const side of [-1, 1]) {
    const at = z + side * 1.42;
    boxes.push(craft(x, y - .26, at, 7.98, .15, .19, c.deepGlaze, 'tile'));
    for (const px of [-35.8, -33.13, -30.86, -28.2]) boxes.push(craft(px, y - .22, at, .18, .21, .21, c.pale, 'stone'));
  }
  return { id: 'court-aqueduct-footbridge-trim', x, z, y, boxes, cutaway: { width: 8, depth: 3, bottom: 5.04 } };
}

export const aqueductCourtArt: readonly PropGroup[] = [
  ...courtWings.map(house), insetBridgeDeck(), ...shadeWalk(), ...terraces(),
];
