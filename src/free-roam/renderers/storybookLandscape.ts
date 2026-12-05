import { ROADS } from '../sim/layout';
import { ridgeFormations } from '../sim/storybookSolids';
import { BASIN_HALF, groundHeight } from '../sim/terrain';
import { hash, shade, type CubeArt } from './cubeArt';
import { colors, craft, groupArt, masonryBands } from './storybookKit';

const { sandstone, terra, pale, darkStone, salt, glaze, deepGlaze, oldTimber, ochre, linen, blueCloth, water, waterShadow } = colors;

const mesas = [
  [-186, -152, 48, 35, 36], [-104, -198, 61, 35, 49], [-28, -212, 64, 44, 51],
  [61, -208, 74, 55, 59], [152, -193, 59, 53, 62], [196, -112, 51, 54, 44],
  [209, 16, 57, 51, 46], [208, 99, 58, 49, 51], [138, 196, 63, 45, 51],
  [45, 212, 67, 52, 60], [-80, 208, 86, 45, 46], [-178, 184, 81, 57, 49],
  [-201, 106, 58, 54, 56], [-224, 37, 68, 41, 48], [-196, -64, 51, 44, 39],
] as const;

function horizonMesa(x: number, z: number, w: number, d: number, h: number, index: number) {
  const steps = 5;
  const hazy = [0xa77e75, 0xa97b6d, 0xa28b85, 0x908183, 0x9b7d78];
  const boxes: CubeArt[] = [];
  for (let layer = 0; layer < steps; layer++) {
    const height = h / steps;
    const scale = 1 - layer * .12;
    const x0 = w * (hash(index, layer, 59) - .50) * .12;
    const z0 = d * (hash(index, layer, 83) - .50) * .11;
    const color = shade(hazy[index % hazy.length], .84 + layer * .057);
    boxes.push(craft(x0, layer * height, z0, w * scale, height + .20, d * scale, color, 'stone', 'outcrop'));
    if (layer > 0 && layer < steps - 1) boxes.push(craft(x0, layer * height + .12, z0, w * scale * 1.02, .26, d * scale * 1.015,
      shade(color, 1.12), 'stone', 'outcrop'));
  }
  if (Math.abs(x) > Math.abs(z)) x = Math.sign(x) * Math.max(Math.abs(x), BASIN_HALF + w * .57);
  else z = Math.sign(z) * Math.max(Math.abs(z), BASIN_HALF + d * .57);
  return groupArt(`distant-mesa:${index}`, x, z, boxes, -1.3);
}

const outerGround = [
  [0, -270, 540, 156], [0, 270, 540, 156], [-270, 0, 156, 384], [270, 0, 156, 384],
] as const;

const horizon = [
  ...mesas.map(([x, z, w, d, h], index) => horizonMesa(x, z, w, d, h, index)),
  ...outerGround.map(([x, z, w, d], index) => groupArt(`outer-land:${index}`, x, z,
    [craft(0, 0, 0, w, .43, d, 0xbc977c, 'stone')], -.69)),
];

export const windVanes = [
  { x: 122.7, z: -124.6, height: 8.05, span: 3.65 },
  { x: 58.7, z: 117, height: 3.76, span: 2.30 },
  { x: 22.6, z: -26.2, height: 4.18, span: 1.91 },
] as const;

const ridge = [
  groupArt('ridge-lookout', 123.9, -124.2, [
    craft(0, .016, 0, 6.13, .28, 4.83, terra, 'stone', 'dressed'),
    craft(0, .101, 0, 6.44, .18, 5.23, pale, 'brick', 'dressed'),
    craft(0, .295, 0, 5.84, .12, 4.64, glaze, 'tile', 'dressed'),
    craft(0, .425, 0, 4.85, .055, 3.67, darkStone, 'brick', 'dressed'),
    craft(1.91, .51, -2.1, .31, .73, .54, sandstone, 'brick'),
    craft(-1.91, .51, -2.1, .31, .73, .54, sandstone, 'brick'),
    craft(0, .62, -2.14, 4.11, .18, .21, oldTimber, 'timber'),
  ]),
  groupArt('ridge-wind-tower', 122.7, -124.6, [
    craft(0, .20, 0, 2.32, 2.08, 2.14, sandstone, 'brick', 'dressed'),
    craft(0, 2.34, 0, 2.01, 4.19, 1.82, terra, 'brick', 'dressed'),
    craft(0, 3.01, .906, 1.85, .36, .15, glaze, 'tile'),
    craft(0, 5.93, .912, 1.84, .42, .14, glaze, 'tile'),
    craft(0, 6.58, 0, 2.53, .26, 2.39, pale, 'stone', 'dressed'),
    craft(0, 6.84, 0, .36, 1.36, .34, oldTimber, 'timber'),
    craft(0, 8.16, 0, .56, .30, .53, ochre, 'tile', 'dressed'),
  ]),
  ...ridgeFormations.map(({ id, x, z, w, d, h, sink }) => groupArt(id, x, z, masonryBands(0, -sink, 0, w, d, h))),
];

