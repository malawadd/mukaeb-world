import { loadCellKey, type LoadBlock } from '../performance/load';
import { ROADS } from '../sim/layout';
import { BASIN_HALF, CHUNK_SIZE, CISTERN_HALF_DEPTH, CISTERN_HALF_WIDTH, clamp, groundHeight, nearestSegment } from '../sim/terrain';
import type { Point, Position, Road } from '../sim/types';
import { blendColor, terrainColor } from './artPalette';
import { box, hash, palette, shade, type CubeArt } from './cubeArt';

export type Tile = { corners: [Position, Position, Position, Position]; color: number };
export type Cell = Point & { column: number; row: number; key: string };
type Segment = { start: Point; end: Point; width: number; kind: Road['kind'] };
type GroundPage = { x: number; z: number; tiles: readonly Tile[]; base: readonly CubeArt[] };

const halfCells = BASIN_HALF / CHUNK_SIZE;
const roadsByCell = new Map<string, Segment[]>();
const roadColors = { wagon: 0xd6ac80, canyon: 0xc49372, ridge: 0xdac29a };
const pageWidth = CHUNK_SIZE * 4;

export const basinCells: readonly Cell[] = Array.from({ length: halfCells * 2 }, (_, rowIndex) => {
  const row = rowIndex - halfCells;
  return Array.from({ length: halfCells * 2 }, (_, columnIndex) => {
    const column = columnIndex - halfCells;
    return { column, row, x: (column + .5) * CHUNK_SIZE, z: (row + .5) * CHUNK_SIZE, key: loadCellKey(column, row) };
  });
}).flat();

for (const road of ROADS) {
  for (let index = 1; index < road.points.length; index++) {
    const start = road.points[index - 1], end = road.points[index];
    if (start.x === end.x && start.z === end.z) continue;
    const margin = road.width * .5 + 1.25;
    const first = Math.floor((Math.min(start.x, end.x) - margin) / CHUNK_SIZE);
    const last = Math.floor((Math.max(start.x, end.x) + margin) / CHUNK_SIZE);
    const back = Math.floor((Math.min(start.z, end.z) - margin) / CHUNK_SIZE);
    const front = Math.floor((Math.max(start.z, end.z) + margin) / CHUNK_SIZE);
    for (let row = back; row <= front; row++) for (let column = first; column <= last; column++) {
      const key = loadCellKey(column, row);
      const segments = roadsByCell.get(key) ?? [];
      if (!segments.length) roadsByCell.set(key, segments);
      segments.push({ start, end, width: road.width, kind: road.kind });
    }
  }
}

export function groundColor(cell: Cell, x: number, z: number, y: number) {
  const base = terrainColor(x, z, y);
  let roadColor = base;
  let weight = 0;
  for (const road of roadsByCell.get(cell.key) ?? []) {
    const distance = nearestSegment(x, z, road.start, road.end).distance;
    const blend = clamp((road.width * .5 + .85 - distance) / 1.22, 0, 1);
    if (blend > weight) {
      roadColor = roadColors[road.kind];
      weight = blend;
    }
  }
  return blendColor(base, roadColor, .63 * weight);
}

export function groundTiles(cell: Cell): Tile[] {
  // The terrain stays the same as the camera moves. Only the small surface detail streams.
  const step = roadsByCell.has(cell.key) || groundHeight(cell.x, cell.z) > 2 ? 2 : 4;
  const result: Tile[] = [];
  const left = cell.column * CHUNK_SIZE, back = cell.row * CHUNK_SIZE;
  const right = left + CHUNK_SIZE, front = back + CHUNK_SIZE;
  const at = (x: number, z: number): Position => ({ x, y: groundHeight(x, z), z });
  function patch(x: number, z: number, size: number, sample: typeof at) {
    const corners = [sample(x, z), sample(x, z + size), sample(x + size, z + size), sample(x + size, z)] satisfies Tile['corners'];
    const y = corners.reduce((sum, point) => sum + point.y, 0) * .25;
    result.push({ corners, color: groundColor(cell, x + size * .5, z + size * .5, y) });
  }
  for (let z = back; z < front; z += step) for (let x = left; x < right; x += step) {
    const boundary = x === left || z === back || x + step === right || z + step === front;
    if (step === 2 || !boundary) {
      patch(x, z, step, at);
      continue;
    }
    const stitch = (px: number, pz: number): Position => {
      if (px === left || pz === back || px === right || pz === front) return at(px, pz);
      if (px === x + 2 && pz !== z + 2) return { x: px, z: pz, y: (groundHeight(x, pz) + groundHeight(x + step, pz)) * .5 };
      if (pz === z + 2 && px !== x + 2) return { x: px, z: pz, y: (groundHeight(px, z) + groundHeight(px, z + step)) * .5 };
      return at(px, pz);
    };
    for (const dz of [0, 2]) for (const dx of [0, 2]) patch(x + dx, z + dz, 2, stitch);
  }
  return result;
}

