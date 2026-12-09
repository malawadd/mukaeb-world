import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import type { Tile } from '../../free-roam/renderers/groundArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Point, Position } from '../../free-roam/sim/types';
import type { SurfaceArt } from '../renderers/surfaceArt';
import { beam, rock } from './orchardArtKit';
import { flat, marshGroup, marshLilies, marshPigments as p, marshReeds } from './marshArtKit';

export type MarshArtBounds = Point;
export type MarshArtPool = { halfWidth: number; near: number; far: number };
export type MarshArtReef = { left: number; right: number; near: number; far: number };
export const marshWaterLevel = -.078;

function groundTiles(bounds: MarshArtBounds, { halfWidth, near, far }: MarshArtPool) {
  const split = (max: number, extra: number[]) => [-max, ...new Set([...extra,
    ...Array.from({ length: 20 }, (_, i) => (i - 9.5) * (max / 10.25))])].sort((a, b) => a - b).concat(max);
  const xs = split(bounds.x, [-halfWidth, halfWidth]), zs = split(bounds.z, [near, far]), tiles: Tile[] = [];
  for (let i = 1; i < zs.length; i++) for (let j = 1; j < xs.length; j++) {
    const west = xs[j - 1], east = xs[j], north = zs[i - 1], south = zs[i];
    const x = (west + east) * .5, z = (north + south) * .5;
    const pool = Math.abs(x) < halfWidth && z > far && z < near;
    const processional = Math.abs(x) < 5.21 && !pool, bank = Math.abs(x) > halfWidth && Math.abs(x) < halfWidth + 2.20;
    const tone = pool ? p.peat : processional ? (i + j) % 4 === 1 ? p.glaze : p.limewash : bank ? p.oyster : p.chalk;
    const y = pool ? -.35 : 0, color = shade(tone, .91 + hash(i, j, 57) * .198);
    tiles.push({ corners: [{ x: west, y, z: north }, { x: west, y, z: south },
      { x: east, y, z: south }, { x: east, y, z: north }], color });
  }
  return tiles;
}

function wetSurface({ halfWidth, near, far }: MarshArtPool): SurfaceArt {
  const faceColors: number[] = [], vertices: Position[] = [], indices: number[] = [];
  const columns = 14, rows = 15;
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= columns; j++) {
    const x = -halfWidth + (j / columns) * halfWidth * 2, z = far + (i / rows) * (near - far);
    const dx = j > 0 && j < columns ? (hash(i, j, 143) - .5) * .46 : 0;
    const dz = i > 0 && i < rows ? (hash(i, j, 166) - .5) * .45 : 0;
    vertices.push({ x: x + dx, z: z + dz, y: marshWaterLevel });
  }
  for (let i = 0; i < rows; i++) for (let j = 0; j < columns; j++) {
    const a = i * (columns + 1) + j, b = a + 1, c = a + columns + 1, d = c + 1;
    indices.push(a, c, d, a, d, b);
    const channelDepth = Math.min(j, columns - 1 - j);
    const tone = shade(p.water, .80 + Math.min(1, channelDepth / 5) * .23);
    const dye = .966 + hash(j, i, 61) * .105;
    faceColors.push(shade(tone, dye), shade(tone, dye * (.976 + hash(j, i, 962) * .049)));
  }
  return { id: 'marsh-water-mosaic', vertices, indices, faceColors, finish: 'water', ground: true, doubleSided: true, castShadow: false };
}

