import { placeBoxes, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { colors, craft, pottery } from '../../free-roam/renderers/storybookKit';
import { guildDesks, guildWorktop, type GuildDesk } from './guildLayout';

const { oldTimber, salt, lintel } = colors;
const paper = 0xead2a6;
const ink = 0x675e52;
const rust = 0x9d4a45;
const bronze = 0xc88747;
const brass = 0xe4bd74;
const ocean = 0x376c6d;
const plum = 0x71516e;
const indigo = 0x394d6a;
const { y: benchY, z: benchZ, w: benchW, d: benchD } = guildWorktop;
const benchFront = benchZ + benchD / 2;
const cabinetZ = -1.26;

function panel(tone: number, light: number): CubeArt[] {
  return [
    craft(0, .025, benchZ, benchW - .12, benchY - .1, benchD - .09, tone, 'timber', 'dressed'),
    craft(0, benchY - .10, benchZ, benchW, .10, benchD, light, 'timber', 'dressed'),
    craft(0, .095, benchFront - .033, benchW - .16, .11, .045, shade(tone, .66), 'timber'),
    craft(0, .77, benchFront - .024, benchW - .10, .064, .045, shade(light, 1.14), 'timber', 'dressed'),
  ];
}

function cabinet(tone: number, top: number): CubeArt[] {
  return [
    craft(0, 0, cabinetZ, 2.59, top, .64, shade(tone, .88), 'timber', 'dressed'),
    craft(0, top - .098, cabinetZ, 2.63, .098, .67, shade(tone, 1.11), 'timber', 'dressed'),
    ...[-1, 0, 1].map((offset) => craft(offset * .69, top * .43, cabinetZ + .333, .37, .068, .024,
      bronze, 'tile', 'dressed')),
  ];
}

function scroll(x: number, y: number, z: number, yaw: number): CubeArt[] {
  const parts: CubeArt[] = [];
  placeBoxes(parts, { x, y, z, yaw }, [
    craft(0, 0, 0, .73, .18, .20, paper, 'cloth', 'dressed'),
    craft(0, -.006, 0, .105, .193, .218, rust, 'cloth', 'dressed'),
    craft(.364, .055, 0, .018, .075, .086, shade(paper, .63), 'cloth', 'dressed'),
    craft(.378, .072, 0, .009, .041, .049, paper, 'cloth', 'dressed'),
  ]);
  return parts;
}

function openBook(x: number, y: number, z: number, cover: number): CubeArt[] {
  return [
    craft(x, y, z, .88, .048, .53, cover, 'timber', 'dressed'),
    ...[-1, 1].flatMap((side) => [
      { ...craft(x + side * .219, y + .056, z, .423, .052, .473, paper, 'cloth', 'dressed'), riseX: side * .055 },
      ...Array.from({ length: 4 }, (_, line) => ({ ...craft(x + side * .219, y + .110,
        z - .15 + line * .089, .284 - (line % 3) * .035, .006, .017, ink, 'cloth'), riseX: side * .035 })),
    ]),
    craft(x, y + .057, z + .265, .059, .011, .103, rust, 'cloth'),
  ];
}

const registrar = [
  ...panel(0x956447, 0xc39462),
  ...cabinet(oldTimber, .77),
  craft(-.33, .19, benchFront + .011, .74, .62, .042, 0xad593d, 'cloth', 'dressed'),
  craft(-.33, .407, benchFront + .042, .32, .223, .025, brass, 'tile', 'dressed'),
  craft(-.33, .45, benchFront + .059, .208, .135, .014, rust, 'tile', 'outcrop'),
  craft(.51, .34, benchFront + .006, .55, .23, .028, shade(oldTimber, .78), 'timber', 'dressed'),
  craft(.51, .42, benchFront + .034, .22, .047, .027, brass, 'tile', 'dressed'),
  craft(-.76, benchY, benchZ, .64, .083, .41, lintel, 'tile', 'dressed'),
  ...[-1, 1].map((side) => craft(-.76 + side * .23, 1.018, benchZ - .09, .099, .52, .14, bronze, 'tile', 'dressed')),
  craft(-.76, 1.52, benchZ - .07, .60, .116, .209, bronze, 'tile', 'dressed'),
  craft(-.76, 1.139, benchZ, .095, .664, .082, brass, 'tile', 'dressed'),
  craft(-.76, 1.14, benchZ, .235, .071, .223, bronze, 'tile', 'dressed'),
  craft(-.76, 1.74, benchZ, .65, .065, .079, lintel, 'tile', 'dressed'),
  ...[-1, 1].map((side) => craft(-.76 + side * .30, 1.718, benchZ, .107, .104, .104, bronze, 'tile', 'outcrop')),
  craft(.53, benchY + .003, benchZ, .68, .027, .429, paper, 'cloth', 'dressed', .06),
  ...[-1, 0, 1].map((line) => craft(.41, benchY + .032, benchZ + line * .057 - .04, .226, .005, .012, ink, 'cloth')),
  craft(.65, benchY + .03, benchZ + .052, .102, .022, .103, rust, 'tile', 'outcrop'),
  ...scroll(-.81, .77, cabinetZ, -.11),
  ...scroll(.31, .77, cabinetZ + .11, .17),
  ...scroll(.61, .77, cabinetZ - .09, -.15),
  ...scroll(.46, .95, cabinetZ, .10),
];

function chartRoute(points: readonly (readonly [x: number, y: number])[], depth: number, color: number): CubeArt[] {
  return points.slice(1).flatMap(([x, y], index) => {
    const [startX, startY] = points[index];
    const count = Math.ceil(Math.hypot(x - startX, y - startY) / .10);
    return Array.from({ length: count }, (_, step) => {
      const t = step / count;
      return craft(startX + (x - startX) * t, startY + (y - startY) * t, depth, .071, .071, .017, color, 'cloth');
    });
  });
}

const mapZ = -1.553;
const routeNodes = [[-.84, 2.14], [-.18, 2.48], [.34, 2.32], [.96, 2.76]] as const;
const directoryChart = [
  craft(0, 1.79, -1.631, 2.42, 1.46, .133, paper, 'cloth', 'dressed'),
  ...[1.786, 3.257].map((y) => craft(0, y, -1.633, 2.61, .084, .166, ocean, 'timber', 'dressed')),
  ...[-1, 1].map((side) => craft(side * 1.23, 1.815, mapZ, .065, 1.402, .041, shade(paper, .82), 'cloth')),
  ...[[.54, 2.05, .83, .17], [.57, 2.16, .50, .12], [.43, 2.266, .53, .074], [.91, 2.011, .46, .20]].map(([x, y, w, h]) =>
    craft(x, y, mapZ, w, h, .017, 0x83a69b, 'cloth', 'dressed')),
  ...chartRoute([[-1.03, 2.91], [-.38, 2.72], [.21, 2.98], [1.02, 2.60]], mapZ + .014, shade(paper, .72)),
  ...chartRoute(routeNodes, mapZ + .018, rust),
  ...routeNodes.map(([x, y]) => craft(x, y - .049, mapZ + .033, .136, .125, .023, ocean, 'tile', 'outcrop')),
  craft(.79, 2.848, mapZ + .026, .08, .34, .02, ocean, 'tile', 'outcrop'),
  craft(.79, 2.974, mapZ + .029, .34, .073, .02, ocean, 'tile', 'outcrop'),
];

const directory = [
  ...panel(0x54746b, 0x978263),
  ...cabinet(ocean, .69),
  craft(0, .205, benchFront + .007, 1.31, .38, .032, ocean, 'cloth', 'dressed'),
  ...[-1, 0, 1].map((offset) => craft(offset * .25, .336, benchFront + .033, .12, .082, .026, paper, 'tile', 'outcrop')),
  craft(0, .69, cabinetZ - .10, 2.50, .84, .32, lintel, 'timber', 'dressed'),
  ...[-1.22, -.61, 0, .61, 1.22].map((x) => craft(x, .713, cabinetZ + .01, .095, .776, .48, ocean, 'timber', 'dressed')),
  ...[.70, 1.066, 1.446].map((y) => craft(0, y, cabinetZ + .015, 2.58, .071, .51, 0x658b80, 'timber', 'dressed')),
  ...[-.90, -.30, .30, .89].flatMap((x, column) => [0, 1].map((row) => craft(x + row * .07, .84 + row * .369,
    cabinetZ + .173, .27 + (column % 3) * .073, .076 + row * .047, .14, column % 2 ? paper : salt, 'cloth', 'dressed'))),
  ...[-.60, .56].map((x) => craft(x, 1.465, cabinetZ - .12, .095, 1.14, .12, oldTimber, 'timber', 'dressed')),
  ...directoryChart.map((piece) => ({ ...piece, x: piece.x * .71, y: 1.53 + (piece.y - 1.786) * .69,
    z: cabinetZ + (piece.z - mapZ), w: piece.w * .71, h: piece.h * .69 })),
  craft(.315, benchY + .005, benchZ, .86, .026, .47, paper, 'cloth', 'dressed'),
  ...Array.from({ length: 8 }, (_, tick) => craft(-.014 + tick * .078, benchY + .034, benchZ + Math.sin(tick) * .076,
    .051, .007, .041, tick % 3 === 0 ? rust : ocean, 'tile', 'dressed')),
  craft(.62, benchY + .034, benchZ - .113, .06, .008, .185, ink, 'cloth'),
  craft(.62, benchY + .035, benchZ - .112, .176, .009, .054, ocean, 'cloth'),
  ...pottery(-.75, benchY, benchZ, .216, ocean),
];

const boardDepth = -1.473;
const marketBoard = [
  ...panel(0x6f504d, 0xb78252),
  ...cabinet(0x745769, .89),
  craft(0, .14, benchFront + .004, 2.06, .57, .056, plum, 'cloth', 'dressed'),
  ...[-1, 1].map((side) => craft(side * .91, .173, benchFront + .039, .088, .47, .021, brass, 'cloth')),
  ...[-1, 1].map((side) => craft(side * 1.26, .817, -1.63, .144, 2.51, .162, oldTimber, 'timber', 'dressed')),
  craft(0, 1.26, -1.605, 2.64, 2.04, .245, 0x4a424e, 'timber', 'dressed'),
  ...[1.26, 3.239].map((y) => craft(0, y, -1.48, 2.67, .118, .108, brass, 'timber', 'dressed')),
  craft(0, 2.96, boardDepth + .015, 2.38, .223, .052, plum, 'cloth', 'dressed'),
  craft(0, 1.45, boardDepth + .024, .06, 1.52, .038, 0x9d785d, 'tile', 'dressed'),
  ...Array.from({ length: 6 }, (_, index) => {
    const side = index < 3 ? -1 : 1;
    const row = index % 3;
    const x = side * .62;
    const y = 1.58 + row * .41;
    return [
      craft(x, y, boardDepth + .02, .88, .291, .052, side < 0 ? paper : 0xc5d6c1, 'cloth', 'dressed'),
      craft(x - .285, y + .067, boardDepth + .061, .147, .130, .046, row === 1 ? bronze : row === 2 ? ocean : rust, 'tile', 'outcrop'),
      craft(x + .115, y + .16, boardDepth + .062, .40, .026, .036, ink, 'cloth'),
      craft(x + .067, y + .086, boardDepth + .063, .305, .026, .036, ink, 'cloth'),
      craft(x, y + .254, boardDepth + .061, .066, .065, .055, bronze, 'tile', 'outcrop'),
    ];
  }).flat(),
  craft(-.75, benchY + .006, benchZ, .56, .104, .405, oldTimber, 'timber', 'dressed'),
  ...[-1, 0, 1].map((i) => craft(-.76 + i * .15, benchY + .11, benchZ + (i % 2) * .065, .165, .16, .16,
    i === 0 ? 0xce7e4a : i === 1 ? 0xb07551 : 0xa66c57, 'stone', 'outcrop', i * .23)),
  ...pottery(.86, benchY, benchZ + .028, .302, 0xb78962),
];

function balance(): CubeArt[] {
  const x = .53, z = cabinetZ;
  return [
    craft(x, .946, z, .59, .111, .435, lintel, 'tile', 'dressed'),
    craft(x, 1.034, z, .327, .105, .29, bronze, 'tile', 'dressed'),
    craft(x, 1.105, z, .094, 1.191, .101, bronze, 'tile', 'dressed'),
    craft(x, 2.179, z, 1.41, .069, .091, brass, 'tile', 'dressed'),
    craft(x, 2.223, z, .183, .19, .155, bronze, 'tile', 'outcrop'),
    ...[-1, 1].flatMap((side) => {
      const at = x + side * .576;
      return [
        craft(at, 1.701, z, .036, .492, .037, brass, 'tile', 'dressed'),
        craft(at, 1.623, z, .19, .106, .171, bronze, 'tile', 'outcrop'),
        craft(at, 1.55, z, .431, .092, .357, brass, 'tile', 'outcrop'),
        craft(at, 1.626, z, .365, .027, .288, shade(bronze, .71), 'tile', 'outcrop'),
        craft(at, 1.648, z, .156, side < 0 ? .071 : .159, .142, side < 0 ? salt : lintel, 'tile', 'outcrop'),
      ];
    }),
  ];
}

const ledger = [
  ...panel(indigo, 0x78695d),
  ...cabinet(indigo, .94),
  ...[-1, 1].flatMap((side) => [
    craft(side * .51, .19, benchFront + .011, .85, .523, .03, 0x344257, 'timber', 'dressed'),
    craft(side * .44, .43, benchFront + .039, .171, .060, .043, bronze, 'tile', 'dressed'),
    craft(side * .97, .198, benchFront + .027, .079, .534, .041, bronze, 'tile', 'dressed'),
  ]),
  ...openBook(0, benchY, benchZ, indigo).map((piece) => ({ ...piece, x: -.76 + piece.x * .59, w: piece.w * .59 })),
  craft(.62, benchY + .006, benchZ, .24, .018, .27, lintel, 'tile', 'dressed'),
  ...[0, 1, 2].map((layer) => craft(.62 + layer * .011, benchY + .029 + layer * .034, benchZ,
    .154, .034, .148, layer % 2 ? brass : bronze, 'tile', 'outcrop')),
  craft(-.42, benchY + .003, benchZ, .21, .009, .236, 0x8d704e, 'cloth', 'dressed'),
  ...balance(),
];

const exhibits: Record<GuildDesk, { parts: readonly CubeArt[]; cloth: number; trim: number }> = {
  'guild-registrar': { parts: registrar, cloth: 0xa36540, trim: 0xffca7b },
  'guild-directory': { parts: directory, cloth: 0x416f66, trim: 0xa4dbb8 },
  'guild-board': { parts: marketBoard, cloth: 0x704d67, trim: 0xf3b65c },
  'guild-ledger': { parts: ledger, cloth: indigo, trim: 0xdb9d62 },
};

export const guildDeskArt = guildDesks.map(({ id, x, z, yaw }) => {
  const { parts } = exhibits[id];
  const boxes: CubeArt[] = [];
  placeBoxes(boxes, { x, z, y: 0, yaw }, parts);
  return { x, z, boxes };
});

export const guildDeskRugs = guildDesks.flatMap(({ id, x, z, yaw }) => {
  const { cloth, trim } = exhibits[id];
  const parts: CubeArt[] = [];
  placeBoxes(parts, { x, z, y: 0, yaw }, [
    craft(0, .069, .16, 2.85, .015, 3.26, shade(cloth, .75), 'cloth', 'dressed'),
    craft(0, .085, .16, 2.65, .014, 3.08, cloth, 'cloth', 'dressed'),
    ...[-1, 1].map((side) => craft(side * 1.17, .10, .16, .064, .007, 2.78, trim, 'cloth', 'dressed')),
    ...[-1, 0, 1].map((band) => craft(band * .237, .10, 1.45, .136, .008, .136, trim, 'cloth', 'dressed', Math.PI / 4)),
  ]);
  return parts;
});