function flatTile(x: number, z: number, w: number, d: number, y: number, color: number): Tile {
  return { corners: [{ x, y, z }, { x, y, z: z + d }, { x: x + w, y, z: z + d }, { x: x + w, y, z }], color };
}

export function cisternFloor(): Tile[] {
  const tiles: Tile[] = [];
  for (let z = -CISTERN_HALF_DEPTH; z < CISTERN_HALF_DEPTH; z += 2) {
    for (let x = -CISTERN_HALF_WIDTH; x < CISTERN_HALF_WIDTH; x += 2) {
      const aisle = Math.abs(x + 1) <= 2;
      const color = shade(aisle ? 0x9a775a : z > 0 ? 0x836754 : 0x6d695c, .94 + hash(x, z, 956) * .10);
      tiles.push(flatTile(x, z, 2, 2, 0, color));
    }
  }
  return tiles;
}

export function cellDecoration(cell: Cell, stress: readonly LoadBlock[], fine: boolean) {
  const art: CubeArt[] = [];
  const left = cell.column * CHUNK_SIZE, back = cell.row * CHUNK_SIZE;
  const settlement = Math.abs(left + 8) < 35 && Math.abs(back - 6) < 32;
  for (let n = fine ? 3 : 0; n < (fine ? 10 : 3); n++) {
    const x = left + hash(cell.column, cell.row, n * 7 + 1) * CHUNK_SIZE;
    const z = back + hash(cell.column, cell.row, n * 7 + 2) * CHUNK_SIZE;
    const y = groundHeight(x, z);
    if (groundColor(cell, x, z, y) !== terrainColor(x, z, y)) continue;
    const size = .14 + hash(cell.column, cell.row, n * 7 + 3) ** 2 * (settlement ? .55 : 1.2);
    const plant = y < 3 && n === 2 && hash(cell.column, cell.row, n * 7 + 4) > .44;
    art.push(box(x, y - .034, z, size, size * (plant ? .70 : .36), size * .82, plant ? palette.moss : shade(palette.shale, 1.23)));
    if (plant) art.push(box(x + size * .16, y + size * .48, z, size * .48, size * .52, size * .47, 0x879268));
  }
  for (const part of stress) art.push({ ...part, y: groundHeight(part.x, part.z) });
  return art;
}

let resident: readonly GroundPage[] | undefined;

export function groundPages(): readonly GroundPage[] {
  if (resident) return resident;
  const grouped = new Map<string, { x: number; z: number; tiles: Tile[]; base: CubeArt[] }>();
  for (const cell of basinCells) {
    const x = (Math.floor(cell.x / pageWidth) + .5) * pageWidth;
    const z = (Math.floor(cell.z / pageWidth) + .5) * pageWidth;
    const key = `${x}:${z}`;
    let page = grouped.get(key);
    if (!page) {
      page = { x, z, tiles: [], base: [] };
      grouped.set(key, page);
    }
    page.tiles.push(...groundTiles(cell));
    page.base.push(...cellDecoration(cell, [], false));
  }
  resident = [...grouped.values()];
  return resident;
}

export function horizonFloor() {
  return [flatTile(-541, -541, 1082, 1082, -1.1, 0xa9826c)];
}
