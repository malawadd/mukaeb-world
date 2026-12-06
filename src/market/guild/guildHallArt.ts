import { hash, placeBoxes, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { lantern } from '../../free-roam/renderers/spineKit';
import { colors, craft, pottery } from '../../free-roam/renderers/storybookKit';
import {
  guildCistern, guildCourtDoor, guildEntrance, guildFrieze, guildGalleryFrames, guildHall, guildScreens, guildWalls,
} from './guildLayout';

const { oldTimber, lamp, salt } = colors;
const sandstone = 0xc79373;
const limestone = 0xe4bd98;
const cream = 0xf2d9b1;
const blue = 0x3e718d;
const glaze = 0x376c77;
const navy = 0x29475e;
const gold = 0xd9a766;
const redCloth = 0x94526e;

function splitAt(boxes: readonly CubeArt[], height: number) {
  const base: CubeArt[] = [], upper: CubeArt[] = [];
  for (const piece of boxes) {
    const top = piece.y + piece.h;
    if (piece.y < height) base.push({ ...piece, h: Math.min(top, height) - piece.y });
    if (top > height) upper.push({ ...piece, y: Math.max(piece.y, height), h: top - Math.max(piece.y, height) });
  }
  return { base, upper };
}

function arch(width: number, spring: number, peak: number, d: number, trim: number): CubeArt[] {
  const pier = width / 2 + .26;
  const pieces = [-1, 1].flatMap((side) => {
    const x = side * pier;
    return [
      craft(x, 0, 0, .60, .22, d + .06, shade(sandstone, .80), 'stone', 'dressed'),
      craft(x, .21, 0, .48, spring - .18, d, sandstone, 'brick', 'dressed'),
      craft(x, spring - .25, 0, .57, .105, d + .021, trim, 'tile', 'dressed'),
      craft(x, spring - .15, 0, .65, .17, d + .081, limestone, 'stone', 'dressed'),
      craft(x, .43, d * .503, .16, spring - .87, .039, navy, 'tile', 'dressed'),
      ...Array.from({ length: 5 }, (_, tile) => craft(x, .55 + tile * (spring - .91) / 5,
        d * .527, .086, .097, .019, tile % 2 ? glaze : gold, 'tile', 'dressed')),
    ];
  });
  const across = Math.max(5, Math.ceil(width / .51));
  for (let column = 0; column <= across; column++) {
    const x = (column / across - .5) * width;
    const climb = 1 - Math.abs(x) / (width / 2);
    const y = spring + (peak - spring) * Math.pow(climb, .67);
    const overlap = Math.min(.62, (peak - spring) * .31 + .15);
    const w = width / across + .072;
    pieces.push(craft(x, y - overlap, 0, w, overlap + .16, d, shade(limestone, column % 2 ? .96 : 1.03),
      'stone', 'dressed'));
    pieces.push(craft(x, y - overlap + .13, d * .501, w + .036, .13, .059, column % 2 ? trim : shade(trim, 1.14),
      'tile', 'dressed'));
  }
  return pieces;
}

function portal() {
  const { x, z } = guildEntrance;
  const boxes: CubeArt[] = [];
  placeBoxes(boxes, { x, z, y: 0, yaw: 0 }, [
    ...arch(4.12, 3.46, 5.49, .82, blue),
    ...[-1, 1].flatMap((side) => [
      craft(side * 3.10, .019, -.13, .69, 5.74, 1.33, sandstone, 'brick', 'dressed'),
      craft(side * 3.10, .16, .554, .48, 5.28, .081, navy, 'tile', 'dressed'),
      ...Array.from({ length: 12 }, (_, tile) => craft(side * 3.10, .29 + tile * .41, .609,
        .215, .21, .042, tile % 3 ? gold : blue, 'tile', 'outcrop')),
      craft(side * 3.10, 5.70, -.10, .85, .31, 1.47, limestone, 'stone', 'dressed'),
    ]),
    craft(0, 5.61, -.05, 6.95, .48, 1.14, sandstone, 'brick', 'dressed'),
    craft(0, 5.72, .528, 4.42, .37, .11, navy, 'tile', 'dressed'),
    craft(0, 6.05, -.05, 7.12, .166, 1.25, limestone, 'stone', 'dressed'),
    craft(0, 6.20, -.12, 6.65, .118, 1.24, blue, 'tile', 'dressed'),
    ...Array.from({ length: 9 }, (_, tile) => craft((tile - 4) * .78, 6.31, -.12, .48,
      .28 + .055 * (4 - Math.abs(tile - 4)), .87, sandstone, 'stone', 'dressed')),
    craft(0, 6.69, -.09, .43, .39, .57, gold, 'tile', 'outcrop'),
  ]);
  const { base, upper } = splitAt(boxes, 1.19);
  return [{ x, z, boxes: base }, { x, z, boxes: upper, cutaway: guildHall }];
}

function eastDoor() {
  const boxes: CubeArt[] = [];
  placeBoxes(boxes, { ...guildCourtDoor, y: 0, yaw: Math.PI / 2 }, [
    ...arch(3.16, 2.63, 4.27, .68, glaze),
    craft(0, 4.31, 0, 4.67, .19, .81, sandstone, 'brick', 'dressed'),
    craft(0, 4.49, 0, 4.82, .11, .88, cream, 'tile', 'dressed'),
    craft(0, 4.60, 0, 2.52, .22, .70, glaze, 'tile', 'dressed'),
    craft(0, 4.82, 0, .37, .28, .40, gold, 'tile', 'outcrop'),
  ]);
  return { ...guildCourtDoor, boxes, cutaway: { ...guildCourtDoor, w: 4.1, d: 3.7 } };
}

function wall({ x, z, w, d, h, front }: (typeof guildWalls)[number], index: number) {
  const pieces = [
    craft(x, 0, z, w + .05, .238, d + .10, shade(sandstone, .76), 'stone', 'dressed'),
    craft(x, .22, z, w, h - .21, d, shade(sandstone, index % 2 ? .95 : 1.04), 'brick', 'dressed'),
    craft(x, h - .37, z, w + .09, .111, d + .07, blue, 'tile', 'dressed'),
    craft(x, h - .127, z, w + .16, .145, d + .14, limestone, 'stone', 'dressed'),
  ];
  const side = d > w;
  const length = side ? d : w;
  const count = Math.floor(length / .63);
  for (let i = 0; i < count; i++) {
    const offset = ((i + .5) / count - .5) * length;
    if (side) {
      const interior = x < guildHall.x ? 1 : -1;
      pieces.push(craft(x + interior * (w / 2 + .029), 1.01, z + offset, .065, .15, .137,
        i % 3 ? glaze : gold, 'tile', 'dressed'));
    } else if (!front) {
      pieces.push(craft(x + offset, 1.07, z + d / 2 + .025, .186, .16, .045, i % 2 ? gold : blue, 'tile', 'dressed'));
    }
  }
  return { x, z, boxes: pieces, cutaway: front ? guildHall : undefined };
}

function shadePavilion({ x, z, width, yaw, entry }: (typeof guildGalleryFrames)[number]) {
  const trim = yaw > 0 ? entry ? 0xc1854f : redCloth : entry ? glaze : navy;
  const spring = entry ? 2.92 : 3.20;
  const peak = entry ? 4.29 : 4.59;
  const canopy: CubeArt[] = [];
  const span: CubeArt[] = [];
  const back: CubeArt[] = [];
  placeBoxes(span, { x, z, y: 0, yaw }, arch(width, spring, peak, .56, trim));
  const wallX = x - Math.sign(yaw) * 2.65;
  placeBoxes(back, { x: wallX, z, y: 0, yaw }, arch(width, spring + .28, peak + .24, .34, trim));
  placeBoxes(canopy, { x, z, y: 0, yaw }, [
    ...Array.from({ length: 8 }, (_, slat) => {
      const pct = slat / 7;
      const u = (pct - .5) * (width + .73);
      const height = peak + .17 - Math.abs(pct - .5) * (peak - spring) * .88;
      return { ...craft(u, height, -1.36, (width + .86) / 8, .081, 2.72,
        slat % 3 === 0 ? shade(trim, .93) : shade(cream, .94 + slat * .009), 'cloth'), riseZ: -.34 };
    }),
    ...[-1, 1].map((side) => craft(side * (width / 2 + .26), spring + .63, -1.37, .141, .14, 2.66, oldTimber, 'timber')),
  ]);
  const { base, upper } = splitAt(span, 1.13);
  return [{ x, z, boxes: base }, { x: wallX, z, boxes: back.filter((piece) => piece.y >= 2.13) },
    { x, z, boxes: [...upper, ...canopy], cutaway: guildHall }];
}

function bayScreen({ x, z, w, d, h }: (typeof guildScreens)[number]) {
  const boxes = [
    craft(x, 0, z, w, .34, d, sandstone, 'brick', 'dressed'),
    craft(x, .324, z, w + .063, .113, d + .044, blue, 'tile', 'dressed'),
    craft(x, h - .09, z, w, .09, d + .05, oldTimber, 'timber', 'dressed'),
    ...Array.from({ length: 6 }, (_, slat) => craft(x + (slat - 2.5) * w / 6, .426, z, .089, h - .46, d * .51,
      slat % 2 ? gold : shade(oldTimber, .97), 'timber', 'dressed')),
  ];
  return { x, z, boxes };
}

function friezeMount(): CubeArt[] {
  const { x, y, z, width, height } = guildFrieze;
  return [
    craft(x, y - height / 2 - .065, z - .045, width + .29, height + .14, .062, oldTimber, 'timber', 'dressed'),
    ...[-1, 1].map((side) => craft(x + side * (width / 2 + .054), y - height / 2 - .038, z - .005,
      .084, height + .087, .036, gold, 'tile', 'dressed')),
    ...[-1, 1].map((side) => craft(x, y + side * (height / 2 + .058) - .034, z + .008, width + .34, .068, .062,
      shade(oldTimber, 1.1), 'timber', 'dressed')),
  ];
}

function cistern(): CubeArt[] {
  const { x, z, w, d } = guildCistern;
  return [
    craft(x, 0, z, w, .29, d, sandstone, 'stone', 'dressed'),
    craft(x, .21, z, w + .072, .105, d + .065, glaze, 'tile', 'dressed'),
    craft(x, .315, z, w - .23, .022, d - .20, 0x5aa0a0, 'water', 'dressed'),
    ...[-1, 1].flatMap((side) => [
      craft(x, .306, z + side * (d / 2 - .055), w + .09, .11, .14, limestone, 'stone', 'dressed'),
      craft(x + side * (w / 2 - .052), .307, z, .118, .111, d, limestone, 'stone', 'dressed'),
    ]),
    craft(x, .331, z - .21, .14, .33, .183, gold, 'tile', 'dressed'),
  ];
}

function hallTiles(): CubeArt[] {
  return Array.from({ length: 20 * 16 }, (_, index) => {
    const row = Math.floor(index / 20);
    const column = index % 20;
    const x = guildHall.x + (column - 9.5) * .528;
    const z = guildHall.z + (row - 7.5) * .551;
    const border = row === 0 || row === 15 || column === 0 || column === 19;
    const aisleBorder = column === 6 || column === 13;
    const tone = border || aisleBorder ? ((row + column) % 3 ? blue : gold) :
      column >= 7 && column <= 12 ? cream : (row + column) % 10 ? limestone : gold;
    return craft(x, .038, z, .513, .026, .536, shade(tone, .90 + hash(column, row, 634) * .14), 'tile', 'dressed');
  });
}

function compass(): CubeArt[] {
  const x = guildHall.x, z = guildCourtDoor.z;
  const parts = [
    craft(x, .068, z, 2.71, .011, 2.71, navy, 'tile', 'dressed', Math.PI / 4),
    craft(x, .080, z, 2.57, .009, 2.57, gold, 'tile', 'dressed', Math.PI / 4),
    craft(x, .09, z, 2.46, .009, 2.46, blue, 'tile', 'dressed', Math.PI / 4),
  ];
  for (let ray = 0; ray < 8; ray++) {
    const yaw = ray * Math.PI / 4;
    const cardinal = ray % 2 === 0;
    const cells = cardinal ? 7 : 4;
    for (let step = 0; step < cells; step++) {
      const reach = .26 + step * .17;
      parts.push(craft(x + Math.sin(yaw) * reach, .102, z - Math.cos(yaw) * reach,
        (cells - step) * (cardinal ? .075 : .092), .009, .177, cardinal ? cream : gold, 'tile', 'dressed', -yaw));
    }
  }
  parts.push(craft(x, .114, z, .47, .013, .47, gold, 'tile', 'dressed', Math.PI / 4));
  parts.push(craft(x, .128, z, .25, .011, .25, navy, 'tile', 'dressed', Math.PI / 4));
  return parts;
}

export const guildHallLand = [...hallTiles(), ...compass()];
export const guildHallArt = [
  ...guildWalls.map(wall),
  ...portal(),
  eastDoor(),
  ...guildGalleryFrames.flatMap(shadePavilion),
  ...guildScreens.map(bayScreen),
  { ...guildFrieze, boxes: friezeMount() },
  { ...guildCistern, boxes: cistern() },
  ...[-1, 1].map((side) => {
    const x = guildHall.x + side * 3.79, z = -12.28;
    return { x, z, boxes: [...lantern(x, .01, z, .79, true), ...pottery(x + side * .44, .01, z - .19, .61, glaze)] };
  }),
];
