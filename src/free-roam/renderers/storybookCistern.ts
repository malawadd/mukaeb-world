import { cisternFormations, cisternTowers } from '../sim/storybookSolids';
import { hash, shade, type CubeArt } from './cubeArt';
import { colors, craft, groupArt, lampPost, masonryBands, pottery } from './storybookKit';

const { sandstone, terra, pale, darkStone, salt, glaze, deepGlaze, oldTimber, ochre, water, waterShadow, linen, blueCloth } = colors;

function buttress(id: string, x: number, z: number, h: number, width: number, depth: number) {
  const art: CubeArt[] = [
    craft(0, 0, 0, width + .60, .61, depth + .52, terra, 'brick', 'dressed'),
    craft(0, .62, 0, width, h * .46, depth, sandstone, 'brick', 'dressed'),
    craft(0, h * .455, -.35, width * .82, h * .39, depth * .85, sandstone, 'brick', 'dressed'),
    craft(0, h * .83, -.48, width * .67, h * .12, depth * .72, sandstone, 'brick', 'dressed'),
    craft(0, h * .95, -.49, width * .78, .36, depth * .75, pale, 'stone', 'dressed'),
    craft(0, h * .51, depth * .42, width * .88, .88, .24, glaze, 'tile'),
    craft(0, h * .53, depth * .44, width * .88, .115, .13, pale, 'stone'),
  ];
  for (const side of [-1, 1]) {
    art.push(craft(side * width * .24, .55, depth * .49, .43, h * .45, .26, terra, 'brick'));
    art.push(craft(side * width * .19, h * .63, depth * .25, .59, 1.36, .21, darkStone, 'brick'));
    art.push(craft(side * width * .18, h * .82, depth * .24, .21, 1.12, .21, deepGlaze, 'tile'));
  }
  for (let n = 0; n < 8; n++) {
    const x0 = (hash(n, 1, 71) - .5) * width * .76;
    const z0 = depth * .5 + .02, y0 = h * (.05 + hash(n, 3, 19) * .36);
    art.push(craft(x0, y0, z0, .11 + hash(n, 2, 8) * .29, .23 + hash(n, 3, 10) * 1.36, .07, shade(salt, .91), 'stone'));
  }
  return groupArt(id, x, z, art);
}

function arcade(id: string, x: number, z: number, y: number, size: number) {
  const art: CubeArt[] = [];
  for (let pier = -2; pier <= 2; pier++) {
    const u = pier * size;
    art.push(craft(u, y, 0, size * .33, size * 1.12, size * .44, sandstone, 'brick', 'dressed'));
    art.push(craft(u, y + size * .79, .012, size * .40, size * .13, size * .49, glaze, 'tile'));
  }
  art.push(craft(0, y + size * 1.15, 0, size * 4.5, size * .27, size * .54, terra, 'brick', 'dressed'));
  art.push(craft(0, y + size * 1.41, 0, size * 4.63, size * .15, size * .62, pale, 'stone'));
  for (let row = -2; row <= 1; row++) {
    const u = (row + .5) * size;
    for (const side of [-1, 1]) art.push(craft(u + side * size * .29, y + size, 0, size * .23, size * .19, size * .39, pale, 'brick'));
  }
  return groupArt(id, x, z, art);
}

export const spillway = { x: 43, z: -58.8, bottom: .55, top: 14.3, width: 2.70 };

