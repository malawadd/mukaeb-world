import { hash, shade, solidOutline } from '../free-roam/renderers/cubeArt';
import type { Tile } from '../free-roam/renderers/groundArt';
import type { Position } from '../free-roam/sim/types';
import { expansionHeight } from './expansionTerrain';
import { modifyIntakeTerrain } from './intakeTerrain';

export const springLimits = { x: 110, north: -69, south: 132, ceiling: 70 };
export const springLake = { x: 0, z: 1.6, width: 27.8, depth: 23.4, level: -.14 };
const peaks = [
  [-22, -26, 16, 12, 34], [-8, -34, 11, 14, 39], [6, -31, 13, 11, 33],
  [22, -32, 13, 11, 38], [38, -24, 11, 19, 30], [-39, -16, 15, 19, 35],
  [-45, 8, 13, 21, 22], [-40, 31, 17, 12, 19], [39, 8, 14, 24, 18],
  [45, 33, 12, 12, 20], [24, -46, 17, 10, 23], [-34, -43, 12, 17, 30],
] as const;

const rockLayers = [0xb87352, 0xca885f, 0xb36c4d, 0xc68353, 0xdca473, 0xba7655];
const gridStep = 1.5;
const visualRadius = 138;
const stride = visualRadius * 2 / gridStep + 1;

function smooth(min: number, max: number, value: number) {
  const t = Math.max(0, Math.min(1, (value - min) / (max - min)));
  return t * t * (3 - 2 * t);
}

export const lakeEdge = solidOutline('dressed').map(([x, z]) => ({
  x: x * springLake.width + springLake.x, z: z * springLake.depth + springLake.z,
}));

export function isLake(x: number, z: number, margin = 0) {
  for (let i = 0; i < lakeEdge.length; i++) {
    const a = lakeEdge[i], b = lakeEdge[(i + 1) % lakeEdge.length];
    const dx = b.x - a.x, dz = b.z - a.z;
    if (dx * (z - a.z) - dz * (x - a.x) < -margin * Math.hypot(dx, dz)) return false;
  }
  return true;
}

function terracedCliffs(x: number, z: number) {
  let height = 0;
  for (const [centerX, centerZ, rx, rz, h] of peaks) {
    const u = (x - centerX) / rx + .055 * Math.sin(z * .61 + centerZ), v = (z - centerZ) / rz;
    const edge = Math.hypot(u, v) * .36 + Math.max(Math.abs(u), Math.abs(v)) * .64;
    if (edge > 1.15) continue;
    const lower = .34 * (1 - smooth(.43, 1.1, edge));
    const wall = .43 * (1 - smooth(.25, .71, edge));
    const cap = .23 * (1 - smooth(.12, .36, edge));
    height = Math.max(height, (lower + wall + cap) * h);
  }
  return height;
}

function designHeight(x: number, z: number) {
  const hills = terracedCliffs(x, z);
  const courtyard = (1 - smooth(36, 46, Math.abs(x))) * smooth(-17, -9.8, z) * (1 - smooth(81, 91, z));
  let height = hills * (1 - courtyard);
  const wall = (1 - smooth(9, 16.5, Math.abs(x))) * (1 - smooth(-14.2, -10.0, z)) * smooth(-32, -24, z);
  const channel = 9.3 + (1 - smooth(-24.5, -18.8, z)) * 10.5;
  height += (channel - height) * wall;
  const east = smooth(16.4, 23.6, x) * (1 - smooth(33.7, 41.5, x)) * smooth(-35, -28, z) * (1 - smooth(-15.6, 5.2, z));
  height += (10.5 - height) * east;
  const easternAisle = (1 - smooth(3.3, 6.1, Math.abs(x - 26.2))) * smooth(-34, -28, z) * (1 - smooth(6, 9.5, z));
  const grade = Math.max(0, Math.min(10.5, (5.2 - z) * .515));
  height += (grade - height) * easternAisle;
  const lowerOrchard = smooth(28, 37, x) * (1 - smooth(54, 61, x)) * smooth(11, 17, z) * (1 - smooth(38, 46, z));
  height *= 1 - lowerOrchard;
  return isLake(x, z, -.73) ? -.95 : modifyIntakeTerrain(x, z, expansionHeight(x, z, height));
}

const positions = new Float32Array(stride * stride);
for (let row = 0; row < stride; row++) for (let col = 0; col < stride; col++) {
  positions[row * stride + col] = designHeight(col * gridStep - visualRadius, row * gridStep - visualRadius);
}

export function springHeightAt(x: number, z: number) {
  if (Math.abs(x) >= visualRadius || Math.abs(z) >= visualRadius) return designHeight(x, z);
  const u = (x + visualRadius) / gridStep, v = (z + visualRadius) / gridStep;
  const col = Math.floor(u), row = Math.floor(v), dx = u - col, dz = v - row;
  const start = row * stride + col;
  const a = positions[start], c = positions[start + stride + 1];
  if (dx >= dz) return a + (positions[start + 1] - a) * dx + (c - positions[start + 1]) * dz;
  return a + (positions[start + stride] - a) * dz + (c - positions[start + stride]) * dx;
}

function pigment(x: number, y: number, z: number, slope: number) {
  if (y > 3 && slope > .37 || y > 15) {
    const band = Math.max(0, Math.floor((y + Math.sin(x * .14) * .85 + z * .017) / 3.8));
    return shade(rockLayers[band % rockLayers.length], .96 + .095 * hash(x, z, 11));
  }
  const green = x > 18 && x < 34 && z < -10 && z > -28 || x < -18 && x > -26 && z > -4 && z < 20;
  const reedGround = x > -90 && x < -44 && z >= 38 && z <= 85;
  const kilnGround = x > 58 && x < 106 && z >= 12 && z <= 77;
  const shore = isLake(x, z, 2.7);
  return shade(green ? 0xa5a56c : reedGround ? 0xbab37a : kilnGround ? 0xcba47c : shore ? 0xb9a67a : 0xe0b785,
    .965 + .075 * hash(x * 2, z * 2, 721));
}

const tiles: Tile[] = [];
function terrainTile(col: number, row: number, span: number) {
  const x = col * gridStep - visualRadius, z = row * gridStep - visualRadius;
  const index = row * stride + col;
  const size = gridStep * span, offset = stride * span;
  const corners: Tile['corners'] = [
    { x, y: positions[index], z }, { x, y: positions[index + offset], z: z + size },
    { x: x + size, y: positions[index + offset + span], z: z + size }, { x: x + size, y: positions[index + span], z },
  ];
  const y = corners.reduce((sum, point) => sum + point.y, 0) * .25;
  const slope = (Math.max(...corners.map(({ y }) => y)) - Math.min(...corners.map(({ y }) => y))) / size;
  tiles.push({ corners, color: pigment(x, y, z, slope) });
}
for (let col = 8; col < stride - 9; col += 2) for (let row = 36; row < stride - 1; row += 2) {
  const x = col * gridStep - visualRadius, z = row * gridStep - visualRadius;
  if (x >= -72 && x <= 54 && z >= -57 && z <= 88 || x >= 65 && x <= 103 && z >= -56 && z <= 9) {
    terrainTile(col, row, 1);
    terrainTile(col + 1, row, 1);
    terrainTile(col, row + 1, 1);
    terrainTile(col + 1, row + 1, 1);
  } else terrainTile(col, row, 2);
}
export const springTiles: readonly Tile[] = tiles;

export function terrainContact(point: Position, padding = 0) {
  return point.y - padding < springHeightAt(point.x, point.z) - .025;
}
