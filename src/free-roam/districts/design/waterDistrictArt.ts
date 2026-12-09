import type { CubeArt } from '../../renderers/cubeArt';
import { lantern, packedGoods, shadeCanopy } from '../../renderers/spineKit';
import { colors as c, craft, pottery, type PropGroup } from '../../renderers/storybookKit';
import { groundHeight } from '../../sim/terrain';
import type { Zone } from '../../sim/types';
import type { DistrictId } from '../model';

const wet = 0x3fb9ad, foam = 0x9ddbcc, garden = 0x759b5a, sage = 0x50856c;
const empty: readonly PropGroup[] = [];

function at(id: string, x: number, z: number, build: (y: number) => CubeArt[], y = groundHeight(x, z)): PropGroup {
  return { id: `windscar-${id}`, x, z, y, boxes: build(y) };
}

function waypost(x: number, z: number, tone: number, tall = false) {
  const h = tall ? 2.6 : 1.7;
  return at(`water-waypost-${x}-${z}`, x, z, (y) => [
    craft(x, y - .10, z, .8, .37, .8, c.grout, 'stone', 'dressed'),
    craft(x, y + .21, z, .42, h, .44, c.sandstone, 'stone', 'dressed'),
    craft(x, y + h - .30, z, .6, .43, .62, tone, 'tile'),
    craft(x, y + h + .13, z, .68, .11, .69, c.pale, 'stone', 'dressed'),
  ]);
}

function gateFrame(x: number, y: number, z: number, tone: number) {
  const parts = [
    craft(x, y, z, 1.56, .43, .79, c.grout, 'stone', 'dressed'),
    craft(x, y + .35, z, 1.41, .16, .88, c.pale, 'stone', 'dressed'),
    craft(x, y + .44, z, .94, .60, .26, c.deepGlaze, 'tile'),
    craft(x, y + .90, z + .079, .91, .095, .13, tone, 'tile'),
  ];
  for (const side of [-1, 1]) {
    parts.push(craft(x + side * .57, y + .39, z, .13, .98, .26, c.oldTimber, 'timber'));
  }
  parts.push(craft(x, y + 1.35, z, 1.35, .12, .28, c.ochre, 'tile'));
  return parts;
}

function springBed(id: string, x: number, z: number, tone: number, y = groundHeight(x, z)): PropGroup {
  return at(id, x, z, () => {
    const parts = [
      craft(x, y - .18, z, 2.73, .36, 1.52, c.grout, 'stone', 'dressed'),
      craft(x, y + .16, z, 2.48, .12, 1.30, 0x7d7653, 'stone', 'dressed'),
      craft(x, y + .28, z + .6, 2.53, .066, .11, c.sandstone, 'brick'),
    ];
    for (const row of [-.34, .34]) {
      for (let plant = 0; plant < 5; plant++) {
        const px = x + (plant - 2) * .44, pz = z + row, h = .21 + plant % 2 * .09;
        parts.push(craft(px, y + .257, pz, .14, h, .15, c.reed, 'timber'),
          craft(px, y + .22 + h, pz, .37, .15, .34, tone, 'cloth', 'outcrop'));
      }
    }
    return parts;
  }, y);
}

function courtyardTrough(x: number, z: number) {
  return at('public-channel-bed', x, z, (y) => [
    craft(x, y - .19, z, 1.69, .24, 5.9, c.grout, 'stone'),
    craft(x, y + .005, z, 1.18, .06, 5.72, c.deepGlaze, 'tile'),
    craft(x - .72, y + .047, z, .25, .19, 5.8, c.pale, 'stone'),
    craft(x + .72, y + .047, z, .25, .19, 5.8, c.sandstone, 'stone'),
    craft(x, y + .1, z - 2.82, 1.62, .12, .33, c.grout, 'brick'),
  ]);
}

const canyon = [
  waypost(30.6, -31.35, c.glaze, true),
  waypost(27.5, -37.6, c.glaze),
  waypost(48.5, -31.6, c.ochre),
  waypost(57.12, -34.8, c.ochre, true),
  at('clearance-marks', 34.5, -35.7, (y) => [
    craft(34.5, y + .009, -35.7, 3.2, .023, .35, c.deepGlaze, 'tile'),
    craft(34.5, y + .012, -37.07, 3.2, .026, .15, c.ochre, 'tile'),
    craft(34.5, y + .012, -34.36, 3.2, .026, .15, c.ochre, 'tile'),
    ...gateFrame(34.82, y, -37.75, c.ochre),
  ], 10.8),
  at('lower-sluice-frame', 24.6, -33.9, (y) => gateFrame(24.6, y, -33.9, c.glaze)),
  courtyardTrough(23.75, -33.25),
  at('workshop-return-face', 35.85, -37.82, (y) => [
    craft(35.85, y - .21, -37.82, 1.9, 10.67, .59, c.sandstone, 'brick', 'dressed'),
    craft(35.85, y + .06, -37.49, .91, 10.41, .07, c.deepGlaze, 'tile'),
    craft(35.85, y + .04, -37.04, 1.94, .15, 1.3, c.grout, 'stone', 'dressed'),
  ]),
  at('sealed-water-jars', 37.15, -31.48, (y) => [
    ...shadeCanopy(37.15, y, -31.48, 3.0, 1.9, c.glaze, 2.5),
    ...pottery(37.4, y, -31.2, .85, c.warmGlaze),
    ...pottery(37.85, y, -32.3, .7, c.glaze),
  ]),
];

