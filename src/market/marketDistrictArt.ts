import { hash, placeBoxes, shade, type CubeArt } from '../free-roam/renderers/cubeArt';
import { lantern, packedGoods } from '../free-roam/renderers/spineKit';
import { craft, pottery } from '../free-roam/renderers/storybookKit';
import { districtAvenues, districtBranches, districtLandmarks, marketCourts } from './marketDistricts';
import { marketCanopy } from './marketCanopy';
import { marketSpecialists } from './marketSpecialists';

const brass = 0xd5aa66, timber = 0x74503d, silk = 0x9b4270;
const ink = 0x384c4d, turquoise = 0x158e99, ivory = 0xead4a5;
const districtTones = [turquoise, 0xc85038, silk];
type Piece = { x: number; z: number; boxes: CubeArt[] };

function stage(x: number, z: number, parts: CubeArt[]): Piece {
  const boxes: CubeArt[] = [];
  placeBoxes(boxes, { x, z, y: 0, yaw: 0 }, parts);
  return { x, z, boxes };
}

function kiln() {
  return [
    craft(0, 0, 0, 2.7, .28, 2.4, ink, 'stone', 'dressed'),
    craft(0, .28, 0, 2.45, 1.7, 2.08, 0xae795d, 'brick', 'dressed'),
    craft(0, 1.98, -.07, 2.12, .38, 1.75, 0xc59970, 'brick', 'dressed'),
    craft(-.47, 2.36, -.48, .82, 1.8, .79, turquoise, 'tile', 'dressed'),
    craft(-.47, 4.16, -.48, .99, .19, .96, ivory, 'stone', 'dressed'),
    craft(0, .54, 1.05, 1.55, 1.03, .09, ink, 'brick', 'dressed'),
    craft(0, .58, 1.11, 1.24, .45, .055, 0xe89755, 'lamp', 'dressed'),
    ...[-1, 1].flatMap((side) => pottery(side * .88, 2.35, .22, .56, turquoise)),
  ];
}

function scales() {
  return [
    craft(0, 0, 0, 2.7, .29, 2.26, 0xaf8065, 'stone', 'dressed'),
    craft(0, .29, 0, .54, 3.52, .53, timber, 'timber', 'dressed'),
    craft(0, 3.47, 0, 3.76, .19, .34, brass, 'tile', 'dressed'),
    craft(0, 3.80, 0, .6, .36, .64, brass, 'tile', 'outcrop'),
    ...[-1, 1].flatMap((side) => [
      ...[-1, 1].map((end) => craft(side * 1.47, 2.46, end * .35, .045, 1.06, .06, ink, 'timber')),
      craft(side * 1.47, 2.34, 0, .96, .13, .91, brass, 'tile', 'dressed'),
      ...[-1, 1].map((end) => craft(side * 1.47 + end * .2, 2.47, 0, .34, .21, .49, 0xc85038, 'stone', 'outcrop')),
    ]),
  ];
}

function loom() {
  return [
    ...[-1, 1].flatMap((side) => [
      craft(side * 1.15, 0, 0, .56, .3, 1.73, ink, 'stone', 'dressed'),
      craft(side * 1.15, .28, 0, .23, 3.6, .32, timber, 'timber'),
    ]),
    ...[.61, 2.01, 3.48].map((h) => craft(0, h, 0, 2.65, .18, .29, brass, 'timber', 'dressed')),
    ...Array.from({ length: 13 }, (_, i) => craft((i - 6) * .15, .79, 0, .04, 2.68, .052, ivory, 'cloth')),
    ...Array.from({ length: 8 }, (_, i) => craft(0, .84 + i * .19, .056, 1.98, .18, .08,
      [silk, silk, brass, 0x664c6b][i % 4], 'cloth', 'dressed')),
    craft(.46, 2.39, .14, .79, .13, .18, 0xc2855d, 'timber', 'outcrop', -.22),
  ];
}

