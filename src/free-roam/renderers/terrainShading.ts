import { BASIN_HALF, GROUND_TILE_SIZE, groundHeight } from '../sim/terrain';

const gridSize = BASIN_HALF * 2 / GROUND_TILE_SIZE + 1;
const normals = new Float32Array(gridSize * gridSize * 3);

export function terrainGradient(x: number, z: number) {
  const distance = 2.8;
  const left = Math.max(-BASIN_HALF, x - distance), right = Math.min(BASIN_HALF, x + distance);
  const back = Math.max(-BASIN_HALF, z - distance), front = Math.min(BASIN_HALF, z + distance);
  return {
    x: (groundHeight(left, z) - groundHeight(right, z)) / (right - left),
    z: (groundHeight(x, back) - groundHeight(x, front)) / (front - back),
  };
}

export function writeTerrainNormal(buffer: Float32Array, out: number, x: number, z: number) {
  const column = (x + BASIN_HALF) / GROUND_TILE_SIZE, row = (z + BASIN_HALF) / GROUND_TILE_SIZE;
  const index = (row * gridSize + column) * 3;
  if (!normals[index + 1]) {
    const gradient = terrainGradient(x, z);
    const norm = Math.hypot(gradient.x, 1, gradient.z);
    normals[index] = gradient.x / norm;
    normals[index + 1] = 1 / norm;
    normals[index + 2] = gradient.z / norm;
  }
  buffer[out] = normals[index];
  buffer[out + 1] = normals[index + 1];
  buffer[out + 2] = normals[index + 2];
}
