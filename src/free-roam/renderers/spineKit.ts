import { groundHeight } from '../sim/terrain';
import { hash, shade, type CubeArt } from './cubeArt';
import { colors as c, craft, pottery } from './storybookKit';

export function shadeCanopy(x: number, y: number, z: number, width: number, depth: number, color = c.glaze, high = 2.9): CubeArt[] {
  const pieces: CubeArt[] = [];
  for (const side of [-1, 1]) for (const end of [-1, 1]) {
    const px = x + side * width * .45, pz = z + end * depth * .45;
    pieces.push(craft(px, y, pz, .22, high, .22, c.oldTimber, 'timber'));
    pieces.push(craft(px, y, pz, .42, .31, .42, c.grout, 'stone', 'dressed'));
  }
  for (let stripe = 0; stripe < 5; stripe++) {
    const offset = (stripe - 2) * width / 5;
    pieces.push(craft(x + offset, y + high - .08 - (2 - Math.abs(stripe - 2)) * .09, z,
      width / 5 - .022, .092, depth, stripe % 2 ? c.pale : color, 'cloth'));
  }
  pieces.push(craft(x, y + high - .23, z + depth * .48, width, .19, .07, color, 'cloth'));
  return pieces;
}

export function packedGoods(x: number, y: number, z: number, tone = c.ochre): CubeArt[] {
  return [craft(x, y, z, .92, .53, .81, c.wood, 'timber'),
    craft(x, y + .39, z, .96, .09, .85, c.oldTimber, 'timber'),
    craft(x, y + .15, z + .413, .73, .094, .03, tone, 'cloth'),
    ...pottery(x - .88, y, z + .18, .68, tone),
    ...pottery(x + .88, y, z - .18, .46, c.warmGlaze)];
}

export function windTower(x: number, y: number, z: number, h: number, body = c.terra): CubeArt[] {
  const parts = [craft(x, y, z, 1.66, h, 1.5, body, 'brick', 'dressed'),
    craft(x, y + h * .24, z, 1.79, .16, 1.62, c.pale, 'stone'),
    craft(x, y + h - .22, z, 1.85, .2, 1.66, c.deepGlaze, 'tile', 'dressed'),
    craft(x, y + h - 1.42, z + .753, 1.1, 1.1, .047, c.lintel, 'brick')];
  for (const side of [-1, 0, 1]) parts.push(craft(x + side * .41, y + h - 1.44, z + .804, .108, 1.16, .15, c.pale, 'stone'));
  return parts;
}

export function lantern(x: number, y: number, z: number, scale = 1, lit = false): CubeArt[] {
  return [craft(x, y, z, .18 * scale, 2.3 * scale, .18 * scale, c.oldTimber, 'timber'),
    craft(x, y + 1.91 * scale, z, .45 * scale, .33 * scale, .44 * scale, lit ? c.lamp : c.ochre, lit ? 'lamp' : 'tile'),
    craft(x, y + 2.22 * scale, z, .59 * scale, .17 * scale, .58 * scale, c.deepGlaze, 'tile', 'outcrop')];
}

export function pool(x: number, y: number, z: number, w: number, d: number, salt = false): CubeArt[] {
  return [craft(x, y - .015, z, w, .1, d, salt ? c.salt : c.grout, salt ? 'salt' : 'stone'),
    craft(x, y + .087, z, w - .5, .037, d - .45, salt ? 0x719e97 : c.waterShadow, 'water'),
    craft(x, y + .14, z - d * .48, w, .21, .31, salt ? c.pale : c.grout, salt ? 'salt' : 'stone'),
    craft(x, y + .14, z + d * .48, w, .18, .31, salt ? c.salt : c.sandstone, salt ? 'salt' : 'stone')];
}

export function plantedBank(x: number, z: number, seed: number): CubeArt[] {
  const y = groundHeight(x, z), h = 2.3 + hash(seed, 41) * 1.5;
  const pieces = [craft(x, y, z, .27, h, .26, c.oldTimber, 'timber')];
  for (let index = 0; index < 5; index++) {
    const angle = index * Math.PI * .4 + hash(seed, 22);
    const radius = .68 + hash(index, seed) * .44;
    pieces.push(craft(x + Math.sin(angle) * radius, y + h - .16 + index * .052, z + Math.cos(angle) * radius,
      .37, .25, 1.38, shade(0x62865d, .9 + hash(index, seed, 7) * .26), 'cloth', 'dressed', angle));
  }
  return pieces;
}
