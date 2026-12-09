import { washInfluence } from '../sim/spineGeology';
import { CHUNK_SIZE, groundHeight } from '../sim/terrain';
import { sandTone } from './artPalette';
import { box, finish, hash, type CubeArt } from './cubeArt';
import type { Cell } from './groundArt';
import { terrainGradient } from './terrainShading';

const stone = [0x94604b, 0xa5664c, 0xbd8059, 0xc98d65, 0xae7357, 0xcd9368];
const growth = [0x6d794e, 0x7e8b58, 0x96975f, 0x5d744e];

export function terrainDressing(cell: Cell, fine: boolean, clear: (x: number, z: number) => boolean) {
  const bits: CubeArt[] = [];
  const { column, row } = cell;
  const startX = column * CHUNK_SIZE, startZ = row * CHUNK_SIZE;
  const court = Math.hypot(cell.x + 6, cell.z - 7) < 42;
  for (let index = fine ? 3 : 0; index < (fine ? 9 : 3); index++) {
    const seed = index * 13 + 5;
    const x = startX + (hash(column, row, seed) * .92 + .04) * CHUNK_SIZE;
    const z = startZ + (hash(column, row, seed + 1) * .92 + .04) * CHUNK_SIZE;
    if (!clear(x, z)) continue;
    const y = groundHeight(x, z), gradient = terrainGradient(x, z), slope = Math.hypot(gradient.x, gradient.z);
    if (slope > 1.32) continue;
    const material = stone[Math.floor(hash(column, row, seed + 2) * stone.length) % stone.length];
    const smooth = sandTone(x - 18, z + 64), damp = washInfluence(x, z);
    const yaw = hash(column, row, seed + 4) * Math.PI;
    const scale = .31 + hash(column, row, seed + 3) ** 2 * (court ? .38 : slope > .2 ? 1.32 : .98);
    const plant = !court && y < 12 && slope < .48 && (damp > .47 || smooth > .66);
    const clustered = !fine && index === 0 && (plant || slope > .28 || smooth > .53);
    if (clustered) {
      for (let offset = -1; offset <= 1; offset++) {
        const px = x + Math.cos(yaw) * offset * .63, pz = z + Math.sin(yaw) * offset * .51;
        if (!clear(px, pz)) continue;
        const ground = groundHeight(px, pz);
        const variation = (1.13 - Math.abs(offset) * .31) * Math.max(.64, scale);
        const tone = plant ? growth[(offset + 1 + Math.abs(column + row)) % growth.length] : material;
        bits.push(finish(box(px, ground - .045, pz, variation * (plant ? .62 : 1.44), variation * (plant ? .80 : .34),
          variation * (plant ? .74 : .91), tone, yaw + offset * .47), plant ? 'cloth' : 'stone', 'outcrop'));
      }
    } else if (!fine || hash(column, row, seed + 7) > .35) {
      bits.push(finish(box(x, y - .035, z, scale, scale * .28, scale * .73, material, yaw), 'stone', 'outcrop'));
    }
  }
  return bits;
}
