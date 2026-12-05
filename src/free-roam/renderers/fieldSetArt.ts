import { FIELD_SITES, type FieldSiteStyle } from '../sim/field/content';
import { FRONTIER_POCKETS } from '../sim/field/frontier';
import { groundHeight } from '../sim/terrain';
import type { Position, Zone } from '../sim/types';
import { placeBoxes, type CubeArt } from './cubeArt';
import { colors, craft, type PropGroup } from './storybookKit';

const { pale, glaze, deepGlaze, sandstone, terra, ochre, oldTimber, linen, darkStone, grout } = colors;

function flag(x: number, color: number, size = 1) {
  return [
    craft(x, 0, 0, .16, 2.5 * size, .16, oldTimber, 'timber'),
    craft(x + .38 * size, 1.8 * size, .014, .75 * size, .63 * size, .092, color, 'cloth'),
    craft(x + .36 * size, 1.92 * size, .071, .36 * size, .09, .031, pale, 'cloth'),
  ];
}

function stackingStone(x: number, z: number, count = 4) {
  return Array.from({ length: count }, (_, index) =>
    craft(x + index * .041, index * .32, z + index * .04, 1.31 - index * .17, .32,
      1.12 - index * .16, [terra, pale, sandstone][index % 3], 'stone', 'outcrop', index * .22));
}

function camp() {
  const pieces = [
    craft(-1.4, 0, -.87, .14, 2.25, .14, oldTimber, 'timber'),
    craft(1.4, 0, -.87, .14, 2.25, .14, oldTimber, 'timber'),
    craft(-1.35, 0, .83, .14, 2.10, .14, oldTimber, 'timber'),
    craft(1.35, 0, .83, .14, 2.10, .14, oldTimber, 'timber'),
    craft(0, .02, .48, 2.33, .06, .77, terra, 'cloth', 'dressed'),
    craft(0, .06, .46, 1.67, .035, .30, pale, 'cloth'),
    craft(-.68, 0, -.56, .66, .53, .48, sandstone, 'brick', 'dressed'),
    craft(.68, 0, -.56, .56, .58, .54, deepGlaze, 'tile', 'dressed'),
  ];
  for (let slat = -3; slat <= 3; slat++) {
    pieces.push(craft(slat * .425, 2.19 + (slat % 2) * .027, 0, .416, .081, 2.01,
      slat % 2 ? glaze : linen, 'cloth'));
  }
  return pieces;
}

function littleWheel(x: number, z: number) {
  return [craft(x, 0, z, .69, .14, .24, darkStone, 'timber', 'dressed'),
    craft(x, .14, z, .82, .56, .28, oldTimber, 'timber', 'dressed'),
    craft(x, .70, z, .68, .13, .24, darkStone, 'timber', 'dressed'),
    craft(x, .37, z + .16, .25, .19, .05, ochre, 'tile')];
}

function waterRim(salt: boolean) {
  return [
    craft(0, .01, 0, 2.15, .28, 1.4, salt ? pale : sandstone, 'stone', 'dressed'),
    craft(0, .205, 0, 1.88, .12, 1.12, deepGlaze, 'tile', 'dressed'),
    craft(0, .314, 0, 1.68, .022, .94, salt ? 0xf4e6cf : 0x69b9ae, salt ? 'salt' : 'water'),
    ...flag(-1.2, salt ? ochre : glaze, .63),
  ];
}

