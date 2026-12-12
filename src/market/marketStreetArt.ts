import { hash, shade, type CubeArt } from '../free-roam/renderers/cubeArt';
import { lantern, packedGoods, pool } from '../free-roam/renderers/spineKit';
import { colors, craft, masonryBands, pottery } from '../free-roam/renderers/storybookKit';
import { guildMainApproach, marketPalms, porchPalms, townRoads, waterCourt } from './marketLayout';

const { terra, pale, glaze, deepGlaze, warmGlaze, oldTimber, wood, grout, lamp, water, waterShadow } = colors;
const road = 0xd9b38d;
const guildPaving = 0xddc3a1;

export const streetFloor = craft(0, -.28, -3, 108, .28, 100, 0xba805b, 'stone');

function pavers() {
  const parts: CubeArt[] = [];
  for (let row = -30; row <= 21; row++) {
    for (let column = -21; column <= 34; column++) {
      const seed = hash(column, row, 74);
      const x = (column + (row % 2) * .5) * 1.07 + (hash(column, row, 62) - .5) * .12;
      const z = row * .82 + (hash(column, row, 31) - .5) * .07;
      const stone = townRoads.some((lane) => Math.abs(lane.x - x) < lane.w * .5 + seed * .5 && Math.abs(lane.z - z) < lane.d * .5);
      if (!stone && (seed < .89 || Math.abs(x) > 18)) continue;
      const approach = guildMainApproach.some((lane) => Math.abs(lane.x - x) < lane.w * .5 && Math.abs(lane.z - z) < lane.d * .5);
      const tone = approach ? guildPaving : stone ? road : 0xbe906c;
      const color = shade(tone, (stone ? .89 : .92) + hash(column, row, 65) * .108);
      parts.push(craft(x, .001, z, stone ? .94 + seed * .15 : .16 + seed * .15, stone ? .033 : .011,
        stone ? .7 + seed * .13 : .08 + seed * .10, color, 'stone', stone ? 'dressed' : 'outcrop', (seed - .5) * .095));
    }
  }
  return parts;
}

function cliff(x: number, z: number, w: number, h: number, i: number) {
  return [
    craft(x, -.48, z, w, h * .45, 8.5, 0xa17b77, 'stone', 'outcrop'),
    craft(x + w * .08, h * .41, z - .59, w * .79, h * .43, 7.1, i % 2 === 0 ? 0xa3817b : 0xa98780, 'stone', 'outcrop'),
    craft(x - w * .02, h * .83, z - 1.24, w * .55, h * .23, 4.45, 0xb08e83, 'stone', 'outcrop'),
    craft(x, h * 1.04, z - 1.14, w * .31, h * .12, 2.85, 0xb9988e, 'stone', 'outcrop'),
  ];
}

export const skyline = Array.from({ length: 13 }, (_, i) => {
  const x = (i - 6) * 7.2;
  const z = (x > 2 ? -44 : -36.8) + hash(i, 66) * 4;
  return { x, z, boxes: cliff(x, z, 7 + hash(i, 173) * 6, 3.2 + hash(i, 43) * 4.7, i) };
});

const bankTiles = [
  ...[-1, 1].flatMap((side) => Array.from({ length: 16 }, (_, index) => craft(side * (index < 7 ? 3.22 : 2.48), .039,
    -7.68 + index * .72, .145, .012, .64, index % 4 === 0 ? 0xb48b61 : 0x677b77, 'tile', 'dressed'))),
  ...Array.from({ length: 16 }, (_, index) => craft((index - 7.5) * .4, .045, -5.55, .27, .014, .26,
    index % 2 === 0 ? 0x5a847e : pale, 'tile', 'dressed', Math.PI / 4)),
];

