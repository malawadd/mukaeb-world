import { loadCellKey, type LoadBlock } from '../performance/load';
import { ROADS } from '../sim/layout';
import { BASIN_HALF, CHUNK_SIZE, CISTERN_HALF_DEPTH, CISTERN_HALF_WIDTH, GROUND_TILE_SIZE, clamp, groundHeight, nearestSegment } from '../sim/terrain';
import type { Point, Position, Road } from '../sim/types';
import { blendColor, terrainColor } from './artPalette';
import { hash, shade, type CubeArt } from './cubeArt';
import { terrainDressing } from './terrainDressing';
import { terrainGradient } from './terrainShading';

export type Tile = { corners: [Position, Position, Position, Position]; color: number; terrainShade?: number };
export type Cell = Point & { column: number; row: number; key: string };
type Segment = { start: Point; end: Point; width: number; kind: Road['kind'] };
type GroundPage = { x: number; z: number; tiles: readonly Tile[]; base: readonly CubeArt[] };

const halfCells = BASIN_HALF / CHUNK_SIZE;
const roadsByCell = new Map<string, Segment[]>();
const roadColors = { wagon: 0xd6ac80, canyon: 0xc49372, ridge: 0xdac29a };
const pageWidth = CHUNK_SIZE * 4;
const colorRow = BASIN_HALF * 2 / GROUND_TILE_SIZE + 1;
const vertexColors = new Uint32Array(colorRow * colorRow);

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

function roadAt(cell: string, x: number, z: number) {
  let color = 0;
  let weight = 0;
  for (const road of roadsByCell.get(cell) ?? []) {
    const distance = nearestSegment(x, z, road.start, road.end).distance;
    const blend = clamp((road.width * .5 + .95 - distance) / 1.37, 0, 1);
    if (blend > weight) {
      const rut = road.kind === 'wagon' ? clamp(1 - Math.abs(distance - road.width * .225) / .92, 0, 1) * .12 : 0;
      const edge = clamp((distance - road.width * .29) / road.width, 0, .23);
      color = shade(roadColors[road.kind], 1 - rut + edge);
      weight = blend;
    }
  }
  return { color, weight };
}

function colorAt(cell: string, x: number, z: number, y: number, slope: number) {
  const base = terrainColor(x, z, y, slope);
  const road = roadAt(cell, x, z);
  return blendColor(base, road.color, .68 * road.weight);
}

export function groundColor(cell: Cell, x: number, z: number, y: number, slope = 0) {
  return colorAt(cell.key, x, z, y, slope);
}

export function terrainVertexColor(x: number, z: number) {
  const index = (z + BASIN_HALF) / GROUND_TILE_SIZE * colorRow + (x + BASIN_HALF) / GROUND_TILE_SIZE;
  if (!vertexColors[index]) {
    const column = Math.min(halfCells - 1, Math.floor(x / CHUNK_SIZE));
    const row = Math.min(halfCells - 1, Math.floor(z / CHUNK_SIZE));
    const gradient = terrainGradient(x, z);
    vertexColors[index] = colorAt(loadCellKey(column, row), x, z, groundHeight(x, z), Math.hypot(gradient.x, gradient.z));
  }
  return vertexColors[index];
}

export function groundTiles(cell: Cell): Tile[] {
  // The terrain stays the same as the camera moves. Only the small surface detail streams.
  const step = GROUND_TILE_SIZE;
  const result: Tile[] = [];
  const left = cell.column * CHUNK_SIZE, back = cell.row * CHUNK_SIZE;
  const right = left + CHUNK_SIZE, front = back + CHUNK_SIZE;
  const at = (x: number, z: number): Position => ({ x, y: groundHeight(x, z), z });
  for (let z = back; z < front; z += step) for (let x = left; x < right; x += step) {
    const corners = [at(x, z), at(x, z + step), at(x + step, z + step), at(x + step, z)] satisfies Tile['corners'];
    const y = corners.reduce((sum, point) => sum + point.y, 0) * .25;
    const centerX = x + step * .5, centerZ = z + step * .5;
    const gradient = terrainGradient(centerX, centerZ);
    const slope = Math.hypot(gradient.x, gradient.z);
    const directional = (gradient.x * -.57 + gradient.z * .82) / Math.hypot(slope, 1);
    result.push({ corners, color: groundColor(cell, centerX, centerZ, y, slope), terrainShade: .98 + directional * .19 });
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
  const art = terrainDressing(cell, fine, (x, z) => roadAt(cell.key, x, z).weight < .10);
  for (const part of stress) art.push({ ...part, y: groundHeight(part.x, part.z) + (part.lift ?? 0) });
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
