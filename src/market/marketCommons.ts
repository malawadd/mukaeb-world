import { shade, type CubeArt } from '../free-roam/renderers/cubeArt';
import { craft, pottery } from '../free-roam/renderers/storybookKit';
import { gardenSeat, meetingTables } from './marketLayout';

const saffron = 0xe4a33c, date = 0x762c4d, water = 0x187079;
const linen = 0xffdd9d, indigo = 0x20334b, walnut = 0x713d32, redClay = 0xaa523c;
const turn = Math.PI / 4;

// Cloth and stitching sit in the same composited layer as the paving.
function carpet(x: number, z: number, dye: number, width: number, depth: number) {
  const rug = [indigo, saffron, dye, linen, dye].map((tone, i) => {
    const edge = [0, .11, .23, .63, .69][i];
    return craft(x, .071 + i * .002, z, width - edge, .001, depth - edge, tone, 'cloth');
  });
  for (const side of [-1, 1]) {
    for (let k = -5; k <= 5; k++) {
      const px = x + k * (width - .8) / 10;
      const edge = z + side * (depth / 2 - .21);
      rug.push(craft(px, .083, edge, .132, .002, .132, k % 2 === 0 ? linen : saffron, 'cloth', undefined, turn));
    }
    rug.push(craft(x + side * 1.56, .081, z, .93, .001, .93, indigo, 'cloth', undefined, turn),
      craft(x + side * 1.56, .084, z, .82, .001, .82, saffron, 'cloth', undefined, turn),
      craft(x + side * 1.56, .087, z, .62, .001, .62, dye, 'cloth', undefined, turn));
  }
  return rug;
}

function tray(x: number, z: number, dyed: number): CubeArt[] {
  const pieces = [
    craft(x, .032, z, .87, .094, .87, walnut, 'timber', 'dressed'),
    craft(x, .12, z, .55, .4, .55, dyed, 'tile', 'dressed', turn),
    craft(x, .20, z, .62, .07, .62, saffron, 'tile', 'dressed', turn),
    craft(x, .45, z, 1.05, .14, 1.05, walnut, 'timber', 'dressed'),
    craft(x, .585, z, 1.11, .058, 1.11, saffron, 'tile', 'dressed'),
    craft(x, .642, z, 1.03, .018, 1.03, shade(walnut, 1.3), 'timber'),
    ...pottery(x + .02, .66, z - .32, .258, dyed),
    craft(x + .02, .929, z - .32, .16, .052, .17, saffron, 'tile', 'dressed'),
    craft(x + .02, .979, z - .32, .058, .062, .055, linen, 'tile', 'dressed'),
    { ...craft(x - .167, .79, z - .32, .21, .08, .07, saffron, 'tile'), riseX: -.12 },
  ];
  for (const side of [-1, 1]) {
    const px = x + side * .36;
    pieces.push(craft(px, .664, z - .2, .195, .021, .196, linen, 'tile', 'dressed'),
      craft(px, .686, z - .2, .145, .126, .144, dyed, 'tile', 'dressed'),
      craft(px, .813, z - .2, .104, .01, .102, walnut, 'tile'));
  }
  return pieces;
}

function gardenBench(x: number, z: number): CubeArt[] {
  const pieces = [
    craft(x, 0, z, 3.54, .31, .69, walnut, 'timber', 'dressed'),
    craft(x, .27, z, 3.66, .11, .74, saffron, 'timber', 'dressed'),
    craft(x, .12, z - .3, 3.61, .64, .125, redClay, 'timber', 'dressed'),
  ];
  for (const dx of [-1.15, 0, 1.15]) {
    pieces.push(craft(x + dx, .38, z, 1.11, .188, .696, dx ? date : water, 'cloth', 'dressed'),
      craft(x + dx, .56, z - .158, .89, .339, .324, dx ? redClay : date, 'cloth', 'dressed'));
  }
  for (const side of [-1, 1]) {
    const px = x + side * 2.18;
    pieces.push(...pottery(px, .031, z, .746, water));
    for (let i = -2; i <= 2; i++) {
      pieces.push({ ...craft(px + i * .118, .82 - .06 * Math.abs(i), z, .181, .35, .204,
        i % 2 ? 0x4e8055 : 0x8d9f48, 'cloth', 'outcrop', .6 * i), riseX: .26 * i });
    }
  }
  return pieces;
}

const [tea, garden] = meetingTables;
export const commonsWeave = [...carpet(tea.x, tea.z, water, 4.73, 2.28), ...carpet(garden.x, garden.z, date, 5.21, 2.72)];
export const commonsTables = [
  { ...tea, boxes: tray(tea.x, tea.z, water) },
  { ...garden, boxes: tray(garden.x, garden.z, date) },
  { ...gardenSeat, boxes: gardenBench(gardenSeat.x, gardenSeat.z) },
];
