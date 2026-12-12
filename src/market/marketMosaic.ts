import { shade, type CubeArt } from '../free-roam/renderers/cubeArt';
import { craft } from '../free-roam/renderers/storybookKit';
import { marketCourts, districtLandmarks } from './marketDistricts';

const midnight = 0x183758, enamel = 0x148995, cream = 0xffdc9a, copper = 0xcb693b;
const gold = 0xf3a640;
const glaze = [enamel, copper, 0x963759];
const turn = Math.PI / 4;

function windRose(x: number, z: number, r: number, dye: number): CubeArt[] {
  const tile = (y: number, a: number, u: number, v: number, w: number, d: number, c: number) =>
    craft(x + r * (Math.cos(a) * u + Math.sin(a) * v), .049 + y * .0023,
      z + r * (Math.cos(a) * v - Math.sin(a) * u), r * w, .002, r * d, c, 'tile', undefined, a);
  const star = (y: number, size: number, color: number) =>
    [0, turn].map((a) => tile(y, a, 0, 0, size, size, color));
  const pieces = [
    ...star(0, 1.44, midnight), ...star(1, 1.38, gold),
    ...star(2, 1.31, dye), ...star(3, 1.14, midnight),
  ];
  for (let i = 0; i < 8; i++) {
    const a = turn * i;
    pieces.push(
      tile(4, a + turn, -.39, .39, .28, .28, i % 2 ? cream : gold),
      tile(5, a + turn, -.39, .39, .17, .17, dye),
      tile(6, a, 0, .79, .064, .12, cream),
    );
  }
  pieces.push(...star(7, .54, gold), ...star(8, .40, dye),
    tile(9, turn, 0, 0, .21, .21, cream), tile(10, turn, 0, 0, .098, .098, midnight));
  return pieces;
}

function border(x: number, z: number, length: number, across: boolean, dye: number) {
  const pieces: CubeArt[] = [];
  for (const side of [-1, 1]) {
    const u = x + (across ? 0 : side * 1.94);
    const v = z + (across ? side * 1.94 : 0);
    const band = (y: number, w: number, tone: number) =>
      craft(u, y, v, across ? length : w, .003, across ? w : length, tone, 'tile');
    pieces.push(band(.036, .26, shade(dye, .65)), band(.041, .17, gold), band(.045, .095, dye));
    for (let i = 0; i < length - .2; i += 1.33) {
      const s = i - length / 2 + .15;
      const atX = u + (across ? s : 0), atZ = v + (across ? 0 : s);
      pieces.push(
        craft(atX, .049, atZ, .28, .003, .28, dye, 'tile', undefined, turn),
        craft(atX, .054, atZ, .14, .003, .14, cream, 'tile', undefined, turn),
      );
    }
  }
  return pieces;
}

export const marketMosaic = [
  ...border(.18, 5.9, 12.5, false, enamel),
  ...windRose(.18, 4.38, 2.18, enamel),
  ...windRose(.18, -1.3, 1.32, copper),
  ...windRose(.18, 11.68, 1.21, enamel),
  ...marketCourts.flatMap(({ x, z }, i) => windRose(x, z, 1.25, glaze[i - 1] ?? enamel)),
  ...districtLandmarks.flatMap(({ x, z }, i) => windRose(x, z, 2.49, glaze[i])),
];
