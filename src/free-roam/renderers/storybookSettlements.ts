import { SHUTTLE_STOPS } from '../sim/layout';
import { hash, shade, type CubeArt } from './cubeArt';
import { colors, craft, floorPavers, groupArt, lampPost, pottery } from './storybookKit';

const { sandstone, terra, pale, darkStone, salt, glaze, deepGlaze, oldTimber, wood, ochre, blueCloth, linen, water, waterShadow } = colors;

export const basinLamps = [
  [-21, 8], [-15, 2], [-8, 13], [2, 15], [10, 18], [3, 19], [26, -28], [38, -46], [49, -46], [67, 31],
] as const;

export const shadeStalls = [
  { id: 'loom', x: -13.8, z: 2.6, color: blueCloth },
  { id: 'oils', x: -6.3, z: 4.8, color: linen },
  { id: 'dyes', x: 15.6, z: 4.5, color: blueCloth },
] as const;

const stopPads = SHUTTLE_STOPS.map((point, index) => groupArt(`stop:${index}`, point.x, point.z, [
  craft(0, .017, 0, 5.1, .045, 3.6, darkStone, 'brick'),
  craft(0, .061, 1.62, 4.8, .084, .12, pale, 'stone'),
  craft(0, .061, -1.62, 4.8, .084, .12, pale, 'stone'),
  craft(-2.46, .069, 0, .13, .075, 3.42, pale, 'stone'),
  craft(2.46, .069, 0, .13, .075, 3.42, pale, 'stone'),
  craft(-2.82, .03, .91, .15, 2.85, .14, oldTimber, 'timber'),
  craft(-2.82, 2.19, .91, .64, .62, .14, deepGlaze, 'tile', 'dressed'),
  craft(-2.82, 2.38, 1.0, .29, .23, .045, ochre, 'tile'),
]));

function marketStall(x: number, z: number, tone: number, id: string) {
  const items = [
    craft(0, .017, 0, 3.45, .03, 2.1, darkStone, 'cloth'),
    craft(0, .08, 0, 2.68, .70, .96, oldTimber, 'timber'),
    craft(0, .78, 0, 2.73, .11, 1.06, wood, 'timber'),
    craft(0, 1.32, -.55, 2.48, .10, .30, oldTimber, 'timber'),
  ];
  for (const side of [-1, 1]) {
    items.push(craft(side * 1.33, 0, -.57, .14, 2.80, .14, oldTimber, 'timber'));
    items.push(craft(side * 1.33, 0, .7, .14, 2.57, .14, oldTimber, 'timber'));
    items.push(...pottery(side * .87, .89, .16, .39, side === -1 ? terra : glaze));
    items.push(craft(side * 1.23, 2.34, .71, .25, .28, .24, deepGlaze, 'tile'));
  }
  for (let i = -3; i <= 3; i++) {
    const color = i % 2 === 0 ? tone : shade(tone, 1.2);
    items.push(craft(i * .42, 2.63, -.46, .43, .06, .59, color, 'cloth'));
    items.push(craft(i * .42, 2.53, .09, .43, .07, .57, color, 'cloth'));
    items.push(craft(i * .42, 2.48, .60, .43, .06, .54, color, 'cloth'));
    items.push(craft(i * .42, 2.29, .84, .37, .19, .07, color, 'cloth'));
  }
  return groupArt(`market-${id}`, x, z, items);
}

function well(x: number, z: number) {
  const art = [
    craft(0, .03, 0, 2.98, .14, 2.76, terra, 'stone', 'dressed'),
    craft(0, .17, 0, 2.26, .67, 2.12, sandstone, 'brick', 'dressed'),
    craft(0, .85, 0, 2.41, .19, 2.31, glaze, 'tile', 'dressed'),
    craft(0, 1.044, 0, 1.51, .024, 1.43, waterShadow, 'water', 'dressed'),
    craft(0, 2.53, 0, 2.22, .15, .18, oldTimber, 'timber'),
    craft(.15, 1.18, 0, .06, 1.48, .065, linen, 'cloth'),
  ];
  for (const side of [-1, 1]) art.push(craft(side * .88, .90, 0, .16, 1.74, .16, oldTimber, 'timber'));
  art.push(...pottery(1.52, .04, .52, .71, glaze), ...pottery(-1.54, .03, -.31, .58, terra));
  return groupArt('court-well', x, z, art);
}

