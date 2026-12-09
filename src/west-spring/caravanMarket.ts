import { hash, shade, type CubeArt } from '../free-roam/renderers/cubeArt';
import { craft, type PropGroup } from '../free-roam/renderers/storybookKit';
import type { Monument, Position } from '../free-roam/sim/types';
import type { SurfaceArt } from './renderers/surfaceArt';
import { springHeightAt } from './terrain';

const plaster = 0xd39359, ochre = 0xe6ae6b, cedar = 0x6f422b, indigo = 0x29456a;
const cream = 0xeec994, jade = 0x327b7b, clay = 0xa85838;
const floor = springHeightAt(16, 39);
const market: CubeArt[] = [];
const solids: Monument[] = [];
const streetSeats: PropGroup[] = [];

function masonry(id: string, x: number, z: number, w: number, h: number, d: number, color: number, y = floor, boxes = market) {
  boxes.push(craft(x, y, z, w, h, d, color, 'brick', 'dressed'));
  solids.push({ id, x, y, z, w, h, d, color, kind: 'rock' });
}

// Full height freight portico with two bays. The street remains open along its west side.
for (const x of [9.7, 24.2]) for (const z of [33.2, 39.4, 45.6]) {
  masonry(`freight-column-${x}-${z}`, x, z, 1.06, 5.8, 1.06, plaster);
  market.push(craft(x, floor, z, 1.59, .83, 1.61, ochre, 'stone', 'dressed'),
    craft(x, floor + .79, z, 1.59, .23, 1.59, jade, 'tile', 'dressed'),
    craft(x, floor + 5.0, z, 1.49, .35, 1.49, ochre, 'stone', 'dressed'),
    craft(x, floor + 5.8, z, 1.36, .19, 1.36, jade, 'tile'));
}
for (const z of [33.2, 39.4, 45.6]) {
  market.push(craft(16.95, floor + 5.49, z, 15.45, .42, .44, cedar, 'timber'),
    craft(12.9, floor + 4.36, z, .36, .5, .33, 0xffcb66, 'lamp', 'dressed'));
}
for (const x of [9.7, 24.2]) market.push(craft(x, floor + 5.42, 39.4, .43, .55, 13.4, cedar, 'timber'));

// Recessed shutter wall and counters are on the far side of a clear aisle.
masonry('freight-store', 25.2, 39.25, 1.25, 6.2, 11.4, ochre);
for (const z of [35.1, 39.3, 43.4]) {
  market.push(craft(24.52, 3.06, z, .19, 1.58, 1.59, 0x5c3f34, 'stone'),
    craft(24.31, 3.13, z, .19, 1.29, 1.22, jade, 'timber'),
    craft(24.45, 2.96, z, .5, .18, 1.97, plaster, 'stone'));
}
for (const [z, fruit] of [[35.9, true], [42.3, false]] as const) {
  masonry(`freight-counter-${z}`, 21.55, z, 1.8, 1.05, 3.55, cedar);
  market.push(craft(21.55, 1, z, 2.03, .17, 3.75, ochre, 'timber', 'dressed'),
    craft(20.54, .52, z, .045, .53, 2.65, fruit ? indigo : jade, 'cloth'));
  for (let i = 0; i < 4; i++) {
    const pz = z + (i - 1.5) * .79;
    market.push(craft(21.53, 1.12, pz, .8, .25, .67, 0xa77841, 'timber', 'dressed'));
    for (let j = 0; j < 6; j++) market.push(craft(21.54 + (j % 2 - .5) * .23, 1.29,
      pz + (Math.floor(j / 2) - 1) * .16, .2, .15, .18,
      fruit ? [0xf2b64b, 0xe47a38, 0xda5b36][(i + j) % 3] : 0x84944b, 'stone', 'dressed'));
  }
}
for (const z of [35.1, 39.35, 43.6]) {
  for (let i = 0; i < 3; i++) market.push(craft(23.15 + i * .29, .13 + i * .54, z + i * .24,
    1.24 - i * .19, .58, 1.43 - i * .15, shade(clay, 1.15 + i * .12), 'timber', 'dressed'));
}

// A low street-side garden and drinking trough frame the gate without pinching the lane.
for (const z of [37.7, 49.4]) {
  const id = `roadside-seat-${z}`, boxes: CubeArt[] = [];
  masonry(id, -5.8, z, 2.12, .63, 4.42, ochre, floor, boxes);
  boxes.push(craft(-5.8, .63, z, 2.19, .18, 4.48, jade, 'tile', 'dressed'),
    craft(-6.26, .805, z, .94, .12, 4.08, clay, 'brick', 'dressed'),
    craft(-6.26, .912, z, .79, .022, 3.91, 0x76593f, 'stone', 'dressed'));
  streetSeats.push({ id, x: -5.8, y: .93, z, boxes });
}
masonry('caravan-trough', 6.63, 44.1, 1.85, .91, 5.4, plaster);
market.push(craft(6.63, .894, 44.1, 1.42, .074, 4.9, 0x3aaba5, 'water', 'dressed'));
for (const x of [9, 15, 21]) for (let i = 0; i < 8; i++) {
  market.push(craft(x + i * .73 - 2.55, .036, 48.6, .54, .03, .29, jade, 'tile'));
}

function canopy(bay: number): SurfaceArt {
  const vertices: Position[] = [], indices: number[] = [], faceColors: number[] = [];
  const across = 12, depth = 10;
  for (let u = 0; u <= across; u++) for (let v = 0; v <= depth; v++) {
    const a = u / across, b = v / depth;
    vertices.push({ x: 9.7 + 14.5 * a, y: floor + 5.63 - Math.sin(b * Math.PI) * (.83 + .1 * Math.sin(u * 1.65)),
      z: 33.2 + 6.2 * (bay + b) });
  }
  for (let u = 0; u < across; u++) for (let v = 0; v < depth; v++) {
    const a = u * (depth + 1) + v, c = a + depth + 2;
    indices.push(a, a + 1, c, a, c, a + depth + 1);
    const pigment = shade(Math.floor(u / 2) % 2 ? cream : indigo, .91 + .13 * hash(u, v, bay));
    faceColors.push(pigment, pigment);
  }
  return { id: `freight-woven-shade-${bay}`, vertices, indices, faceColors, doubleSided: true };
}

export const caravanMarketArt: PropGroup[] = [{ id: 'caravan-freight-market', x: 15, y: 2.4, z: 39.7, boxes: market }, ...streetSeats];
export const caravanMarketSolids: readonly Monument[] = solids;
export const caravanMarketSurfaces = [canopy(0), canopy(1)];
