import { placeBoxes, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft } from '../../free-roam/renderers/storybookKit';
import { guildCistern, guildFrieze, guildGalleryFrames, guildHall, guildScreens, guildWalls } from './guildLayout';
import { arch, guildPortal, guildStone, southCut, splitAt } from './guildPortal';
import { guildPaving } from './guildPaving';

const { bronze, gold, grit, rose, ivory, cream, lapis, deep, glass, jade } = guildStone;

function wall({ x, z, w, d, h, front }: (typeof guildWalls)[number]) {
  const side = d > w;
  const pieces = [
    craft(x, 0, z, w + .07, .41, d + .10, grit, 'stone', 'dressed'),
    craft(x, .41, z, w, h - .41, d, ivory, 'brick'),
    craft(x, .48, z, w + .09, .43, d + .12, jade, 'tile'),
    craft(x, .91, z, w + .12, .10, d + .15, gold, 'tile'),
    craft(x, h - .51, z, w + .09, .36, d + .10, lapis, 'tile'),
    craft(x, h - .15, z, w + .19, .25, d + .26, cream, 'stone'),
  ];
  if (side) {
    const direction = x < guildHall.x ? 1 : -1;
    const count = Math.round(d / 3);
    for (let i = 0; i < count; i++) {
      const spot = z + ((i + .5) / count - .5) * d;
      const face = x + direction * .295;
      pieces.push(
        craft(face, 1.61, spot, .092, 2.14, 1.25, deep, 'tile'),
        craft(face, 3.75, spot, .092, .43, .82, deep, 'tile'),
        ...[-.35, 0, .35].map(offset => craft(face + direction * .08, 1.64, spot + offset,
          .09, offset ? 2.11 : 2.51, .12, offset ? glass : gold, 'tile')),
        craft(face, 1.45, spot, .41, .16, 1.58, rose, 'stone'),
      );
    }
  }
  return { x, z, boxes: pieces, cutaway: front ? southCut : undefined };
}

function shadePavilion({ x, z, width, yaw, color }: (typeof guildGalleryFrames)[number]) {
  const trim = shade(color, .64);
  const cloth = shade(color, .87);
  const pieces: CubeArt[] = [];
  const pillars = [-1, 1].flatMap(side => {
    const p = side * (width / 2 + .28);
    return [
      craft(p, 0, 0, .69, .29, .72, grit, 'stone', 'dressed'),
      craft(p, .29, 0, .55, 3.38, .52, ivory, 'stone', 'dressed'),
      craft(p, .45, .28, .18, 2.88, .08, trim, 'tile'),
      craft(p, 3.33, 0, .65, .18, .61, gold, 'tile', 'dressed'),
      craft(p, 3.51, 0, .77, .29, .79, cream, 'stone', 'dressed'),
      craft(p, 3.80, 0, .53, 1.61, .52, ivory, 'stone'),
      craft(p, 4.69, .28, .31, .57, .14, trim, 'tile'),
      craft(p, 4.87, .37, .17, .21, .09, gold, 'tile'),
    ];
  });
  const canopy = Array.from({ length: 8 }, (_, i) => ({
    ...craft((i - 3.5) * .68, 5.57, -1.59, .678, .11, 3.43, i % 3 ? cloth : cream, 'cloth'), riseZ: -.24,
  }));
  placeBoxes(pieces, { x, z, y: 0, yaw }, [
    ...pillars, ...arch(width, 3.59, 4.86, .48, trim, 5), ...canopy,
    craft(0, 5.41, 0, width + 1.16, .13, .71, gold, 'tile', 'dressed'),
    craft(0, 5.54, 0, width + 1.32, .16, .73, trim, 'tile', 'dressed'),
  ]);
  const { base, upper } = splitAt(pieces, 1.05);
  // The public side of each desk stays clear in both the aisle view and a conversation.
  return [{ x, z, boxes: base }, { x, z, boxes: upper, cutaway: { x, z, w: 10.6, d: 9.01 } }];
}

function bayScreen({ x, z, w, d, h }: (typeof guildScreens)[number]) {
  const boxes = [
    craft(x, 0, z, w, .34, d, grit, 'brick', 'dressed'),
    craft(x, .34, z, w + .06, .12, d + .04, jade, 'tile', 'dressed'),
    craft(x, h - .09, z, w, .09, d + .07, bronze, 'timber', 'dressed'),
    ...Array.from({ length: 6 }, (_, i) => craft(x + (i - 2.5) * w / 6, .46, z, .09, h - .55, .18,
      i % 2 ? gold : lapis, 'timber', 'dressed')),
  ];
  return { x, z, boxes };
}

