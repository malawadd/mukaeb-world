import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft } from '../../free-roam/renderers/storybookKit';
import { beam, rock } from './orchardArtKit';
import { loomColors as p, loomGroup } from './loomArtKit';

const pool = 0x57b8bc, foam = 0xb8f0d9, ochre = 0xd59b68;

function terrace(x: number, z: number, top: number, width: number, depth: number) {
  const boxes = [craft(x, -3.16, z, width, top + 3.11, depth, ochre, 'brick', 'dressed'),
    craft(x, top - .13, z, width + .20, .26, depth + .08, p.chalk, 'stone', 'dressed'),
    craft(x + width * .40, top - .59, z, width * .25, .20, depth + .14, p.clay, 'brick', 'outcrop')];
  for (let i = 0; i < 6; i++) {
    const piece = z + (i - 2.5) * depth / 6, offset = hash(i, Math.floor(x), 39);
    boxes.push(craft(x + width * .50, top - .44 - offset * .41, piece, .25, .23, depth / 6 * .88,
      shade(ochre, .90 + offset * .26), 'brick', 'dressed'));
  }
  return boxes;
}

function house(x: number, z: number, y: number, high: number, width: number, tint: number) {
  const boxes = [craft(x, y, z, 2.28, high, width, tint, 'brick', 'dressed'),
    craft(x, y + high - .08, z, 2.63, .29, width + .35, p.celadon, 'tile', 'dressed'),
    craft(x - .25, y + high + .19, z - width * .09, 1.58, .49, width * .57, p.chalk, 'brick', 'dressed'),
    craft(x - .27, y + high + .64, z - width * .09, 1.79, .17, width * .59, p.cream, 'stone', 'dressed')];
  for (let i = 0; i < 3; i++) {
    const bay = z + (i - 1) * width * .29;
    boxes.push(craft(x + 1.151, y + high * .51, bay, .078, .52, .32, p.umber, 'brick', 'dressed'),
      craft(x + 1.223, y + high * .51 + .49, bay, .153, .11, .49, p.chalk, 'stone', 'dressed'));
  }
  return boxes;
}

function oasisPalm(x: number, y: number, z: number, scale: number, turn: number) {
  const boxes: CubeArt[] = [], bark = 0x926448;
  for (let i = 0; i < 6; i++) {
    const lean = i * i * .022 * scale, high = i * .53 * scale;
    boxes.push(craft(x + lean, y + high, z + lean * .31, (.375 - i * .017) * scale, .59 * scale,
      (.34 - i * .014) * scale, shade(bark, .95 + i * .025), 'timber', 'outcrop', i * .18));
  }
  const crown = { x: x + .57 * scale, y: y + 3.23 * scale, z: z + .19 * scale };
  boxes.push(craft(crown.x, crown.y - .18 * scale, crown.z, .48 * scale, .56 * scale, .43 * scale,
    0x4d763d, 'cloth', 'outcrop'));
  for (let i = 0; i < 8; i++) {
    const angle = i * Math.PI / 4 + turn, vx = Math.sin(angle), vz = Math.cos(angle);
    const length = (1.38 + hash(i, 11, 32) * .62) * scale;
    const leaf = (fraction: number, lift: number) => ({ x: crown.x + vx * length * fraction,
      y: crown.y + lift * scale, z: crown.z + vz * length * fraction });
    const tint = [0x648c4e, 0x91a956, 0x4f8b55, 0x779944][i % 4];
    boxes.push(beam(crown, leaf(.56, .37), .41 * scale, .081 * scale, tint, 'cloth'),
      beam(leaf(.50, .36), leaf(.83, .09), .35 * scale, .081 * scale, shade(tint, 1.16), 'cloth'),
      beam(leaf(.76, .13), leaf(1.09, -.42), .22 * scale, .065 * scale, shade(tint, 1.04), 'cloth'));
    for (const side of [-1, 1]) {
      const start = leaf(.43, .35);
      boxes.push(beam(start, { x: start.x + vx * .52 * scale + vz * side * .37 * scale, y: start.y - .28 * scale,
        z: start.z + vz * .52 * scale - vx * side * .37 * scale }, .12 * scale, .050 * scale, tint, 'cloth'));
    }
  }
  return boxes;
}

export function loomShaftVista(halfWidth: number) {
  const x0 = -halfWidth, at = { x: x0 - 7.8, z: -5.1 }, boxes: CubeArt[] = [];
  boxes.push(...terrace(x0 - 3.35, -1.7, .30, 4.38, 10.1), ...terrace(x0 - 7.48, -4.25, 1.34, 4.58, 16.75),
    ...terrace(x0 - 11.24, -7.91, 2.77, 4.97, 17.66), ...terrace(x0 - 14.08, -8.13, 4.13, 5.89, 20.06));
  boxes.push(...house(x0 - 10.81, -6.25, 2.95, 2.34, 2.95, ochre),
    ...house(x0 - 11.80, -9.63, 2.88, 4.12, 3.21, p.plaster),
    ...house(x0 - 13.31, -12.74, 4.17, 3.02, 2.86, p.clay),
    ...house(x0 - 12.47, -3.16, 3.21, 2.69, 2.77, shade(ochre, 1.09)));
  boxes.push(craft(x0 - 3.1, .48, -1.47, 3.98, .13, 2.88, pool, 'water', 'dressed'),
    craft(x0 - 6.64, 1.54, -4.50, 3.98, .09, 2.45, pool, 'water', 'dressed'),
    craft(x0 - 4.88, .57, -3.31, .24, 1.01, 1.44, 0x7ed1d4, 'water', 'dressed'),
    craft(x0 - 4.72, .59, -2.80, .083, .94, .22, foam, 'water', 'outcrop'),
    craft(x0 - 8.26, 1.63, -5.55, 3.33, .10, .73, 0x75c6c6, 'water', 'dressed'),
    craft(x0 - 8.74, 1.66, -5.60, .22, 1.38, .58, 0x8eddcf, 'water', 'dressed'));
  for (let i = 0; i < 6; i++) {
    boxes.push(craft(x0 - 2.94 - i * .31, .623, -1.94 + Math.sin(i * .9) * .21, .48, .020,
      .050, shade(foam, .93 + i * .021), 'water', 'dressed', i * -.07));
  }
  boxes.push(...oasisPalm(x0 - 5.66, 1.48, -1.16, .94, .19), ...oasisPalm(x0 - 9.05, 1.54, -6.12, 1.16, .63),
    ...rock(x0 - 15.11, 1.04, -15.3, 4.5, 8.33, 5.76, 0xc49478, 72));
  return { ...loomGroup('sunlit-oasis-vista-roof', at, boxes, 2.1), roof: true,
    cutaway: { width: 90, depth: 79, bottom: 12.6 } };
}