export function palm(x: number, z: number, h: number, seed: number): CubeArt[] {
  const parts = [
    craft(x, 0, z, 1.16, .30, 1.16, deepGlaze, 'tile', 'dressed'),
    craft(x, .28, z, 1.21, .074, 1.21, 0xf0af5f, 'tile', 'dressed'),
    craft(x, .35, z, .94, .23, .94, 0x639049, 'cloth', 'dressed'),
    craft(x, .46, z, .34, h - .09, .35, 0x906149, 'timber', 'outcrop'),
  ];
  for (let i = 0; i < 9; i++) {
    const angle = i * 2 * Math.PI / 9 + hash(seed, 1);
    const length = 1.33 + hash(seed, i, 3) * .61;
    const tone = shade(i % 2 ? 0x418353 : 0x809e40, .93 + hash(seed, i) * .17);
    const crest = hash(seed, i, 6) * .25;
    for (let step = 0; step < 3; step++) {
      const reach = length * (.16 + .32 * step);
      const heights = [.31, .77 + crest, .68 + crest, -.14];
      const riseZ = heights[step + 1] - heights[step];
      parts.push({ ...craft(x + Math.sin(angle) * reach, h + heights[step] + riseZ * .5, z + Math.cos(angle) * reach,
        [.40, .51, .31][step], .13, length * .41, shade(tone, 1.1 - step * .11), 'cloth', 'outcrop', angle), riseZ });
    }
    if (i % 3 === 0) parts.push(craft(x + Math.sin(angle) * .32, h - .14, z + Math.cos(angle) * .32,
      .26, .44, .27, i ? 0xc75830 : 0xffad46, 'tile', 'outcrop'));
  }
  return parts;
}

function fountain() {
  const { x, z, w, d } = waterCourt;
  return [
    craft(x, 0, z, w + .5, .13, d + .4, 0xa37864, 'stone', 'dressed'),
    craft(x, .13, z, w, .33, d, terra, 'stone', 'dressed'),
    ...pool(x, .46, z, w, d),
    ...[-1, 1].map((side) => craft(x + side * (w * .5 - .16), .535, z, .26, .24, d - .25, deepGlaze, 'tile', 'dressed')),
    craft(x, .53, z, .69, .72, .66, deepGlaze, 'tile', 'dressed'),
    craft(x, 1.13, z, 1.01, .17, .94, 0xe49734, 'tile', 'dressed'),
    craft(x, 1.27, z, 1.21, .19, 1.15, glaze, 'tile', 'dressed'),
    craft(x, 1.46, z, 1.03, .038, .96, water, 'water', 'dressed'),
    craft(x, 1.48, z, .38, .41, .37, deepGlaze, 'stone', 'dressed'),
    craft(x, 1.88, z, .59, .17, .58, 0xe49734, 'tile', 'dressed'),
    craft(x, 2.05, z, .33, .42, .32, 0x6aeee8, 'lamp', 'outcrop', Math.PI / 4),
    ...[-1, 1].flatMap((side) => [
      craft(x, .74, z + side * d * .48, w, .084, .22, 0xf4b965, 'tile', 'dressed'),
      craft(x + side * .64, .58, z, .17, .91, .29, 0x60cccc, 'water', 'dressed'),
    ]),
    ...pottery(x + 1.52, .01, z - .66, .59, glaze),
    ...pottery(x - 1.44, .01, z + .22, .58, 0xb68158),
  ];
}

function bollards(x: number, z: number, direction = 1): CubeArt[] {
  return [0, 1, 2].flatMap((i) => masonryBands(x + i * 1.24 * direction, 0, z, .28, .28, .51));
}

function cart(x: number, z: number): CubeArt[] {
  return [
    craft(x, .5, z, 1.39, .23, 1.78, oldTimber, 'timber'),
    craft(x, .71, z, 1.51, .20, 1.86, wood, 'timber', 'dressed'),
    craft(x, .90, z - .82, 1.53, .42, .14, oldTimber, 'timber'),
    ...[-1, 1].flatMap((side) => [
      craft(x + side * .80, .09, z + .18, .22, .79, .83, oldTimber, 'timber', 'dressed'),
      craft(x + side * .93, .37, z + .18, .12, .24, .23, shade(pale, .86), 'timber', 'dressed'),
      craft(x + side * .59, .88, z, .16, .41, 1.76, oldTimber, 'timber'),
      craft(x + side * .32, .59, z + 1.42, .103, .09, 1.29, wood, 'timber'),
    ]),
    ...packedGoods(x, .93, z, 0x6f987f),
  ];
}

