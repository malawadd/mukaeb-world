import { lowerOasisWaterInlet } from '../sim/springLowerOasisLayout';
import { springFlumeSolids, springRoadFlume } from '../sim/westSpringGateway';
import type { CubeArt } from './cubeArt';
import { colors as c, craft, type PropGroup } from './storybookKit';

const { from, to, z, channelTop } = springRoadFlume;
const span = to - from;
const water = 0x47a89c;
const foam = 0xa3ddca;

function flumeSpans(): PropGroup[] {
  const bays = 3;
  const length = span / bays;
  return Array.from({ length: bays }, (_, order) => {
    const x = from + (order + .5) * length;
    const boxes = [craft(x, channelTop - .72, z, length + .045, .71, 1.51, c.sandstone, 'brick'),
      craft(x, channelTop + .015, z, length + .04, .037, 1.11, water, 'water'),
      craft(x, channelTop + .044, z + .26, length + .06, .017, .10, foam, 'water')];
    for (const side of [-1, 1]) {
      const lip = z + .69 * side;
      boxes.push(craft(x, channelTop - .21, lip, length + .04, .56, .26, c.terra, 'brick'),
        craft(x, channelTop + .315, lip, length + .04, .105, .31, c.pale, 'stone', 'dressed'));
    }
    for (const offset of [-.75, 0, .75]) boxes.push(craft(x + offset, channelTop - .62, z + .78,
      .53, .24, .045, order % 2 ? c.pale : c.terra, 'stone', 'dressed'));
    return { id: `spring-crossing-aqueduct-${order}`, x, z, y: channelTop, cutaway: { width: length, depth: 1.48, bottom: channelTop - .72 }, boxes };
  });
}

function drop(x: number, low: number, high: number, depth: number, id: string): PropGroup {
  return { id, x, z, y: (low + high) * .5, boxes: [
    craft(x, low, z, .12, high - low, depth, water, 'water'),
    ...[-.37, -.15, .23, .36].map((edge) => craft(x + .065, low + .07, z + edge * depth,
      .025, high - low - .08, .052, foam, 'water')),
    craft(x + .27, low + .015, z, .68, .028, depth + .34, foam, 'water', 'dressed'),
  ] };
}

export const westSpringFlumeArt = [
  ...springFlumeSolids.slice(0, 2).map(({ id, x, y, z: depth, w, h, d, color }) => ({ id, x, y, z: depth, boxes: [
    craft(x, y, depth, w, h, d, color, 'brick', 'dressed'),
    craft(x, y + h - .37, depth, w + .19, .34, d + .16, c.pale, 'stone', 'dressed'),
  ] })),
  ...flumeSpans(), drop(from + .05, channelTop + .055, 6.70, .95, 'spring-crossing-inlet'),
  drop(to + .30, lowerOasisWaterInlet.y, channelTop + .03, 1.19, 'spring-crossing-outlet'),
];

export function collectSpringSpills(parts: CubeArt[], time: number, visible: (x: number, z: number, radius: number, y: number) => boolean) {
  const falls = [
    { x: -130.59, z: 85.86, low: 17.78, high: 27.13, reach: 1.17 },
    { x: -122.31, z: 86.0, low: 6.86, high: 17.65, reach: 1.36 },
    { x: to + .39, z, low: lowerOasisWaterInlet.y, high: channelTop + .03, reach: 1.03 },
  ];
  for (const { x, z, low, high, reach } of falls) {
    if (!visible(x, z, 6, (low + high) * .5)) continue;
    for (let i = 0; i < 5; i++) {
      const phase = (i * .238 + time * .48) % 1;
      const y = high - phase * (high - low);
      parts.push(craft(x + .04, y, z + ((i * 3) % 5 - 2) * reach * .18, .04, Math.min(.67, high - y + .04),
        .087, i % 2 ? foam : 0x79c7b5, 'water'));
    }
  }
}