function shoreline({ halfWidth, near, far }: MarshArtPool): PropGroup[] {
  const shore: PropGroup[] = [];
  for (const side of [-1, 1]) {
    const x = side * (halfWidth + .29);
    for (let i = 0; i < 13; i++) {
      const z = far + (i + .5) / 13 * (near - far), sz = (near - far) / 13;
      const at = { x, y: -.26, z }, offset = (hash(i, side, 142) - .5) * .27;
      const boxes = [craft(x, -.63, z, 1.18, .61, sz + .15, p.peat, 'stone', 'dressed'),
        craft(x + offset, -.264, z, 1.44, .248, sz * .967, shade(p.chalk, .86 + hash(i, side, 55) * .25), 'brick', 'dressed'),
        craft(x + side * .37, .031, z, .22, .060, sz * .945, i % 3 ? p.teal : p.gold, 'tile', 'dressed')];
      const window = i % 3 !== 0;
      if (window) boxes.push(...marshReeds({ x: x - side * (1.41 + offset), y: -.12, z: z + offset * 4.31 },
        .89 + hash(i, side, 512) * 1.04, i * 26 + side, i % 4 === 1));
      if (i % 2 === 1) boxes.push(...marshLilies({ x: x - side * 2.82, z: z - offset, y: marshWaterLevel + .025 }, i * 12 + side, i % 3 !== 2));
      shore.push(marshGroup(`pale-wash-wall-${side}-${i}`, at, boxes));
    }
  }
  for (const z of [near, far]) {
    const at = { x: 0, y: -.34, z }, boxes: CubeArt[] = [];
    for (let i = 0; i < 12; i++) {
      const x = (i - 5.5) * 2.06;
      if (Math.abs(x) < 2.91) continue;
      boxes.push(craft(x, -.46, z, 2.16, .46, 1.86, shade(p.chalk, .90 + hash(i, z, 195) * .14), 'brick', 'dressed'),
        craft(x, .016, z, 1.63, .057, .103, i % 2 ? p.glaze : p.gold, 'tile', 'dressed'));
    }
    shore.push(marshGroup(`split-apron-pavers-${z}`, at, boxes));
  }
  return shore;
}

function outerWalls(bounds: MarshArtBounds) {
  const art: PropGroup[] = [];
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 8; i++) {
      const x = sign * (bounds.x + 1.06), z = -bounds.z + 2.09 + i * 5.28;
      const at = { x, y: -.18, z }, tall = 8.15 + hash(i, sign, 511) * 7.42;
      const cliffTint = i % 3 === 0 ? 0xad7a61 : 0xc18b6b;
      const boxes = rock(x + sign * 1.94, -.61, z, 5.69, tall, 6.58, cliffTint, i * 26 + sign);
      const corner = x - sign * .81;
      boxes.push(craft(corner, -.140, z, 1.61, 1.48, 5.49, p.chalk, 'brick', 'dressed'),
        craft(corner, 1.31, z, 1.78, .23, 5.50, p.teal, 'tile', 'dressed'),
        craft(corner, 1.55, z, 1.70, .14, 5.41, p.limewash, 'stone', 'dressed'));
      if (i % 3 !== 1) boxes.push(craft(corner + sign * 1.08, 4.58 + i * .17, z, 1.9, .31, 5.62,
        0xd9af85, 'stone', 'dressed'), craft(corner + sign * 1.13, 4.88 + i * .17, z, 1.59, .41, 4.86,
        p.mud, 'stone', 'outcrop'));
      for (let k = 0; k < 3; k++) {
        const island = { x: x + sign * (.09 + hash(i, k, 541) * .80), y: 1.58, z: z + (k - 1) * 1.29 };
        boxes.push(...marshReeds(island, 1.37 + hash(k, i, 185) * .63, sign * 738 + i * 33 + k, i % 2 === 0));
      }
      art.push({ ...marshGroup(`reed-wash-retaining-wall-${sign}-${i}`, { ...at, y: 1.08 }, boxes),
        cutaway: { width: 41, depth: 39, bottom: 13.27 } });
    }
  }
  for (let i = 0; i < 10; i++) {
    const x = (i - 4.5) * 4.3, z = -bounds.z - 2.39, at = { x, y: .10, z };
    const skyline = i > 2 && i < 7 ? 6.5 : 9.6;
    const backdrop = rock(x, -.42, z - .99, 5.91, skyline + hash(i, 31, 73) * 4.2, 5.69, p.sand, 630 + i);
    backdrop.push(craft(x, -.16, z, 4.66, 2.93 + i % 2 * .73, 1.96, p.chalk, 'brick', 'dressed'),
      craft(x, 1.39, z + .52, 4.63, .21, .94, p.glaze, 'tile', 'dressed'));
    art.push(marshGroup(`flood-retreat-ridge-${i}`, { ...at, y: 2.61 }, backdrop));
  }
  return art;
}

