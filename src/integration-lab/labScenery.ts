import type { Stone } from '../playground/renderers/landscape';
import { courtDepth, courtWidth, stations, waymarks } from './labWorld';

export const sky = 0xeac48f;
export const sand = 0xc99968;
const cream = 0xe0b985;
const ochre = 0x9d694e;
const masonry = 0xa57655;
const shadow = 0x765541;
const bronze = 0x6c6651;

export const labFloor: Stone = { x: 0, y: -.38, z: 0, w: courtWidth, d: courtDepth, h: .38, color: sand };
const box = (x: number, y: number, z: number, w: number, h: number, d: number, color: number, glow = false): Stone => ({ x, y, z, w, h, d, color, glow });

const paving = Array.from({ length: 10 }, (_, row) => Array.from({ length: 19 }, (_, column) => {
  const x = (column - 9) * 1.12;
  const z = (row - 2) * .74;
  const boundary = column < 2 || column > 16 || row === 9;
  return box(x, .016, z, 1.045, .028, .67, boundary ? 0xad7f59 : (column + row) % 5 === 0 ? 0xd9af79 : 0xc3986b);
})).flat();

const ridge = [-27, -18, -10, 1, 10, 19, 28].flatMap((x, index) => [
  box(x, -.34, -15 - index % 3, 10, 4.0 + index % 3, 6, 0xb58665),
  box(x + 1, 3.1 + index % 3, -15 - index % 3, 7.5, 2.5, 4, 0xbd9372),
  box(x + .4, 5.18 + index % 3, -15 - index % 3, 4.2, .9, 3, 0xcaa284),
]);

const consoleDetails = stations.flatMap((station, index) => {
  const { x, z, color } = station;
  const marks = [box(x, .04, z + 1.55, 2.35, .047, .14, color)];
  for (let tile = 0; tile < index + 1; tile++) marks.push(box(x + (tile - index / 2) * .30, 2.8, z - .94, .11, .13, .073, color, true));
  return [
    box(x, .01, z, 2.78, .15, 2.13, shadow),
    box(x, .15, z, 2.6, .06, 1.99, cream),
    box(x, .21, z - 1.9, 2.55, 2.69, .19, masonry),
    box(x, .40, z - 1.77, 1.84, 2.18, .1, bronze),
    box(x, .54, z - 1.7, 1.52, 1.83, .05, color),
    box(x, .02, z - 1.08, 1.43, .39, .36, ochre),
    box(x, .38, z - 1.08, 1.54, .08, .41, cream),
    box(x - 1.33, .06, z - 1.39, .21, 2.83, .22, ochre),
    box(x + 1.33, .06, z - 1.39, .21, 2.83, .22, ochre),
    box(x, 2.89, z - 1.48, 2.86, .18, 1.10, shadow),
    box(x, 3.07, z - 1.49, 3.04, .10, 1.21, cream),
    box(x, 2.65, z - .99, .89, .30, .12, bronze),
    ...marks,
  ];
});

const wall = Array.from({ length: 12 }, (_, index) => [
  box((index - 5.5) * 2.8, -.05, -5.9, 2.76, 1.20, .57, masonry),
  box((index - 5.5) * 2.8, 1.13, -5.9, 2.75, .14, .68, cream),
]).flat();

const edges = [-11, 11].flatMap((x) => [
  box(x, .00, -1, .50, .37, 11.7, ochre),
  box(x, .35, -1, .56, .09, 11.7, cream),
  ...[-5, 1.0, 5.75].flatMap((z) => [
    box(x, .10, z, .58, 1.16, .58, masonry),
    box(x, 1.13, z, .68, .18, .68, cream),
    box(x, 1.31, z, .22, .26, .22, 0xf6ba69, true),
  ]),
]);

export const fixedPieces = [...ridge, ...paving, ...wall, ...consoleDetails, ...edges];
export const sealPillars = waymarks.map((point) => box(point.x, 0, point.z, .64, .48, .64, bronze));

export function traceTiles(route: 'sheltered' | 'shortcut' | null) {
  if (!route) return [];
  const [ridgeMark, wellMark] = waymarks;
  const courier = stations[3];
  const path = route === 'shortcut' ? [courier, ridgeMark] : [courier, wellMark, ridgeMark];
  return path.slice(1).flatMap((target, index) => Array.from({ length: 15 }, (_, step) => {
    const start = path[index];
    const fraction = step / 15;
    return box(start.x + (target.x - start.x) * fraction, .075, start.z + (target.z - start.z) * fraction, .10, .028, .10, 0xffd888, true);
  }));
}