function saltPan(x: number, z: number, index: number) {
  const w = 6.2 + hash(index, 1, 922) * 4.8, d = 7 + hash(index, 2, 922) * 4.6;
  const cubes = [
    craft(0, .012, 0, w, .064, d, salt, 'salt', 'dressed'),
    craft(0, .08, 0, w * .79, .049, d * .76, shade(waterShadow, 1.15), 'water', 'dressed'),
    craft(.2, .126, .40, w * .69, .024, d * .56, index % 2 ? 0x82b4b3 : water, 'water', 'outcrop'),
  ];
  for (const v of [-1, 1]) {
    cubes.push(craft(0, .06, v * d * .47, w, .14, .37, darkStone, 'stone'));
    cubes.push(craft(v * w * .47, .05, 0, .37, .19, d, shade(pale, 1.04), 'salt'));
    cubes.push(craft(v * w * .39, .15, v * d * .42, .79, .48, .65, salt, 'salt', 'outcrop'));
  }
  return groupArt(`salt-pan:${index}`, x, z, cubes);
}

const flats = [
  ...[[52, 119], [62, 119], [53, 130], [63, 132], [73, 128]].map(([x, z], index) => saltPan(x, z, index)),
  groupArt('salt-bylevel-drying-frames', 45.2, 124, [-1, 1].flatMap((side) => [
    craft(side * 1.73, 0, -.47, .18, 2.31, .18, oldTimber, 'timber'),
    craft(side * 1.73, 0, .47, .18, 2.31, .18, oldTimber, 'timber'),
    craft(side * 1.73, .22, 0, .67, .24, 1.32, sandstone, 'brick', 'dressed'),
  ]).concat([
    craft(0, 2.2, 0, 3.98, .17, .17, oldTimber, 'timber'),
    craft(0, 1.12, .34, 3.62, 1.01, .095, linen, 'cloth'),
    craft(0, .23, .34, 3.62, .78, .095, blueCloth, 'cloth'),
    craft(0, .03, 0, 4.2, .13, 1.32, salt, 'salt', 'dressed'),
  ])),
  ...windVanes.slice(1).map(({ x, z, height }, index) => groupArt(`weather-vane-stand:${index}`, x, z, [
    craft(0, .01, 0, 1.26, .23, 1.24, terra, 'brick', 'dressed'),
    craft(0, .235, 0, .24, height - .1, .23, oldTimber, 'timber'),
    craft(0, height, 0, .39, .27, .37, pale, 'tile', 'dressed'),
  ])),
];

const routes = ROADS.flatMap(({ id, points, width }, route) => points.flatMap((point, index) => {
  if (index === 0 || index % 2 === 0) return [];
  const here = points[index - 1];
  const dx = point.x - here.x, dz = point.z - here.z;
  const length = Math.max(1, Math.hypot(dx, dz));
  const side = width * .5 + 1.21 + hash(route, index, 41) * .66;
  const x = point.x - dz / length * side, z = point.z + dx / length * side;
  const height = .67 + .32 * hash(route, index, 57);
  return [groupArt(`roadstone:${id}:${index}`, x, z, [
    craft(0, 0, 0, .54, .16, .53, terra, 'brick', 'dressed'),
    craft(0, .17, 0, .35, height, .34, pale, 'stone', 'dressed'),
    craft(0, .45, 0, .37, .17, .37, glaze, 'tile'),
    craft(.64, groundHeight(x + .64, z) - groundHeight(x, z), .07, .56, .23, .51, darkStone, 'stone', 'outcrop'),
  ])];
}));

export const landscapeArt = [...horizon, ...ridge, ...flats, ...routes];