export const streetSurface = [...pavers(), ...bankTiles];
export const streetDetails = [
  { ...waterCourt, boxes: fountain() },
  ...marketPalms.map(([x, z], i) => ({ x, z, boxes: palm(x, z, 3.03 + hash(i, 19) * 2.02, i) })),
  { x: -10.9, z: 10.9, boxes: [...palm(-10.9, 10.9, 3.85, 14), ...packedGoods(-10.4, 0, 10.68, 0x887296)] },
  { x: 11.65, z: 10.8, boxes: cart(11.65, 10.8) },
  ...porchPalms.map(([x, z], i) => ({
    x, z, boxes: [...palm(x, z, [4.45, 4.21, 3.8][i], [9, 19, 33][i]),
      ...(i === 1 ? packedGoods(x - .8, 0, z + .02) : pottery(x + .42, 0, z + .18, .76, i ? terra : glaze))],
  })),
  { x: 3.62, z: -2.95, boxes: [ ...lantern(3.62, .015, -2.95, 1.15, true), ...pottery(4.01, 0, -2.86, .65, warmGlaze)] },
  { x: -4.42, z: -4.9, boxes: [ ...lantern(-4.42, .015, -4.9, 1.15, true), ...pottery(-4.89, 0, -4.9, .65, 0x977193)] },
  { x: 5.6, z: 12.45, boxes: bollards(5.6, 12.45) },

  ...[[-8.75, 12.6], [2.76, 11.55], [11.2, 5.3], [-12.3, 4], [-6.1, -9.85], [5.9, -9.9]].map(([x, z]) =>
    ({ x, z, boxes: lantern(x, .02, z, 1, true) })),
];

const bannerRuns = [
  { x: -15.46, z: 1.98, w: 9.84, lean: -.135, y: 5.45 },
  { x: -32, z: -3.3, w: 15.4, lean: -.065, y: 5.55 },
  { x: 32, z: .98, w: 15.6, lean: .05, y: 5.52 },
  { x: -.5, z: 19.2, w: 16.1, lean: -.034, y: 5.86 },
];
const fabrics = [0xe43e39, 0xffb533, 0x078c98, 0x994269, 0xf98242];
const flagY = (h: number, k: number) => h - Math.sin(k * Math.PI) * .43;

export const pennantCords = bannerRuns.map(({ x, z, w, lean, y }) => ({
  x, z,
  boxes: [
    ...[-1, 1].flatMap((side) => [
      craft(x + side * w / 2, 0, z - side * lean * w / 2, .16, y + .27, .16, oldTimber, 'timber'),
      craft(x + side * w / 2, y + .19, z - side * lean * w / 2, .25, .24, .24, lamp, 'tile', 'dressed'),
    ]),
    ...Array.from({ length: 12 }, (_, index) => {
      const k = (index + .5) / 12;
      const knot = (k - .5) * w;
      return {
        ...craft(x + knot, flagY(y, k), z - knot * lean, w / 12 + .07, .030, .032, grout, 'timber', undefined, lean),
        riseX: (flagY(y, (index + 1) / 12) - flagY(y, index / 12)),
      };
    }),
  ],
}));

export function streetMotion(time: number): CubeArt[] {
  const pennants = bannerRuns.flatMap(({ x, z, w, lean, y }, line) =>
    Array.from({ length: 13 }, (_, index) => {
      const k = (index + .5) / 13;
      const offset = (k - .5) * w;
      const wave = Math.sin(time * 2.2 - index * .75 + line);
      const drop = .51 + (index % 3) * .12;
      const px = x + offset, py = flagY(y, k) - drop + .025 * wave, pz = z - offset * lean + wave * .077;
      if (index % 3 === 0) return [
        craft(px, py + .26, pz, .038, drop - .235, .038, grout, 'timber'),
        craft(px, py, pz, .26, .34, .26, 0xffd76a, 'lamp', 'dressed', wave * .44),
        craft(px, py + .31, pz, .33, .105, .33, deepGlaze, 'tile', 'outcrop'),
        craft(px, py - .085, pz, .28, .108, .28, 0x995634, 'tile', 'dressed'),
      ];
      return [
        craft(px, py, pz, .51, drop, .052, fabrics[(index + line * 2) % fabrics.length], 'cloth', 'outcrop', lean + wave * .29),
        craft(px, py + .073, pz, .51, .064, .068, 0xffd487, 'cloth', 'dressed', lean + wave * .29),
      ];
    }).flat());
  const { x, z } = waterCourt;
  const ripples = Array.from({ length: 4 }, (_, index) => {
    const t = (time * .43 + index * .25) % 1;
    const color = shade(0x86c4b4, .76 + index * .06);
    return craft(x + (index < 2 ? -.73 : .76), .592, z - .35 + t * .67,
      .18 + t * .36, .017, .045, color, 'water', 'dressed');
  });
  const streams = [-1, 1].flatMap((side) => Array.from({ length: 3 }, (_, i) => {
    const phase = (time * 1.1 + i / 3) % 1;
    return craft(x + side * .64, .65 + phase * .64, z + .14, .16, .08, .041,
      i === 2 ? waterShadow : 0x99f0dc, 'water', 'dressed');
  }));
  return [...pennants, ...streams, ...ripples];
}
