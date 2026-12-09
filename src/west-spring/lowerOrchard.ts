import { hash, shade, type CubeArt } from '../free-roam/renderers/cubeArt';
import { craft, pottery, type PropGroup } from '../free-roam/renderers/storybookKit';
import type { Monument, Position } from '../free-roam/sim/types';
import { citrusSurface, flowerSpray, palmSurface, plantMesh, rosette, shrubby } from './foliage';
import type { SurfaceArt } from './renderers/surfaceArt';
import { springHeightAt } from './terrain';

const terracotta = 0xb16d49, stone = 0xe3ad78, clay = 0xc38253;
const timber = 0x77543b, jade = 0x467d6f, linen = 0xf0d395;
const art: PropGroup[] = [], surfaces: SurfaceArt[] = [], solids: Monument[] = [];

function obstacle(id: string, x: number, y: number, z: number, w: number, h: number, d: number) {
  solids.push({ id, x, y, z, w, h, d, color: clay, kind: 'wall' });
}

function stand(id: string, x: number, z: number, face: -1 | 1) {
  const y = springHeightAt(x, z), w = 7.05, half = 1.83, canopyHeight = 3.34;
  const cloth = face > 0 ? jade : terracotta, boxes: CubeArt[] = [], roof: CubeArt[] = [];
  for (let col = 0; col < 7; col++) for (let row = 0; row < 4; row++) {
    const px = x + (col - 3) * .97, pz = z + (row - 1.5) * .84;
    boxes.push(craft(px, y + .024, pz, .945, .043, .818,
      (col + row) % 5 === 0 ? cloth : shade(stone, .91 + hash(col, row, 27) * .12), 'stone', 'dressed'));
  }
  for (const side of [-1, 1]) {
    const px = x + side * (w * .5 - .28);
    for (const dz of [-half, half]) {
      const pz = z + dz;
      boxes.push(craft(px, y, pz, .50, .39, .48, stone, 'brick', 'dressed'),
        craft(px, y + .32, pz, .26, canopyHeight, .26, timber, 'timber'),
        craft(px, y + 2.94, pz, .34, .16, .34, clay, 'tile'));
      obstacle(id + '-post-' + side + '-' + dz, px, y, pz, .50, canopyHeight, .48);
    }
    roof.push(craft(px, y + canopyHeight, z, .19, .22, 4.07, timber, 'timber'));
  }
  for (const dz of [-half, half]) roof.push(craft(x, y + canopyHeight, z + dz, w + .28, .22, .22, timber, 'timber'));
  for (let col = 0; col < 12; col++) {
    const px = x + (col - 5.5) * .61;
    for (let row = 0; row < 4; row++) {
      const dz = (row - 1.5) * 1.01;
      const drop = .24 * (1 - Math.abs(dz) * .56);
      roof.push(craft(px, y + canopyHeight + .06 - drop, z + dz, .613, .075, 1.02,
        col % 4 === 1 || col % 4 === 2 ? cloth : linen, 'cloth'));
    }
  }
  obstacle(id + '-canopy', x, y + canopyHeight - .15, z, w + .25, .38, 3.98);
  const table = z - face * .64;
  boxes.push(craft(x, y, table, 2.38, .84, .88, clay, 'brick', 'dressed'),
    craft(x, y + .78, table, 2.62, .13, 1.05, timber, 'timber', 'dressed'));
  obstacle(id + '-bench', x, y, table, 2.45, .91, .98);
  for (let i = 0; i < 4; i++) {
    const px = x + (i - 1.5) * .56;
    boxes.push(craft(px, y + .91, table, .47, .16, .50, clay, 'timber', 'dressed'),
      craft(px, y + 1.035, table, .33, .09, .39, i % 2 ? jade : 0x899c47, 'cloth', 'dressed'));
  }
  for (const dx of [-2.56, 2.58]) boxes.push(...pottery(x + dx, y, table - face * .26, .67, cloth));
  art.push({ id, x, y: y + .78, z, boxes },
    { id: id + '-roof', x, y: y + canopyHeight, z, boxes: roof, roof: true,
      cutaway: { width: w + .25, depth: 4.05, bottom: y + canopyHeight - .28 } });
}

type GrovePlant = 'palm' | 'citrus' | 'flowers';

function plantedEdge(index: number, x: number, z: number, w: number, d: number, kind: GrovePlant) {
  const id = 'spring-lower-orchard-bed-' + index, y = springHeightAt(x, z);
  const floor = y - .06, rim = y + .48;
  art.push({ id, x, y: rim, z, boxes: [
    craft(x, floor, z, w, .45, d, clay, 'brick', 'dressed'),
    craft(x, y + .33, z, w + .12, .14, d + .12, stone, 'stone', 'dressed'),
    craft(x, rim - .04, z, w - .29, .045, d - .31, 0x735b3e, 'stone', 'dressed'),
  ] });
  obstacle(id, x, floor, z, w, rim - floor, d);
  if (kind !== 'flowers') {
    const tree = { id: id + (kind === 'palm' ? '-palm' : '-fruit'), x, y: rim - .03, z,
      h: kind === 'palm' ? 7.15 + index % 3 * .63 : 3.80 + index % 3 * .43 };
    surfaces.push(kind === 'palm' ? palmSurface(tree, index + 79) : citrusSurface(tree, index + 89));
    obstacle(tree.id, x, tree.y, z, .45, tree.h - .52, .45);
  }
  const mesh = plantMesh(id + '-plants');
  const center: Position = { x, y: rim - .03, z };
  for (let row = 0; row < 3; row++) {
    const seed = index * 31 + row * 11;
    const point = { ...center, x: x + (hash(index, row, 9) - .5) * w * .30, z: z + (row - 1) * d * .28 };
    if (kind === 'flowers') {
      shrubby(mesh, point, w * .61, d * .43, .58 + hash(seed, 5) * .20, seed);
      flowerSpray(mesh, { ...point, y: point.y + .38 }, w * .56, .43, seed);
    } else {
      mesh.pod({ ...point, y: point.y + .19 }, { x: w * .30, y: .29, z: d * .18 }, 5, 0x6a8d46, seed, false);
      rosette(mesh, { ...point, y: point.y + .23 }, w * .54, .27, seed, true);
    }
  }
  surfaces.push(mesh.finish({ ...center, y: rim + .22 }, false));
}

stand('spring-nahla-cuttings-shelter', 45.25, 21.15, 1);
stand('spring-omar-bundling-shelter', 47.45, 33.33, -1);

const gardenRows: readonly [number, number, number, number, GrovePlant][] = [
  [39.45, 20.28, 2.58, 2.83, 'citrus'], [40.27, 22.45, 2.95, 1.69, 'flowers'],
  [51.28, 19.42, 2.78, 2.43, 'palm'], [52.18, 22.35, 2.31, 1.98, 'flowers'],
  [39.53, 31.77, 3.07, 3.30, 'palm'], [41.38, 34.89, 3.25, 2.67, 'citrus'],
  [42.02, 30.78, 2.52, 1.91, 'flowers'], [52.13, 32.71, 2.85, 3.43, 'citrus'],
];
gardenRows.forEach(([x, z, w, d, kind], index) => plantedEdge(index, x, z, w, d, kind));

export const eastOrchardArt: readonly PropGroup[] = art;
export const eastOrchardSurfaces: readonly SurfaceArt[] = surfaces;
export const eastOrchardSolids: readonly Monument[] = solids;