const vault = [at('inner-silt-pump', -4.6, -6.3, (y) => [
  ...gateFrame(-4.6, y, -6.3, c.lamp),
  craft(-4.6, y, -7.24, 2.64, .34, .84, c.darkStone, 'stone', 'dressed'),
  craft(-4.6, y + .30, -7.24, 2.38, .076, .69, c.deepGlaze, 'tile'),
  ...lantern(-5.45, y, -6.94, .73, true),
], 0)];

const spring = [
  waypost(-129.2, 108.5, sage, true),
  waypost(-124.1, 104.2, garden),
  springBed('kitchen-shallow-bed', -123.45, 95.35, sage),
  springBed('kitchen-deep-bed', -123.5, 98.2, garden),
  springBed('orchard-front-bed', -130.75, 90.23, 0x77a864, 27.2),
  springBed('orchard-back-bed', -130.77, 88.56, 0xa7ac65, 27.2),
  at('orchard-sun-screen', -130.5, 89.22, (y) => [
    craft(-130.5, y, 88.5, .27, 2.20, .24, c.oldTimber, 'timber'),
    craft(-130.5, y, 90.0, .27, 2.20, .24, c.oldTimber, 'timber'),
    craft(-130.5, y + 2.08, 89.22, .22, .12, 1.76, c.oldTimber, 'timber'),
    craft(-130.5, y + 2.10, 89.22, 2.24, .085, 1.92, sage, 'cloth'),
    craft(-129.5, y + 2.02, 89.22, .082, .18, 1.92, c.linen, 'cloth'),
  ], 27.2),
  at('spring-turnout', -127.65, 89.17, (y) => gateFrame(-127.65, y, 89.17, garden), 27.2),
  at('spring-vegetable-exchange', -125.1, 110.9, (y) => [
    ...shadeCanopy(-125.1, y, 110.9, 2.3, 2.00, garden, 2.43),
    ...packedGoods(-124.99, y, 111.22, garden),
  ]),
];

function blueTrace(id: string, x: number, y: number, z: number, width: number, depth: number) {
  return at(id, x, z, () => [
    craft(x, y, z, width, .015, depth, wet, 'water'),
    craft(x, y + .018, z + depth * .27, width * .57, .012, .077, foam, 'water'),
  ], y);
}

const canyonBypass = [blueTrace('active-bypass', 23.75, .082, -33.25, 1.14, 5.68)];
const canyonFull = [
  blueTrace('active-terrace-channel', 35.32, 10.86, -37.58, 1.25, .45),
  at('active-return-spill', 35.85, -37.38, (y) => [
    craft(35.85, y + .20, -37.42, .82, 10.28, .048, wet, 'water'),
    craft(35.45, y + .24, -37.39, .059, 10.2, .029, foam, 'water'),
    craft(35.85, y + .189, -37.08, 1.84, .025, 1.0, wet, 'water'),
  ]),
];
const kitchen = [
  blueTrace('wet-lower-first-row', -123.45, groundHeight(-123.45, 95.35) + .303, 95.35, 2.39, .22),
  blueTrace('wet-lower-second-row', -123.50, groundHeight(-123.50, 98.2) + .303, 98.2, 2.39, .22),
];
const orchard = [
  blueTrace('wet-upper-first-row', -130.75, 27.503, 90.23, 2.39, .21),
  blueTrace('wet-upper-second-row', -130.77, 27.503, 88.56, 2.39, .21),
];
const shared = [...kitchen, ...orchard];

export function waterDistrictLandmarks(id: DistrictId, zone: Zone): readonly PropGroup[] {
  if (id === 'canyon') return zone === 'cistern' ? vault : canyon;
  return id === 'spring' && zone === 'basin' ? spring : empty;
}

export function waterDistrictFlow(id: DistrictId, zone: Zone, flow: string | number | undefined): readonly PropGroup[] {
  if (zone !== 'basin') return empty;
  if (id === 'canyon') return flow === 'full' ? canyonFull : flow === 'bypass' ? canyonBypass : empty;
  if (id === 'spring') return flow === 'shared' ? shared : flow === 'orchard' ? orchard : flow === 'kitchen' ? kitchen : empty;
  return empty;
}