function archive() {
  const x = guildHall.x, z = -34.75;
  const boxes = [
    craft(x, 0, z, 15.97, 6.52, 7.36, rose, 'brick'),
    craft(x, 6.52, z, 16.25, .32, 7.58, lapis, 'tile'),
    craft(x, 6.84, z, 16.36, .15, 7.63, gold, 'tile'),
  ];
  for (const side of [-1, 1]) {
    const end = x + side * 5.75;
    boxes.push(
      craft(end, 6.99, z + 1.53, 2.77, 2.44, 3.31, cream, 'stone'),
      craft(end, 9.43, z + 1.53, 3.04, .28, 3.57, jade, 'tile'),
      craft(end, 9.71, z + 1.53, 2.43, .18, 3.2, gold, 'tile'),
      ...[-1, 0, 1].map(i => craft(end + i * .72, 7.38, z + 3.23, .31, 1.42, .16, lapis, 'tile')),
    );
  }
  // A ribbed, stepped turquoise dome with a bright finial above the archive roof.
  let y = 6.99;
  for (const [w, h, dye] of [[7, .73, ivory], [7.13, .34, lapis], [6.94, .14, gold],
    [6.24, .61, jade], [6.65, .61, glass], [6.38, .56, jade], [5.82, .51, glass],
    [4.98, .42, jade], [3.81, .35, glass], [2.58, .29, jade], [1.56, .25, lapis], [.87, .23, gold],
    [.14, .78, bronze], [.38, .36, gold]]) {
    boxes.push(craft(x, y, z, w, h, w, dye, 'tile', 'dressed'));
    y += h;
  }
  return { x, z, boxes };
}

function friezeMount(): CubeArt[] {
  const { x, y, z, width, height } = guildFrieze;
  return [
    ...[-1, 1].flatMap(side => [
      craft(x + side * 4.93, 5.91, z + .32, 2.03, .13, .16, gold, 'tile'),
      craft(x + side * 4.93, 5.82, z + .12, .22, .31, .52, bronze, 'tile'),
      craft(x + side * 2.99, .07, z + .20, .49, 2.65, .43, lapis, 'tile', 'dressed'),
      craft(x + side * 2.99, 2.72, z + .20, .69, .15, .54, gold, 'tile', 'dressed'),
      craft(x + side * 2.99, 1.33, z + .49, .28, .93, .25, gold, 'lamp', 'dressed'),
    ]),
    craft(x, y - height / 2 - .065, z - .045, width + .29, height + .14, .062, lapis, 'timber', 'dressed'),
    ...[-1, 1].map((side) => craft(x + side * (width / 2 + .054), y - height / 2 - .038, z - .005,
      .084, height + .087, .036, gold, 'tile', 'dressed')),
    ...[-1, 1].map((side) => craft(x, y + side * (height / 2 + .058) - .034, z + .008, width + .34, .068, .062,
      shade(lapis, 1.1), 'timber', 'dressed')),
  ];
}

function cistern() {
  const { x, z, w, d } = guildCistern;
  const boxes = [
    craft(x, 0, z, w, .21, d, grit, 'stone', 'dressed'),
    craft(x, .21, z, w + .06, .11, d + .06, jade, 'tile', 'dressed'),
    craft(x, .32, z, w - .21, .025, d - .2, 0x48b5b4, 'water', 'dressed'),
    ...[-1, 1].flatMap(side => [
      craft(x, .32, z + side * (d / 2 - .055), w + .09, .14, .14, ivory, 'stone', 'dressed'),
      craft(x + side * (w / 2 - .052), .32, z, .12, .14, d - .25, ivory, 'stone'),
    ]),
  ];
  for (const i of [-1, 0, 1]) {
    const u = x + i * 1.24;
    const h = i ? 1.52 : 2.11;
    boxes.push(
      craft(u, .4, z - .72, 1.09, h, .32, lapis, 'tile', 'dressed'),
      craft(u, h + .4, z - .72, 1.18, .14, .41, gold, 'tile', 'dressed'),
      craft(u, h - .16, z - .39, .27, .29, .69, gold, 'tile', 'dressed'),
      craft(u, .344, z - .1, .14, h - .50, .14, glass, 'water', 'dressed'),
    );
  }
  return { x, z, boxes };
}

export const guildHallLand = guildPaving;
export const guildHallArt = [
  ...guildWalls.map(wall), ...guildPortal, ...guildGalleryFrames.flatMap(shadePavilion),
  ...guildScreens.map(bayScreen), { ...guildFrieze, boxes: friezeMount() }, cistern(), archive(),
];