function rack(id: string, x: number, z: number, empty = false) {
  const art: CubeArt[] = [
    craft(0, .02, 0, 3.8, .06, 1.87, darkStone, 'stone', 'dressed'),
    craft(0, .29, 0, 3.4, .09, 1.47, oldTimber, 'timber'),
    craft(0, .4, -.69, 3.43, .51, .14, wood, 'timber'),
    craft(0, .77, -.69, 3.42, .12, .17, oldTimber, 'timber'),
  ];
  for (const u of [-1.48, 1.48]) for (const v of [-.59, .59]) art.push(craft(u, .06, v, .23, .38, .23, oldTimber, 'timber'));
  if (!empty) art.push(...pottery(-.9, .38, .14, .71, glaze), ...pottery(.61, .38, -.19, .61, ochre));
  return groupArt(id, x, z, art);
}

function fence(x: number, z: number) {
  const items = [craft(0, 1.01, 0, 6.2, .13, .16, wood, 'timber'), craft(0, .49, 0, 6.2, .16, .13, oldTimber, 'timber')];
  for (const u of [-3, -1.51, 0, 1.51, 3]) items.push(craft(u, 0, 0, .19, 1.42, .22, oldTimber, 'timber'));
  return groupArt('stable-fence', x, z, items);
}

function waypointHeight(x: number, z: number, id: string, height: number, span: number) {
  const art = [
    craft(0, 0, 0, span * 1.27, .45, span * 1.26, terra, 'brick', 'dressed'),
    craft(0, .45, 0, span, height - .45, span, sandstone, 'brick', 'dressed'),
    craft(0, height - .91, 0, span * 1.045, .30, span * 1.055, glaze, 'tile', 'dressed'),
    craft(0, height, 0, span * 1.25, .23, span * 1.25, pale, 'stone', 'dressed'),
    craft(0, height + .23, 0, span * .72, .69, span * .75, darkStone, 'brick', 'dressed'),
  ];
  for (const side of [-1, 1]) art.push(craft(side * .47, .79, span * .51, .23, height * .54, .16, terra, 'stone'));
  return groupArt(id, x, z, art);
}

export const settlementArt = [
  ...stopPads,
  ...shadeStalls.map(({ x, z, color, id }) => marketStall(x, z, color, id)),
  ...basinLamps.map(([x, z], index) => lampPost(x, z, `basin-lamp:${index}`)),
  { id: 'caravan-court-pavers', x: -10, y: 0, z: 9.2, boxes: floorPavers(-10, 5.6, 9, 6, 1.49, 1.55) },
  { id: 'cistern-approach-pavers', x: 43, y: 0, z: -44.7, boxes: floorPavers(43, -45.25, 3, 5, 1.20, 1.25) },
  well(-23, 13), fence(9, 8.8), rack('court-loading-rack', -8, 12, true), rack('keeper-stockpile', 38.2, -46.6),
  rack('crossing-depot', 36.4, -31.6, true), rack('east-carriage-yard', 64, 33),
  waypointHeight(42, -32, 'canyon-marker', 3.65, 1.0),
  waypointHeight(68.5, 23, 'east-watch', 6.5, 1.60),
  groupArt('market-spice-yard', -24.6, 6.1, Array.from({ length: 9 }, (_, index) => {
    const px = index % 3 * 1.14, pz = Math.floor(index / 3) * 1.21;
    const tone = index % 3 === 0 ? deepGlaze : index % 3 === 1 ? ochre : terra;
    return pottery(px, 0, pz, .76 + hash(index, 3, 247) * .32, tone);
  }).flat()),
  groupArt('east-old-cargo', 70, 31.4, [
    craft(0, 0, 0, 1.07, .77, 1.15, oldTimber, 'timber'),
    craft(1, 0, .33, .81, .66, .79, wood, 'timber'),
    craft(.51, .77, .22, .75, .56, .73, wood, 'timber'),
    ...pottery(-1.1, .03, .21, .78, glaze),
  ]),
  groupArt('canyon-settling-pool', 47.2, -35.6, [
    craft(0, .05, 0, 3.68, .42, 4.0, deepGlaze, 'tile', 'dressed'),
    craft(0, .49, 0, 3.24, .028, 3.50, water, 'water', 'dressed'),
    craft(0, .34, 2.0, 3.73, .23, .28, pale, 'stone'),
    craft(0, .34, -2.0, 3.73, .23, .27, pale, 'stone'),
  ]),
  groupArt('east-road-shade', 61, 33, [
    ...[[-1.7, -.9], [1.7, -.9], [-1.7, .9], [1.7, .9]].map(([x, z]) => craft(x, 0, z, .16, 2.79, .14, oldTimber, 'timber')),
    craft(0, 2.73, 0, 3.76, .11, 2.06, linen, 'cloth'),
    craft(0, 2.63, .95, 3.67, .17, .055, blueCloth, 'cloth'),
    craft(0, .03, 0, 3.91, .08, 2.26, salt, 'cloth'),
  ]),
];
