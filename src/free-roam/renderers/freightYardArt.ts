import { groundHeight } from '../sim/terrain';
import type { CubeArt } from './cubeArt';
import { lantern, packedGoods, plantedBank, shadeCanopy } from './spineKit';
import { colors as c, craft, floorPavers, type PropGroup } from './storybookKit';

function roof(x: number, z: number, width: number, tone: number, high: number) {
  const ground = groundHeight(x, z), span = width / 2;
  const pieces = [craft(x, ground + high - .22, z, width + .52, .14, 3.57, c.oldTimber, 'timber', 'dressed'),
    craft(x, ground + high - .10, z, width + .4, .11, 3.38, tone, 'tile', 'dressed'),
    craft(x, ground + high + .021, z -.42, width * .92, .098, 2.09, c.terra, 'tile'),
    craft(x, ground + high - .34, z - 1.61, width, .18, .26, c.pale, 'stone')];
  for (const side of [-1, 1]) for (const dx of [-span + .23, -.02, span - .23]) {
    const px = x + dx, pz = z + side * 1.46, y = groundHeight(px, pz);
    pieces.push(craft(px, y - .13, pz, .43, ground + high - y, .45, c.oldTimber, 'timber'),
      craft(px, y - .12, pz, .69, .61, .68, c.sandstone, 'stone', 'dressed'));
  }
  return pieces;
}

function yard(id: string, x: number, z: number, color: number, wide: number): PropGroup[] {
  const y = groundHeight(x, z), shadeZ = z + 4.9;
  const roofY = groundHeight(x, shadeZ), court = floorPavers(x, z, wide, 4, 1.55, 1.64);
  const shelter: CubeArt[] = [
    ...roof(x, shadeZ, wide * 1.65, color, 3.4),
    ...packedGoods(x + 1.55, roofY, shadeZ, color),
    ...packedGoods(x - 1.45, roofY, shadeZ + .29, c.salt),
    ...shadeCanopy(x - 5.05, groundHeight(x - 5.05, z + .2), z + .2, 2.8, 4.1, color, 2.48),
    ...lantern(x + 4.9, groundHeight(x + 4.9, z + 1.8), z + 1.8, 1.33),
  ];
  return [
    { id: `freight-yard-floor-${id}`, x, y, z, boxes: court },
    { id: `freight-yard-cover-${id}`, x, y: roofY, z: shadeZ, boxes: shelter },
  ];
}

function orchard(x: number, z: number) {
  const y = groundHeight(x, z);
  const boxes = [craft(x, y - .22, z, 3.1, .38, 2.48, c.grout, 'stone', 'dressed'),
    craft(x, y + .10, z, 2.79, .21, 2.18, 0x827754, 'stone', 'dressed'),
    ...plantedBank(x - .59, z + .17, Math.round(x + z)),
    ...plantedBank(x + .70, z - .19, Math.round(x - z))];
  return { id: `freight-orchard-${x}-${z}`, x, y, z, boxes };
}

export const freightYardArt: readonly PropGroup[] = [
  ...yard('court-east', 20, 49.3, c.glaze, 7),
  ...yard('waystation-west', 48.5, 44, 0xb87552, 8),
  ...yard('waystation-south', 86, 48, c.deepGlaze, 7),
  ...yard('court-west', -27, 47, 0x3f8183, 6),
  orchard(24, 54), orchard(35.8, 54.5), orchard(33, 58.6),
  orchard(-23, 53.3), orchard(-26.8, 55.3), orchard(54.7, 52.6), orchard(62.1, 48.8),
];