function sitePieces(style: FieldSiteStyle) {
  switch (style) {
    case 'camp': return camp();
    case 'cairn': return [...stackingStone(0, 0), ...stackingStone(.92, .51, 2), ...flag(-1.13, terra, .76)];
    case 'cart': return [
      craft(0, .64, 0, 2.49, .16, 1.27, oldTimber, 'timber'),
      craft(0, .8, -.5, 2.41, .43, .17, sandstone, 'timber'),
      craft(-.83, .80, 0, .21, .45, 1.31, terra, 'timber'),
      craft(.83, .80, 0, .21, .45, 1.31, terra, 'timber'),
      ...littleWheel(-.88, .67), ...littleWheel(-.88, -.68), ...littleWheel(.85, -.68),
      craft(.89, 0, .72, .41, .62, .37, sandstone, 'stone', 'outcrop'),
      craft(.04, .92, .42, 1.79, .12, .31, glaze, 'cloth'),
    ];
    case 'shrine': return [
      craft(0, 0, 0, 2.12, .34, 1.04, grout, 'stone', 'dressed'),
      craft(-.64, .33, 0, .41, 1.78, .49, sandstone, 'stone', 'dressed'),
      craft(.64, .33, 0, .41, 1.78, .49, sandstone, 'stone', 'dressed'),
      craft(0, 2.07, 0, 1.91, .29, .71, glaze, 'tile', 'dressed'),
      craft(0, 2.37, .01, .72, .16, .47, ochre, 'stone', 'dressed'),
      craft(0, 1.03, .01, .31, .55, .32, 0xcb8648, 'lamp', 'dressed'),
    ];
    case 'kiln': return [
      craft(0, 0, 0, 2.55, .35, 2.0, darkStone, 'brick', 'outcrop'),
      craft(0, .34, 0, 2.45, .76, 1.94, terra, 'brick', 'dressed'),
      craft(0, 1.08, -.17, 1.79, .62, 1.52, sandstone, 'brick', 'dressed'),
      craft(0, 1.69, -.31, .93, .61, .91, pale, 'stone', 'dressed'),
      craft(0, .34, 1, .75, .54, .10, darkStone, 'brick'),
      ...flag(1.3, ochre, .75),
    ];
    case 'salt': return [...waterRim(true), ...stackingStone(1.6, -.5, 2)];
    case 'well': return waterRim(false);
    case 'nest': return [
      craft(0, .02, 0, 1.61, .12, 1.42, oldTimber, 'timber', 'outcrop'),
      ...[-2, -1, 0, 1, 2].map((index) => craft(Math.sin(index * 1.25) * .67, .08,
        Math.cos(index * 1.25) * .57, .92, .08, .14, sandstone, 'timber', undefined, index * 1.25)),
      ...[-1, 1].map((side) => craft(side * .29, .16, .07, .33, .30, .37, pale, 'salt', 'dressed')),
      ...flag(-1.2, linen, .6),
    ];
    case 'vane': return [
      craft(0, 0, 0, 1.28, .45, 1.22, sandstone, 'stone', 'outcrop'),
      craft(0, .43, 0, .29, 2.48, .30, deepGlaze, 'tile', 'dressed'),
      craft(0, 2.89, 0, 1.54, .11, .14, oldTimber, 'timber'),
      craft(.52, 2.90, .02, .41, .54, .104, ochre, 'cloth'),
      craft(-.47, 2.86, 0, .42, .31, .085, glaze, 'tile', 'dressed'),
    ];
    case 'lamp': return [...flag(.09, terra, .82), ...waterRim(false).slice(0, 2),
      craft(.30, 1.50, .08, .45, .57, .43, deepGlaze, 'tile', 'dressed')];
    case 'ruin': return [...stackingStone(-.68, -.14, 5), ...stackingStone(.59, .13, 3),
      craft(.27, .17, .85, 1.24, .18, .51, terra, 'stone', 'outcrop', -.28),
      craft(-1.07, .15, .37, .38, .35, .73, glaze, 'tile', 'dressed', .61)];
    case 'yard': return [...flag(-1.24, glaze), ...flag(1.15, ochre, .89), ...stackingStone(0, -.69, 2),
      craft(0, .015, 0, 2.9, .022, 1.56, grout, 'stone', 'dressed')];
    case 'skull': return [
      ...stackingStone(0, 0, 2), ...flag(-1.35, glaze, .9),
      craft(0, .59, -.16, 1.68, 1.05, 1.23, pale, 'salt', 'outcrop'),
      craft(0, .73, .51, .91, .41, .83, pale, 'salt', 'dressed'),
      craft(0, .84, .917, .19, .16, .04, darkStone, 'stone', 'dressed'),
      ...[-1, 1].flatMap((side) => [
        craft(side * .43, 1.02, .464, .35, .37, .11, darkStone, 'stone', 'dressed'),
        craft(side * .76, 1.43, -.40, .56, .23, .26, pale, 'salt', 'outcrop', side * .46),
        craft(side * 1.06, 1.50, -.53, .39, .19, .21, pale, 'salt', 'outcrop', side * .62),
      ]),
    ];
    case 'spring': return [
      ...waterRim(false), ...flag(1.28, linen, .88),
      craft(.05, 1.47, .19, 2.70, .09, 1.63, glaze, 'cloth', 'dressed'),
      craft(-.93, .06, -.89, .48, .41, .52, terra, 'brick', 'dressed'),
    ];
  }
}

function atSite(id: string, position: Position, pieces: readonly CubeArt[], yaw = 0): PropGroup {
  const boxes: CubeArt[] = [];
  placeBoxes(boxes, { ...position, yaw }, pieces);
  return { id, ...position, boxes };
}

function warning(pocket: typeof FRONTIER_POCKETS[number]) {
  const { x, z } = pocket.center;
  const mark = { x: x - 2, z: z + pocket.radius * .73 };
  return atSite('frontier-mark-' + pocket.id, { ...mark, y: groundHeight(mark.x, mark.z) }, [
    ...flag(-1.12, 0xa33726, 1.13), ...flag(1.12, 0xa33726, 1.13), ...stackingStone(0, -.1, 2),
    craft(0, .68, .33, .63, .41, .18, ochre, 'tile', 'dressed', .21),
  ]);
}

export const fieldSetArt = {
  basin: [...FIELD_SITES.filter((site) => site.zone === 'basin').map(siteArt), ...FRONTIER_POCKETS.map(warning)],
  cistern: FIELD_SITES.filter((site) => site.zone === 'cistern').map(siteArt),
} satisfies Record<Zone, PropGroup[]>;

function siteArt(site: typeof FIELD_SITES[number]) {
  const x = site.x + 1.65, z = site.z - 1.10;
  const pieces = sitePieces(site.style);
  if (site.id === 'dune-picnic') for (const side of [-1, 1]) {
    pieces.push(craft(side * .49, .09, .40, .36, .13, .36, terra, 'tile', 'dressed'),
      craft(side * .49, .20, .40, .21, .031, .22, ochre, 'salt', 'dressed'));
  }
  if (site.id === 'road-horn') pieces.push(
    craft(.11, 1.20, .23, .53, .24, .34, ochre, 'tile', 'outcrop', -.28),
    craft(-.12, 1.13, .33, .32, .39, .28, sandstone, 'stone', 'dressed'),
    craft(-.21, 1.22, .498, .19, .21, .021, darkStone, 'stone', 'dressed'),
  );
  if (site.id === 'fossil-comb') for (let index = 0; index < 6; index++) {
    const rib = index - 2.5;
    pieces.push(craft(rib * .28, .08, 1.24 + Math.abs(rib) * .09, .15, .24, 1.2 - Math.abs(rib) * .12,
      pale, 'salt', 'dressed', rib * .14));
  }
  return atSite('field-site-' + site.id, { x, z, y: site.zone === 'basin' ? groundHeight(x, z) : site.y },
    pieces, ((site.x + 192) % 5 - 2) * .13);
}
