import { hash, shade, type CubeArt } from '../free-roam/renderers/cubeArt';
import type { Position } from '../free-roam/sim/types';
import { plantMesh } from './foliage';
import { reedmereChannel, reedmereCrossings, reedmereWetReaches } from './reedmereLayout';
import type { SurfaceArt } from './renderers/surfaceArt';
import { joinArchitecture } from './stonework/domestic';
import { piece, solid, type Architecture, type GroundHeight, type PropGroup } from './stonework/masonry';

const { x: middle, width } = reedmereChannel;
const jade = 0x337974, brightJade = 0x63a59b, sandstone = 0xc79368;
const linen = 0xdabb87, timber = 0x936241, dark = 0x644a37;

function waterHeight(ground: GroundHeight, z: number) {
  return Math.max(-.40, ground(middle, z) + .042);
}

function waterRibbon(id: string, from: number, to: number, ground: GroundHeight): SurfaceArt {
  const vertices: Position[] = [], indices: number[] = [], faceColors: number[] = [];
  const edges = [-1, -.75, -.23, .31, .76, 1];
  const colors = [0x82b6a0, 0x4fa994, 0x338b89, 0x49a193, 0x75b9a5];
  const rows = Math.ceil((to - from) / .70);
  for (let row = 0; row <= rows; row++) for (const [col, edge] of edges.entries()) {
    const z = from + row * (to - from) / rows;
    const ripple = .07 * Math.cos(row * .78 + col * .92) * (1 - Math.abs(edge));
    vertices.push({ x: middle + (edge + ripple) * width / 2, y: waterHeight(ground, z) + .003 * Math.cos(row + col), z });
    if (!row || !col) continue;
    const c = vertices.length - 1, a = c - edges.length - 1, b = a + 1, d = c - 1;
    indices.push(a, c, b, a, d, c);
    const color = shade(colors[col - 1], .97 + .10 * hash(row, col, 53));
    faceColors.push(color, shade(color, .97 + .055 * hash(col, row, 76)));
  }
  const z = (from + to) * .5;
  return { id: `spring-reedmere-${id}-water`, vertices, indices, faceColors, finish: 'water', castShadow: false,
    sortAt: { x: middle, z, y: waterHeight(ground, z) } };
}

function bank(id: string, side: -1 | 1, from: number, to: number, ground: GroundHeight): Architecture {
  const x = middle + side * (width / 2 + .12), z = (from + to) / 2;
  const count = Math.ceil((to - from) / 1.43), span = (to - from) / count;
  const boxes: CubeArt[] = [];
  for (let i = 0; i < count; i++) {
    const pz = from + (i + .5) * span, edge = ground(x + side * .76, pz);
    const footing = Math.min(ground(middle, pz) - .03, edge - .38);
    const color = shade(sandstone, .89 + hash(i, side, from) * .18);
    boxes.push(piece(x, footing, pz, .53, edge + .28 - footing, span - .026, color, 'brick'),
      piece(x, edge + .235, pz, .63, .12, span - .012, shade(linen, .93 + hash(i, from, 31) * .15), 'stone', 'dressed'),
      piece(x - side * .269, edge + .046, pz, .041, .105, span - .04, i % 4 === 1 ? brightJade : jade, 'tile'));
  }
  const y = ground(x, z);
  const wall = piece(x, Math.min(-.99, y - 1.04), z, .50, Math.max(.38, y + 1.28), to - from, sandstone, 'brick');
  return { art: [{ id: `spring-reedmere-${id}-masonry`, x, y, z, boxes }], solids: [solid(`reedmere-${id}`, wall)] };
}