function wares(kind: number) {
  if (kind === 0) return [-1, 0, 1].flatMap((i) => pottery(i * .77, .91, -1.64,
    .47 + .12 * (1 - Math.abs(i)), [turquoise, 0x89c1b1, 0x4c7886][i + 1]));
  if (kind === 1) return [-1, 0, 1].flatMap((i) => [
    craft(i * .70, .91, -1.67, .56, .26, .61, 0xae775a, 'stone', 'outcrop'),
    craft(i * .69 + .07, 1.17, -1.64, .32, .14, .32, brass, 'salt', 'outcrop'),
  ]);
  return [-1, 0, 1].flatMap((i) => [
    craft(i * .71, .91, -1.60, .65, .15, .68, silk, 'cloth', 'dressed', i * .07),
    craft(i * .71, 1.06, -1.63, .58, .15, .59, [0x927da3, ivory, 0xae755e][i + 1], 'cloth', 'dressed'),
  ]);
}

const specialists = [marketSpecialists['glass-cutter'], marketSpecialists['copper-factor'], marketSpecialists['loom-broker']];
const shops = [...specialists, ...districtBranches].map(({ x, z }, i) => {
  const kind = i % 3, tone = districtTones[kind];
  return stage(x, z, [
    ...marketCanopy(0, -1.74, 4.28, 2.47, 3.47, tone, 0xffcf74),
    craft(0, .02, -1.76, 3.53, .71, 1.09, timber, 'timber', 'dressed'),
    craft(0, .73, -1.76, 3.69, .18, 1.21, ivory, 'stone', 'dressed'),
    craft(0, .24, -1.19, 3.18, .35, .055, shade(tone, .72), 'cloth', 'dressed'),
    ...wares(kind), ...lantern(1.62, .91, -1.72, .52, true),
    ...(i < 3 ? [] : packedGoods(-1.55, .02, -1.46, tone)),
  ]);
});

export const districtStructures = [
  ...districtLandmarks.map(({ x, z }, index) => stage(x, z, [kiln, scales, loom][index]())), ...shops,
];

function laneStone(x: number, z: number, w: number, d: number) {
  const horizontal = w > d, length = horizontal ? w : d;
  return Array.from({ length: Math.floor(length / 1.6) }, (_, i) => {
    const offset = (i + .5) * 1.6 - length / 2;
    const a = x + (horizontal ? offset : 0), b = z + (horizontal ? 0 : offset);
    const seed = hash(i, Math.round(x), Math.round(z));
    return craft(a, .018, b, horizontal ? 1.53 : w - .18, .010, horizontal ? d - .18 : 1.53,
      shade(0xc4a182, .93 + seed * .14), 'stone', 'dressed', (seed - .5) * .022);
  });
}

export const districtGround = [
  ...districtAvenues.map(({ x, z, w, d }) => craft(x, .001, z, w, .013, d, 0xc19a78, 'stone', 'dressed')),
  ...districtAvenues.flatMap(({ x, z, w, d }) => laneStone(x, z, w, d)),
  ...marketCourts.slice(1).flatMap(({ x, z }, i) => [
    craft(x, .016, z, 18.5, .008, 11.4, shade(districtTones[i], .83), 'tile', 'dressed'),
    craft(x, .026, z, 18.1, .008, 11.0, 0xcbab89, 'stone', 'dressed'),
    ...Array.from({ length: 13 }, (_, j) => Array.from({ length: 6 }, (_, k) => {
      const seed = hash(j, k, i);
      return craft(x + (j - 6) * 1.32 + (k % 2) * .12, .036, z + (k - 2.5) * 1.65, 1.28, .01, 1.60,
        shade([0xc7af91, 0xc59e7b, 0xc8a795][i], .94 + seed * .11), 'stone', 'dressed');
    })).flat(),
    ...[-1, 1].flatMap((side) => Array.from({ length: 13 }, (_, j) =>
      craft(x + (j - 6) * 1.32, .052, z + side * 1.45, .40, .01, .40,
        j % 2 ? districtTones[i] : ivory, 'tile', 'dressed', Math.PI / 4))),
  ]),
];
