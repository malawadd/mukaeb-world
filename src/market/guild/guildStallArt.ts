import { placeBoxes, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft } from '../../free-roam/renderers/storybookKit';
import { pitchFacing } from '../marketDistricts';
import { marketCanopy } from '../marketCanopy';
import type { GuildPlace } from './guildLayout';

const wood = 0x94523b, cedar = 0x522f34, brass = 0xe7a344, gold = 0xffdd85;
const dyes = { woven: 0x9a335b, pottery: 0x128b87, lanterns: 0xc54c36 };
const sides = [-1, 1];

function jug(x: number, y: number, z: number, size: number, glaze: number) {
  const ring = (h: number, w: number, height: number, color: number) =>
    craft(x, y + h * size, z, w * size, height * size, w * size, color, 'tile', 'dressed');
  return [ring(0, .57, .14, 0x19505c), ring(.13, .80, .47, glaze), ring(.60, .81, .07, brass),
    ring(.67, .70, .13, shade(glaze, 1.19)), ring(.8, .43, .13, glaze), ring(.92, .55, .08, gold),
    ring(1, .39, .012, 0x143542),
    ...[-1, 0, 1].map(i => craft(x + i * size * .18, y + size * .47, z + size * .4, .085 * size,
      .135 * size, .025, 0xfad990, 'tile', 'dressed'))];
}

function cage(x: number, z: number) {
  return [
    craft(x, 2.82, z, .047, .43, .047, brass, 'tile'),
    craft(x, 2.73, z, .21, .14, .21, brass, 'tile', 'dressed'),
    craft(x, 2.63, z, .49, .11, .49, 0x996031, 'tile', 'dressed'),
    craft(x, 2.20, z, .36, .43, .36, 0xffcb55, 'lamp', 'dressed'),
    craft(x, 2.25, z + .185, .15, .33, .026, 0xffefa1, 'lamp', 'dressed'),
    ...sides.flatMap(i => sides.map(j =>
      craft(x + i * .173, 2.19, z + j * .17, .04, .46, .04, 0xbb7032, 'tile'))),
    craft(x, 2.10, z, .48, .10, .48, brass, 'tile', 'dressed'),
    craft(x, 2.01, z, .28, .09, .28, 0xa85c2d, 'tile', 'dressed'),
    craft(x, 1.90, z, .099, .12, .099, gold, 'lamp', 'outcrop'),
  ];
}

function kilim(x: number, y: number, z: number, w: number, h: number) {
  const rug = [craft(x, y, z, w, h, .04, 0x872045, 'cloth')];
  for (const side of sides) {
    rug.push(craft(x + side * w * .43, y, z + .03, .043, h, .02, brass, 'cloth'));
    rug.push(craft(x, y + (side < 0 ? .04 : h - .08), z + .03, w, .04, .02, 0xe7823e, 'cloth'));
  }
  for (let row = -2; row <= 2; row++) {
    for (const side of row === -2 || row === 2 ? [0] : sides) {
      rug.push(craft(x + side * (2 - Math.abs(row)) * w * .105, y + h * (.455 + row * .123),
        z + .03, w * .134, h * .118, .032, gold, 'cloth'));
    }
  }
  for (let i = -3; i <= 3; i++) rug.push(craft(x + i * w * .133, y - .126, z, .059, .13, .045, brass, 'cloth'));
  return rug;
}

function display(decor: GuildPlace['decor']) {
  if (decor === 'pottery') return [
    ...jug(-1.03, .87, -1.4, .82, 0x198889), ...jug(-.5, .87, -1.18, .48, 0x40c1ae),
    ...jug(.85, .87, -1.36, .67, 0x1ba69a), ...jug(1.32, .075, -.49, .94, 0x188990),
  ];
  if (decor === 'lanterns') return [
    ...sides.flatMap(side => cage(1.28 * side, -.34)),
    ...sides.flatMap(side => [
      craft(side * .98, .87, -1.32, .45, .12, .42, brass, 'tile', 'dressed'),
      craft(side * .98, .99, -1.32, .32, .36, .30, 0xffdd75, 'lamp', 'dressed'),
      craft(side * .98, 1.35, -1.32, .41, .10, .42, brass, 'tile', 'dressed'),
      craft(side * .98, 1.45, -1.32, .21, .12, .20, cedar, 'tile', 'outcrop'),
    ]),
  ];
  if (decor === 'woven') return [
    craft(-.98, 2.63, -1.95, 1.14, .08, .08, brass, 'tile'), ...kilim(-.98, 1.45, -1.90, .88, 1.19),
    ...kilim(.64, .25, -.85, 1.18, .63),
    ...[0, 1, 2].flatMap(i => [
      craft(.91, .87 + i * .15, -1.36, .89 - i * .055, .15, .67, i === 1 ? 0xc45a48 : 0x973456, 'cloth', 'dressed'),
      ...sides.map(side => craft(.91 + side * .23, .875 + i * .15, -1.36, .068, .153, .675, brass, 'cloth')),
    ]),
  ];
  return [craft(0, .87, -1.34, .86, .58, .12, cedar, 'timber', 'dressed'),
    craft(0, .99, -1.264, .62, .34, .04, 0xffda96, 'cloth'), craft(0, 1.09, -1.23, .15, .13, .04, 0x993c32, 'tile')];
}

export function guildStall({ x, z, pitch, color, decor, packed }: Pick<GuildPlace, 'x' | 'z' | 'pitch' | 'color' | 'decor' | 'packed'>) {
  const facing = pitchFacing(pitch);
  const boxes: CubeArt[] = [];
  const pose = { x, z, y: 0, yaw: facing < 0 ? Math.PI : 0 };
  if (packed) {
    placeBoxes(boxes, pose, [
      craft(0, 0, -1.34, 2.84, .60, .72, cedar, 'timber', 'dressed'),
      ...[-1, 0, 1].map(i => craft(0, .6 + i * .07, -1.34 + i * .19, 2.7, .24, .29, color, 'cloth', 'dressed')),
      ...sides.map(i => craft(i * .78, .77, -1.34, .12, .11, .74, brass, 'tile')),
    ]);
    return { x, z: z - 1.34 * facing, boxes };
  }
  const cloth = decor ? dyes[decor] : color;
  placeBoxes(boxes, pose, [
    ...marketCanopy(0, -1.54, 3.41, 2.27, 3.27, cloth, decor ? 0xffdc92 : 0xe5bf95),
    craft(0, .03, -1.34, 2.84, .73, .72, cedar, 'timber', 'dressed'),
    craft(0, .74, -1.34, 3.02, .13, .92, wood, 'timber', 'dressed'),
    craft(0, .19, -.958, 2.59, .47, .055, shade(cloth, .73), 'cloth', 'dressed'),
    ...[.16, .64].map(y => craft(0, y, -.93, 2.61, .04, .04, brass, 'tile')),
    ...sides.flatMap(i => [
      craft(i * 1.36, .7, -1.34, .18, .18, .93, brass, 'tile'),
      craft(i * 1.34, .055, -.99, .17, .65, .18, wood, 'timber'),
      craft(i * 1.34, .035, -.99, .19, .16, .22, brass, 'tile'),
    ]),
    ...Array.from({ length: ((pitch ?? 1) - 1) % 6 + 1 }, (_, mark) => craft(-1 + mark * .176,
      .389, -.913, .083, .111, .03, gold, 'tile', 'dressed')),
    ...display(decor),
  ]);
  return { x, z: z - .79 * facing, boxes };
}
