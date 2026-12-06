import type { PlazaArt } from '../integration-lab/labRender';
import type { Stone } from '../playground/renderers/landscape';
import { marketPlaces, squareSize } from './marketWorld';

const sand = 0xca9c70;
const plaster = 0xcb9a71;
const cream = 0xe2ba8f;
const wall = 0xae7859;
const wood = 0x704b3d;
const brass = 0xe6b978;

const box = (x: number, y: number, z: number, w: number, h: number, d: number, color: number, glow = false): Stone =>
  ({ x, y, z, w, h, d, color, glow });

const paving = Array.from({ length: 10 }, (_, row) => Array.from({ length: 17 }, (_, column) => {
  const x = (column - 8) * 1.23;
  const z = (row - 4) * 1.05 + .35;
  const edging = column === 0 || column === 16 || row === 9;
  const color = edging ? 0x927259 : (column + row * 3) % 6 < 2 ? 0xd3ab80 : 0xbd8d64;
  return box(x, .012, z, 1.14, .036, .96, color);
})).flat();

const dunes = [-21, -12, -2, 8, 18, 27].flatMap((x, i) => [
  box(x, -1, -14 - i % 3, 11, 3.2 + i % 3, 7, 0xc79c74),
  box(x - .75, 1.9 + i % 3, -14 - i % 3, 8, 1.12, 5, 0xcda580),
  box(x - 1.7, 2.9 + i % 3, -14 - i % 3, 5.4, .46, 3.5, 0xd7ae84),
]);

const curtain = marketPlaces.filter(({ id }) => id !== 'rack').flatMap(({ x, z, color, id }) => {
  const bank = id === 'bank';
  const height = bank ? 3.48 : 2.94;
  return [
    box(x, .02, z, 3.08, .22, 1.8, cream),
    box(x, .18, z - 2.06, 3.45, height, .48, plaster),
    box(x, .52, z - 1.79, 1.85, height - .63, .13, wood),
    box(x, .59, z - 1.69, 1.5, height - .9, .09, color),
    box(x, .01, z + 1.07, 2.56, .055, .19, color),
    ...[-1.38, 1.38].flatMap((dx) => [
      box(x + dx, .13, z - .92, .16, height, .21, wood),
      box(x + dx, height - .49, z - .76, .21, .22, .24, brass, bank),
    ]),
    box(x, height + .10, z - 1.47, 3.03, .10, 1.8, cream),
    ...Array.from({ length: 9 }, (_, i) =>
      box(x + (i - 4) * .33, height + .2, z - 1.34, .325, .08, 1.55, i % 3 === 0 ? cream : color)),
    ...Array.from({ length: 9 }, (_, i) =>
      box(x + (i - 4) * .33, height - .03, z - .55, .325, .3, .075, i % 3 === 0 ? cream : color)),
    box(x, height - .55, z - .52, .97, .28, .09, wood),
  ];
});

const wallArt = [-10.6, 10.6].flatMap((x) => [
  box(x, 0, -3.4, .6, .86, 4.3, wall), box(x, .85, -3.4, .7, .14, 4.5, cream),
  box(x, 0, 3.95, .52, .58, 3.0, wall), box(x, .58, 3.95, .61, .14, 3.06, cream),
  box(x, .02, 5.7, .95, 1.3, .95, plaster), box(x, 1.31, 5.7, 1.03, .11, 1.03, cream),
  box(x, 1.44, 5.7, .23, .37, .23, brass, true),
]);

const tradeDetails = [
  box(6.56, .035, 4.67, 1.0, .28, .68, wood), box(6.56, .32, 4.67, 1.06, .08, .77, cream),
  box(7.35, .04, 5.3, .63, .88, .58, wall), box(7.35, .92, 5.3, .44, .14, .41, cream),
  box(4.97, .025, 4.79, 1.63, .19, 1.26, cream),
  box(-7.55, .06, -2.58, .57, .59, .52, wood), box(-7.55, .62, -2.58, .49, .078, .51, brass),
  box(8.1, .04, -4.32, .63, .88, .58, wall), box(8.1, .92, -4.32, .44, .14, .41, cream),
  box(-10.22, .02, 5.2, .79, .67, .49, 0x9c654d), box(-10.22, .73, 5.2, .58, .09, .39, brass),
];

export const marketArt: PlazaArt = {
  stations: marketPlaces,
  backdrop: 0xe4c29a,
  floor: box(0, -.37, 0, squareSize.width, .37, squareSize.depth, sand),
  scenery: [...dunes, ...paving, ...wallArt, ...curtain, ...tradeDetails],
  dialogueSpace: true,
  cargo: [
    box(6.56, .40, 4.67, .74, .59, .57, 0xa87343),
    box(6.56, .96, 4.67, .78, .096, .61, cream),
    box(6.56, .61, 4.962, .72, .09, .018, 0x75bbaa),
    box(6.56, .77, 4.962, .72, .09, .018, 0x75bbaa),
  ],
};