export const cisternApproach = [
  ...cisternFormations.map(({ id, x, z, w, d, h, sink }) => groupArt(id, x, z, masonryBands(0, -sink, 0, w, d, h))),
  ...cisternTowers.map(({ id, x, z, h, w, d }) => buttress(id, x, z, h, w, d)),
  arcade('cistern-upper-aqueduct', 35.1, -62.1, 13.3, 4.3),
  arcade('cistern-terrace', 35.4, -55.3, 2.2, 2.56),
  groupArt('cistern-spillway', spillway.x, spillway.z, [
    craft(0, spillway.bottom, 0, spillway.width + .81, 14.05, 1.11, waterShadow, 'tile'),
    craft(0, spillway.bottom, .62, spillway.width, spillway.top - spillway.bottom, .22, water, 'water'),
    craft(0, .18, 1.82, spillway.width + 2, .12, 3.11, waterShadow, 'water', 'dressed'),
    craft(0, .37, 1.64, spillway.width - .19, .056, 2.80, water, 'water', 'dressed'),
    craft(-1.63, .45, 1.8, .34, .43, 3.07, deepGlaze, 'tile'),
    craft(1.63, .45, 1.8, .34, .43, 3.07, deepGlaze, 'tile'),
    craft(0, 14.38, .1, 3.82, .44, 1.45, glaze, 'tile', 'dressed'),
  ], 0),
  groupArt('cistern-shaded-entrance', 43, -50.75, [
    craft(0, .009, .67, 4.08, .05, 2.32, darkStone, 'stone'),
    craft(-2.44, 0, .31, .71, 4.95, .79, sandstone, 'brick', 'dressed'),
    craft(2.44, 0, .31, .71, 4.95, .79, sandstone, 'brick', 'dressed'),
    craft(-2.62, .34, .72, .44, 4.62, .22, glaze, 'tile'),
    craft(2.62, .34, .72, .44, 4.62, .22, glaze, 'tile'),
    craft(0, 4.60, .55, 5.31, .45, .83, deepGlaze, 'tile', 'dressed'),
    craft(0, 3.82, .83, 4.17, .075, 1.35, blueCloth, 'cloth'),
    craft(0, 3.62, 1.48, 4.1, .20, .065, linen, 'cloth'),
    craft(-2.19, 3.58, 1.36, .13, .22, 1.2, oldTimber, 'timber'),
    craft(2.19, 3.58, 1.36, .13, .22, 1.2, oldTimber, 'timber'),
  ]),
  groupArt('cistern-pool-stairs-west', 33.1, -50.2, Array.from({ length: 7 }, (_, step) =>
    craft(0, step * .18, -step * .48, 3.40, .35, .55, step % 2 ? pale : terra, 'brick', 'dressed'))),
  groupArt('cistern-overflow-gutter', 50.8, -46.5, Array.from({ length: 7 }, (_, tile) => {
    const x = tile * .37, z = tile * 1.40;
    return [craft(x, -.025, z, .84, .06, 1.47, waterShadow, 'water'), craft(x + .49, -.025, z, .23, .19, 1.45, glaze, 'tile')];
  }).flat()),
];

export const cisternLamps = [[-8.3, 15], [8.3, 15], [-5.4, 2.9], [5.4, 2.9], [-8.3, -13], [8.3, -13], [0, -17.8]] as const;

const cisternVents = [[-12.01, -15.5], [-12.01, 0.6], [12.01, -15.5], [12.01, 7.6]] as const;

export const cisternInterior = [
  ...cisternLamps.map(([x, z], index) => lampPost(x, z, `cistern-brazier:${index}`, 1.57, 0)),
  ...cisternVents.map(([x, z], index) => groupArt(`drain-lattice:${index}`, x, z, [
    craft(0, .41, 0, .11, 2.94, 2.58, darkStone, 'brick'),
    craft(0, .46, 0, .15, .29, 2.75, glaze, 'tile'),
    craft(0, 3.10, 0, .15, .28, 2.70, glaze, 'tile'),
    ...[-.9, -.46, 0, .46, .9].map((u) => craft(0, .71, u, .17, 2.40, .13, oldTimber, 'timber')),
  ], 0)),
  ...[-10.3, 10.3].map((x, side) => groupArt(`cistern-channel:${side}`, x, -1.6, [
    craft(0, .025, 0, 1.21, .062, 34.2, waterShadow, 'water'),
    craft(.72, .015, 0, .24, .11, 34.3, deepGlaze, 'tile'),
    craft(-.72, .015, 0, .24, .11, 34.3, deepGlaze, 'tile'),
    ...Array.from({ length: 12 }, (_, index) => craft(.8, .028, index * 2.86 - 16, .51, .11, 1.07, pale, 'brick')),
  ], 0)),
  groupArt('vault-storage', 8, -14.2, [
    craft(0, .14, 0, 2.58, .18, 1.44, oldTimber, 'timber'),
    ...pottery(-.79, .35, .1, .78, glaze), ...pottery(.05, .35, -.19, .69, terra), ...pottery(.88, .35, .28, .62, ochre),
  ], 0),
  groupArt('warm-vault-gate', 0, -19.6, [
    craft(-3.14, 0, 0, .79, 4.5, 1.0, sandstone, 'brick', 'dressed'),
    craft(3.14, 0, 0, .79, 4.5, 1.0, sandstone, 'brick', 'dressed'),
    craft(0, 3.78, 0, 6.58, .64, .84, glaze, 'tile', 'dressed'),
    craft(-2.19, 3.08, 0, 1.85, .76, .81, pale, 'stone', 'dressed'),
    craft(2.19, 3.08, 0, 1.85, .76, .81, pale, 'stone', 'dressed'),
    craft(0, .28, -.41, 5.33, 3.09, .32, darkStone, 'brick'),
  ], 0),
];
