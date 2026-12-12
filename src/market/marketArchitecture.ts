import { hash, shade, type CubeArt } from '../free-roam/renderers/cubeArt';
import { lantern, windTower } from '../free-roam/renderers/spineKit';
import { colors, craft, masonryBands } from '../free-roam/renderers/storybookKit';
import { bankHall, marketBuildings, marketLandmarks, type MarketBuilding } from './marketLayout';
import { exchangeHall } from './marketTreasury';
import { roofGarden } from './marketFinials';

const { pale, terra, grout, lintel, deepGlaze, salt, lamp } = colors;

function pilaster(x: number, z: number, h: number, width: number, color: number): CubeArt[] {
  return [
    craft(x, 0, z, width * 1.3, .2, width * .93, shade(color, .78), 'stone', 'dressed'),
    craft(x, .2, z, width, h - .2, width * .76, color, 'stone', 'dressed'),
    craft(x, h - .24, z, width * 1.13, .15, width * .87, shade(color, .82), 'tile', 'dressed'),
    craft(x, h - .09, z, width * 1.24, .21, width * .98, pale, 'stone', 'dressed'),
  ];
}

export function archway(x: number, z: number, w: number, h: number, color: number, d = .62): CubeArt[] {
  const arch = [-1, 1].flatMap((side) => pilaster(x + side * (w * .5 + .25), z, h - w * .35, .56, color));
  for (let i = 0; i <= 10; i++) {
    const t = Math.PI * i / 10;
    const rise = Math.sin(t);
    arch.push(craft(x + Math.cos(t) * w * .5, h - w * .35 + rise * w * .35 - .24, z,
      .47 + rise * .15, .47 - rise * .18, d, shade(color, i % 2 ? .94 : 1.08), 'stone', 'dressed'));
  }
  return arch;
}

function windows(x: number, y: number, z: number, count: number, spacing: number, color: number, scale = 1) {
  return Array.from({ length: count }, (_, index) => {
    const px = x + (index - (count - 1) / 2) * spacing;
    return [
      craft(px, y - .105, z + .045, .83 * scale, .17, .32, pale, 'stone', 'dressed'),
      craft(px, y, z, .67 * scale, .98 * scale, .13, shade(color, .82), 'tile'),
      craft(px, y + .08, z + .07, .47 * scale, .80 * scale, .035,
        index % 2 ? 0xffb65b : 0x482943, index % 2 ? 'lamp' : 'brick'),
      ...[-1, 0, 1].map((slat) => craft(px + slat * .139 * scale, y + .08, z + .099, .049 * scale, .78 * scale, .029, color, 'timber')),
      craft(px, y + 1.01 * scale, z + .055, .83 * scale, .11, .22, shade(color, 1.12), 'tile', 'dressed'),
    ];
  }).flat();
}

function house(site: MarketBuilding, distant = false): CubeArt[] {
  const { x, z, w, d, h, color, trim, tower } = site;
  const front = z + d / 2;
  const result = [
    craft(x, 0, z, w + .12, .33, d + .14, shade(color, .75), 'brick', 'dressed'),
    craft(x, .28, z, w, h - .3, d, color, 'brick', 'dressed'),
    craft(x, h - .37, z, w + .09, .13, d + .13, shade(trim, .89), 'tile', 'dressed'),
    craft(x, h - .11, z, w + .24, .20, d + .23, shade(pale, .98), 'stone', 'dressed'),
    craft(x, h + .06, z - .14, w - .31, .13, d - .32, shade(trim, .91), 'tile', 'dressed'),
    craft(x, h + .15, z - d * .46, w - .2, .28, .23, color, 'brick', 'dressed'),
    craft(x, h + .15, front - .19, w - .2, .23, .23, color, 'brick', 'dressed'),
    craft(x, .02, front + .05, 1.09, 2.04, .095, shade(trim, .77), 'timber', 'dressed'),
    craft(x, .07, front + .12, .81, 1.82, .06, lintel, 'timber', 'dressed'),
    craft(x, .018, front + .30, 1.47, .13, .54, pale, 'stone', 'dressed'),
    craft(x + .31, .9, front + .159, .082, .079, .025, lamp, 'tile'),
    ...windows(x, h - 1.91, front + .045, w > 4.5 ? 3 : 2, w * .25, trim, .88),
  ];
  for (const side of [-1, 1]) {
    const jamb = x + side * w * .43;
    result.push(...pilaster(jamb, front - .02, h - .41, .24, shade(color, 1.08)));
    result.push(craft(x + side * w * .445, h + .14, z, .25, .24, d - .23, color, 'brick', 'dressed'));
    result.push(craft(x + side * .62, 1.99, front + .194, .22, .11, .25, shade(trim, .85), 'timber'));
  }
  if (tower) result.push(...windTower(x + w * .21, h + .19, z - d * .13, 1.9 + hash(Math.round(x), 37) * .82, color));
  if (!distant) result.push(...roofGarden(site));
  return result;
}

const remoteRoofs = [
  { x: -20.1, z: -20.5, w: 5.57, d: 4.75, h: 7.2, color: 0xaf7f6f, trim: 0x8a737c },
  { x: -13.3, z: -24.1, w: 6.8, d: 5.4, h: 5.4, color: 0xbb8d75, trim: 0xa17670, tower: true },
  { x: -6.45, z: -22.0, w: 4.4, d: 5.8, h: 6.7, color: 0xb58a74, trim: 0xa7817b },
  { x: 4.2, z: -24.3, w: 5.6, d: 5.1, h: 7.8, color: 0xb4866e, trim: 0x8d7575, tower: true },
  { x: -24.8, z: -23.4, w: 5.9, d: 4.5, h: 5.8, color: 0xbc8a73, trim: 0xa77e74 },
  { x: -32.6, z: -22.8, w: 6.5, d: 6.4, h: 6.1, color: 0xb48974, trim: 0x8d7679, tower: true },
  { x: -45.5, z: -2.0, w: 5.9, d: 6.4, h: 6.6, color: 0xa96f59, trim: 0x895f63 },
  { x: 47.6, z: 3.0, w: 6.5, d: 5.8, h: 5.1, color: 0xb68166, trim: 0x997870 },
];

const entrance = (() => {
  const { x, z } = marketLandmarks.gate;
  return [
    ...archway(x, z, 4.45, 4.97, pale, 1.19),
    ...[-1, 1].flatMap((side) => masonryBands(x + side * 2.86, 0, z, 1.25, 1.46, 4.30)),
    craft(x, 4.93, z, 5.6, .14, 1.28, deepGlaze, 'tile', 'dressed'),
    craft(x, 5.08, z, 6.12, .18, 1.43, shade(salt, .91), 'stone', 'dressed'),
    craft(x, 5.26, z - .067, 3.69, .35, 1.25, terra, 'brick', 'dressed'),
    craft(x, 5.61, z - .09, 2.38, .19, 1.19, grout, 'tile', 'dressed'),
    ...[-1, 1].flatMap((side) => lantern(x + side * 3.6, 0, z - .65, 1.37, true)),
  ];
})();

export const backdropRoofs = remoteRoofs.map((site) => ({ ...site, boxes: house(site, true) }));
export const townArchitecture = [
  ...marketBuildings.map((site) => ({ ...site, z: site.z + site.d * .36, boxes: house(site) })),
  { x: bankHall.x, z: bankHall.z + bankHall.d * .38, boxes: exchangeHall() },
  { ...marketLandmarks.gate, boxes: entrance.filter((piece) => piece.y < 3) },
  { ...marketLandmarks.gate, boxes: entrance.filter((piece) => piece.y >= 3), cameraCutout: true },
];
