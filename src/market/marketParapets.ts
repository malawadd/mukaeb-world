import { placeBoxes, type CubeArt } from '../free-roam/renderers/cubeArt';
import { craft } from '../free-roam/renderers/storybookKit';
import { marketWalkZones } from './marketLayout';
import { withinMarketArea } from './marketCollision';

const lapis = 0x125d74, limestone = 0xe3bc90, terracotta = 0xb87251;
const amber = 0xffcf70, brass = 0xe69b48;

function balcony(x: number, z: number, length: number, yaw: number) {
  const boxes: CubeArt[] = [];
  const span = Math.ceil(length / 5.2);
  const bay = length / span;
  const dye = x > 19 ? 0x9e3c37 : z > 15 ? 0x983f65 : lapis;
  const lights = Array.from({ length: length < 2 ? 0 : span }, (_, i) => {
    const at = (i + .5) * bay - length / 2;
    return [
      craft(at, 0, 0, .61, .78, .66, terracotta, 'brick', 'dressed'),
      craft(at, .78, 0, .70, .11, .71, dye, 'tile', 'dressed'),
      craft(at, .89, 0, .38, .26, .38, amber, 'lamp', 'dressed'),
      craft(at, 1.15, 0, .44, .10, .44, brass, 'tile', 'dressed'),
    ];
  });
  placeBoxes(boxes, { x, y: 0, z, yaw }, [
    craft(0, 0, 0, length + .27, .42, .49, terracotta, 'brick'),
    craft(0, .42, 0, length + .27, .08, .51, dye, 'tile'),
    craft(0, .50, 0, length + .27, .14, .60, limestone, 'stone'),
    ...lights.flat(),
  ]);
  return { x, z, boxes };
}

// Derive the exposed terraces from the walkable rectangles. The shared
// edges between two courts must stay open, even when a district expands.
function parapets(across: boolean) {
  const bounds = marketWalkZones.map(({ x, z, w, d }) => across
    ? { u: x, v: z, width: w, depth: d }
    : { u: z, v: x, width: d, depth: w });
  const points = [...new Set(bounds.flatMap(({ u, width }) => [u - width / 2, u + width / 2]))].sort((a, b) => a - b);
  const point = (u: number, v: number) => across ? { x: u, z: v } : { x: v, z: u };
  return bounds.flatMap(({ u, v, width, depth }) => [-1, 1].flatMap((side) => {
    const edge = v + side * depth / 2;
    return points.slice(1).flatMap((to, i) => {
      const from = points[i], mid = (from + to) / 2;
      if (Math.abs(mid - u) > width / 2 || to - from < .06) return [];
      const beyond = point(mid, edge + side * .01);
      if (marketWalkZones.some((zone) => withinMarketArea(beyond, zone))) return [];
      const { x, z } = point(mid, edge + side * .58);
      return [balcony(x, z, to - from, across ? 0 : Math.PI / 2)];
    });
  }));
}

function arcade(x: number, z: number, tint: number) {
  const width = 4.65;
  return { x, z, boxes: [
    craft(x, 3.68, z, width, .45, 1.85, terracotta, 'brick'),
    craft(x, 4.13, z, width, .16, 1.92, tint, 'tile'),
    craft(x, 4.29, z, width, .22, 2.03, limestone, 'stone'),
    ...[-1, 1].flatMap((side) => [
      craft(x + side * 2.10, 0, z, .44, 3.28, 1.17, terracotta, 'brick'),
      craft(x + side * 2.1, 2.43, z, .58, .18, 1.35, tint, 'tile'),
      ...[.49, .81, 1.42, 2.12].map((w, i) => craft(x + side * (width - w) / 2, 2.61 + i * .27, z,
        w, .28, 1.22, i % 2 ? terracotta : limestone, 'stone')),
    ]),
    craft(x, 2.65, z, .059, 1.03, .059, lapis, 'timber'),
    craft(x, 2.40, z, .41, .57, .41, amber, 'lamp', 'dressed'),
    craft(x, 2.32, z, .48, .12, .48, tint, 'tile', 'dressed'),
    craft(x, 2.94, z, .52, .15, .54, brass, 'tile', 'outcrop'),
  ] };
}

export const marketParapets = [
  ...parapets(true), ...parapets(false),
  ...Array.from({ length: 4 }, (_, i) => arcade(-34.85 + i * 4.65, -16.88, lapis)),
  ...Array.from({ length: 2 }, (_, i) => arcade(39.38 + i * 4.65, -4.13, 0xa64737)),
];