function shellCulvert(at: Position, width: number, depth: number) {
  const boxes = [-1, 1].flatMap(sign => [craft(at.x + width * .51 * sign, -.06, at.z, .25, .48, depth + .19,
    p.teal, 'tile', 'dressed'), craft(at.x + width * .51 * sign, .38, at.z, .36, .117, depth + .26,
    p.limewash, 'stone', 'dressed')]);
  for (let i = 0; i < 3; i++) boxes.push(craft(at.x, .52 + i % 2 * .09, at.z + (i - 1) * depth * .40,
    width + .31, .145, .22, p.glaze, 'tile', 'dressed'));
  return boxes;
}

export function marshReefArt(reefs: readonly MarshArtReef[], feedingPocket: Position) {
  return reefs.map(({ left, right, near, far }, index) => {
    const z = (near + far) * .5, d = near - far, middle = (left + right) * .5;
    const at = { x: middle, y: .03, z }, boxes: CubeArt[] = [];
    const culvert = right > 12.5 ? 11.63 : left < -12.5 ? -11.63 : null;
    const pocket = feedingPocket.x > left && feedingPocket.x < right && feedingPocket.z > far && feedingPocket.z < near;
    const openings = [
      ...(culvert === null ? [] : [{ left: culvert - .72, right: culvert + .72 }]),
      ...(pocket ? [{ left: feedingPocket.x - 1.34, right: feedingPocket.x + 1.34 }] : []),
    ].sort((a, b) => a.left - b.left);
    const segments = [...openings, { left: right, right }].map((edge, i) => [openings[i - 1]?.right ?? left, edge.left]);
    for (const [a, b] of segments) {
      if (b <= a) continue;
      const w = b - a, center = (a + b) * .5;
      boxes.push(craft(center, -.32, z, w, .38, d, p.mud, 'stone', 'dressed'),
        craft(center, .035, z, w, .144, d - .10, p.oyster, 'stone', 'dressed'),
        beam({ x: a, y: .122, z: near - .11 }, { x: b, y: .122, z: near - .11 }, .22, .069, p.flax, 'tile'));
      const count = Math.max(1, Math.round(w / 1.41));
      for (let i = 0; i < count; i++) {
        const x = a + (i + .5) / count * w, shift = (hash(i, index, 144) - .5) * .31;
        const pos = { x: x + shift, y: .178, z: z + shift * .65 };
        boxes.push(...marshReeds({ ...pos, z: pos.z - d * .21 }, .53 + hash(index, i, 37) * .83, i * 13 + index, i % 3 !== 1),
          craft(pos.x - .35, .12, pos.z, .513, .18, .45, p.peat, 'stone', 'outcrop'));
      }
    }
    if (pocket) for (const edge of [far + .11, near - .13]) {
      boxes.push(craft(feedingPocket.x, -.203, edge, 2.73, .28, .23, p.oyster, 'brick', 'dressed'),
        craft(feedingPocket.x, .067, edge, 2.51, .061, .164, p.flax, 'tile', 'dressed'));
    }
    if (culvert !== null) boxes.push(...shellCulvert(flat({ x: culvert, z }, 0), 1.49, d));
    return marshGroup(`reef-filter-bed-${index}`, at, boxes);
  });
}

export function marshReserve(bounds: MarshArtBounds, pool: MarshArtPool, reefs: readonly MarshArtReef[], feedingPocket: Position) {
  return { tiles: groundTiles(bounds, pool), art: [...outerWalls(bounds), ...shoreline(pool), ...marshReefArt(reefs, feedingPocket)],
    surfaces: [wetSurface(pool)], interior: { background: 0xd6bba4, fill: 0xe5efdf, sun: 0xffce8d, tint: 0xeadcbc } };
}