function reedBridge({ id, z, width: wide }: typeof reedmereCrossings[number], ground: GroundHeight): Architecture {
  const y = ground(middle, z), span = width + 2.05;
  const boards = Math.ceil(span / .32), boxes: CubeArt[] = [];
  for (let i = 0; i < boards; i++) {
    const x = middle + (i + .5) * span / boards - span / 2;
    boxes.push(piece(x, y + .025, z, span / boards - .016, .105, wide, shade(timber, .90 + hash(i, 335) * .22), 'timber', 'dressed'));
    if (i % 3 === 0) for (const side of [-1, 1]) {
      boxes.push(piece(x, y + .134, z + side * (wide / 2 - .37), .055, .02, .056, 0x4a5147, 'tile'));
    }
  }
  for (const side of [-1, 1]) {
    const pz = z + side * (wide / 2 - .13);
    boxes.push(piece(middle, y + .78, pz, span + .1, .15, .20, dark, 'timber', 'dressed'),
      piece(middle, y + .27, pz, span, .18, .14, jade, 'timber'));
    for (const shift of [-2.67, -1.39, 0, 1.39, 2.67]) {
      const x = middle + shift;
      boxes.push(piece(x, y, pz, .25, .92, .22, timber, 'timber'),
        piece(x, y + .87, pz, .33, .12, .29, linen, 'timber', 'dressed'));
    }
  }
  const rails = [-1, 1].map((side, index) => solid(`reedmere-${id}-bridge-rail-${index}`,
    piece(middle, y - .14, z + side * (wide / 2 - .13), span, 1.06, .22, timber, 'timber')));
  return { art: [{ id: `spring-reedmere-${id}-bridge`, x: middle, y, z, boxes }], solids: rails };
}

function wheel(ground: GroundHeight): SurfaceArt {
  const x = -66.8, z = 48.8, y = ground(x - .6, z) + 2.32, radius = 2.24;
  const mesh = plantMesh('spring-reedmere-fulling-wheel');
  const point = (angle: number, distance: number, depth = 0): Position => ({
    x: x + depth, y: y + Math.sin(angle) * distance, z: z + Math.cos(angle) * distance,
  });
  const segments = 18;
  for (let i = 0; i < segments; i++) {
    const a = Math.PI * 2 * i / segments, b = Math.PI * 2 * (i + 1) / segments;
    for (const face of [-.19, .19]) {
      const [from, to, innerA, innerB] = [point(a, radius, face), point(b, radius, face), point(a, radius - .25, face), point(b, radius - .25, face)];
      mesh.triangles([[from, to, innerA], [to, innerB, innerA]], shade(face > 0 ? timber : dark, .92 + hash(i, 72) * .19));
    }
    const at = point(a, radius), outer = point(b, radius);
    mesh.triangles([[{ ...at, x: x - .26 }, { ...at, x: x + .34 }, { ...outer, x: x + .34 }],
      [{ ...at, x: x - .26 }, { ...outer, x: x + .34 }, { ...outer, x: x - .26 }]], i % 2 ? timber : dark);
    if (i % 3 === 0) {
      const end = point(a, radius - .20, .20), base = point(a, .21, .20);
      mesh.stem([{ ...base, radius: .093 }, { ...end, radius: .11 }], 4, timber, i);
      const paddle = point(a, radius + .056, .19);
      mesh.stem([{ ...paddle, x: x - .38, radius: .107 }, { ...paddle, x: x + .42, radius: .107 }], 4, dark, i);
    }
  }
  mesh.stem([{ x: x - .66, y, z, radius: .22 }, { x: x + .44, y, z, radius: .20 }], 6, 0x9a724c, 7);
  return mesh.finish({ x, y, z });
}

