import { hash, shade, type CubeArt } from '../free-roam/renderers/cubeArt';
import { lantern, packedGoods, pool } from '../free-roam/renderers/spineKit';
import { colors, craft, masonryBands, pottery } from '../free-roam/renderers/storybookKit';
import { guildMainApproach, marketBuildings, townRoads, waterCourt } from './marketLayout';

const { terra, pale, glaze, deepGlaze, warmGlaze, oldTimber, wood, grout, lamp, water, waterShadow } = colors;
const road = 0xc79b75;
const guildPaving = 0xd9b895;

export const streetFloor = craft(0, -.28, -3, 108, .28, 100, 0xc69872, 'stone');

function pavers() {
  const parts: CubeArt[] = [];
  for (let row = -27; row <= 21; row++) {
    for (let column = -21; column <= 31; column++) {
      const seed = hash(column, row, 74);
      const x = (column + (row % 2) * .5) * 1.07 + (hash(column, row, 62) - .5) * .12;
      const z = row * .82 + (hash(column, row, 31) - .5) * .07;
      const stone = townRoads.some((lane) => Math.abs(lane.x - x) < lane.w * .5 + seed * .5 && Math.abs(lane.z - z) < lane.d * .5);
      if (!stone && (seed < .89 || Math.abs(x) > 18)) continue;
      const approach = guildMainApproach.some((lane) => Math.abs(lane.x - x) < lane.w * .5 && Math.abs(lane.z - z) < lane.d * .5);
      const tone = approach ? guildPaving : stone ? road : 0xbe906c;
      const color = shade(tone, (stone ? .90 : .92) + hash(column, row, 65) * .15);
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
  const z = -34.8 + hash(i, 66) * 7;
  return { x, z, boxes: cliff(x, z, 7 + hash(i, 173) * 6, 6.2 + hash(i, 43) * 9.4, i) };
});

const streetShadows = marketBuildings.map(({ x, z, w, d }) =>
  craft(x + 1.8, -.004, z + 1.1, w + 1.45, .009, d + .9, 0x6c4965, 'stone', 'outcrop', .17));
for (const shadow of streetShadows) shadow.alpha = .16;

const bankTiles = [
  ...[-1, 1].flatMap((side) => Array.from({ length: 16 }, (_, index) => craft(side * (index < 7 ? 3.22 : 2.48), .039,
    -7.68 + index * .72, .145, .012, .64, index % 4 === 0 ? 0xb48b61 : 0x677b77, 'tile', 'dressed'))),
  ...Array.from({ length: 16 }, (_, index) => craft((index - 7.5) * .4, .045, -5.55, .27, .014, .26,
    index % 2 === 0 ? 0x5a847e : pale, 'tile', 'dressed', Math.PI / 4)),
];

export function palm(x: number, z: number, h: number, seed: number): CubeArt[] {
  const parts = [
    craft(x, 0, z, .52, .29, .51, grout, 'stone', 'dressed'),
    craft(x, .2, z, .29, h, .27, 0x9c7554, 'timber', 'outcrop'),
  ];
  for (let i = 0; i < 7; i++) {
    const angle = i * 2 * Math.PI / 7 + hash(seed, 1);
    const length = .9 + hash(seed, i, 3) * .59;
    const tone = shade(0x597957, .9 + hash(seed, i) * .29);
    for (let step = 0; step < 3; step++) {
      const reach = .23 + length * (.34 * step);
      parts.push(craft(x + Math.sin(angle) * reach, h + .46 - step * step * .12, z + Math.cos(angle) * reach,
        .42 - step * .1, .13, .68 - step * .03, shade(tone, 1.1 - step * .04), 'cloth', 'outcrop', angle));
    }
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
    craft(x, .53, z, .75, .55, .60, shade(terra, .85), 'stone', 'dressed'),
    craft(x, 1.08, z, .82, .127, .70, warmGlaze, 'tile', 'dressed'),
    craft(x, 1.212, z, .57, .022, .47, water, 'water', 'dressed'),
    craft(x, 1.22, z, .135, .43, .135, pale, 'stone', 'dressed'),
    craft(x, 1.613, z, .29, .08, .29, warmGlaze, 'tile', 'dressed'),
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

export const streetSurface = [...streetShadows, ...pavers(), ...bankTiles];
export const streetDetails = [
  { ...waterCourt, boxes: fountain() },
  { x: -10.9, z: 10.9, boxes: [...palm(-10.9, 10.9, 3.85, 14), ...packedGoods(-10.4, 0, 10.68, 0x887296)] },
  { x: 11.65, z: 10.8, boxes: cart(11.65, 10.8) },
  { x: 8.40, z: 12.03, boxes: [...palm(8.40, 12.03, 4.45, 9), ...pottery(8.82, 0, 12.21, .76, glaze)] },
  { x: -11.5, z: -4.3, boxes: [...palm(-11.5, -4.3, 4.21, 19), ...packedGoods(-12.3, 0, -4.28)] },
  { x: 12.35, z: 3.15, boxes: [...palm(12.35, 3.15, 3.8, 33), ...pottery(12.7, 0, 2.56, .61, terra)] },
  { x: 3.62, z: -2.95, boxes: [ ...lantern(3.62, .015, -2.95, 1.15, true), ...pottery(4.01, 0, -2.86, .65, warmGlaze)] },
  { x: -4.42, z: -4.9, boxes: [ ...lantern(-4.42, .015, -4.9, 1.15, true), ...pottery(-4.89, 0, -4.9, .65, 0x977193)] },
  { x: 5.6, z: 12.45, boxes: bollards(5.6, 12.45) },
  { x: -5.6, z: 12.45, boxes: bollards(-5.6, 12.45, -1) },
  ...[[-7.7, 11.6], [2.76, 11.55], [11.2, 5.3], [-12.3, 4], [-6.4, -11.3], [5.9, -11.9]].map(([x, z]) =>
    ({ x, z, boxes: lantern(x, .02, z, 1, true) })),
];

const bannerRuns = [
  { x: -.03, z: -3.4, w: 11.7, lean: .165, y: 6.55 },
  { x: -4.9, z: 5.37, w: 10.8, lean: -.16, y: 4.18 },
];
const fabrics = [0xc57761, 0xe5be76, 0x479d96, 0x95719c, 0xdbc5a0];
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
    Array.from({ length: 9 }, (_, index) => {
      const k = (index + .5) / 9;
      const offset = (k - .5) * w;
      const wave = Math.sin(time * 2.2 - index * .75 + line);
      const drop = .42 + (index % 3) * .09;
      return craft(x + offset, flagY(y, k) - drop + .066 * wave, z - offset * lean + wave * .13,
        .57 + (index % 2) * .12, drop, .052, fabrics[(index + line * 2) % fabrics.length], 'cloth', 'outcrop', lean + wave * .29);
    }));
  const { x, z } = waterCourt;
  const ripples = Array.from({ length: 4 }, (_, index) => {
    const t = (time * .43 + index * .25) % 1;
    const color = shade(0x86c4b4, .76 + index * .06);
    return craft(x + (index < 2 ? -.73 : .76), .592, z - .35 + t * .67,
      .18 + t * .36, .017, .045, color, 'water', 'dressed');
  });
  const stream = craft(x + .25, .62, z + .11, .048, .54, .049, waterShadow, 'water');
  return [...pennants, stream, ...ripples];
}