function wheelFeed(ground: GroundHeight) {
  const x = -66.44, z = 46.96, base = ground(-68, z), high = base + 2.69, low = waterHeight(ground, z + .22);
  const vertices: Position[] = [], indices: number[] = [], faceColors: number[] = [];
  const rows = 12, cols = 7;
  for (let row = 0; row <= rows; row++) for (let col = 0; col <= cols; col++) {
    const drop = row / rows, cross = col / cols - .5;
    vertices.push({ x: x + .60 * drop ** 2 + (hash(col, row, 17) - .5) * .055, y: high - (high - low) * drop,
      z: z + cross * (.73 + .23 * drop ** 2) + .11 * drop });
    if (!row || !col) continue;
    const c = vertices.length - 1, b = c - cols - 1, a = b - 1, d = c - 1;
    indices.push(a, b, c, a, c, d);
    const color = col % 3 === 1 || row >= rows - 1 ? 0xa4d7bd : 0x65b7aa;
    faceColors.push(color, shade(color, .93 + .16 * hash(col, row, 76)));
  }
  const water: SurfaceArt = { id: 'spring-reedmere-wheel-fall', vertices, indices, faceColors, finish: 'water',
    doubleSided: true, castShadow: false, sortAt: { x, z, y: (low + high) * .5 } };
  const chute: CubeArt[] = [piece(x - 1.31, high - .12, z, 2.70, .132, .94, timber, 'timber', 'dressed'),
    piece(x - 1.26, high + .012, z, 2.60, .037, .71, 0x74baad, 'water')];
  for (const side of [-1, 1]) {
    chute.push(piece(x - 1.31, high, z + side * .45, 2.72, .13, .16, dark, 'timber'),
      { ...piece(x - 2.13, base + .92, z + side * .54, 1.03, .22, .22, timber, 'timber'), riseX: .92 });
  }
  return { water, chute };
}

export function buildReedmereCanal(ground: GroundHeight) {
  const feed = wheelFeed(ground);
  const canal: Architecture[] = [], surfaces: SurfaceArt[] = [wheel(ground), feed.water];
  for (const [index, { from, to }] of reedmereWetReaches.entries()) {
    surfaces.push(waterRibbon(`reach-${index}`, from, to, ground));
    for (const side of [-1, 1] as const) canal.push(bank(`reach-${index}-${side}`, side, from, to, ground));
    const z = (from + to) / 2;
    canal.push({ art: [], solids: [solid(`reedmere-water-${index}`, piece(middle, -1.34, z, width - .04, 1.64, to - from, jade, 'tile'))] });
  }
  const x = -67.56, z = 48.8, y = ground(x, z);
  const stand = piece(x, y - .09, z, .79, 2.98, 1.28, sandstone, 'brick', 'dressed');
  canal.push({ art: [{ id: 'spring-reedmere-wheel-abutment', x, y, z, boxes: [stand, ...feed.chute,
    piece(x, y + 2.24, z, .87, .23, 1.39, jade, 'tile'), piece(x, y + 2.87, z, .99, .17, 1.52, linen, 'stone', 'dressed')] }],
  solids: [solid('reedmere-wheel-abutment', stand)] });
  return { ...joinArchitecture([...canal, ...reedmereCrossings.map(crossing => reedBridge(crossing, ground))]), surfaces };
}

export function reedmereCurrent(tick: number, reducedMotion: boolean, ground: GroundHeight): readonly PropGroup[] {
  const time = reducedMotion ? 0 : tick / 60;
  return reedmereWetReaches.map(({ from, to }, index) => {
    const z = (from + to) / 2;
    return { id: `spring-reedmere-current-${index}`, x: middle, y: waterHeight(ground, z), z,
      boxes: Array.from({ length: Math.ceil((to - from) * .64) }, (_, lane) => {
        const progress = (hash(lane, index, 78) + time * .093) % 1;
        const pz = from + .26 + progress * Math.max(.1, to - from - .52);
        const x = middle + (hash(lane, index, 19) - .5) * 2.52;
        return piece(x, waterHeight(ground, pz) + .013, pz, .11 + hash(lane, 68) * .31, .01, .15 + .5 * hash(index, lane, 39),
          lane % 3 ? 0x73bdb0 : 0xb6d3b4, 'water', 'dressed', .22);
      }) };
  });
}
