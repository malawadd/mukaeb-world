import { ZONE_BLOCKS } from './layout';
import { courtWings } from './aqueductCourtLayout';
import { aqueductSolids } from './aqueductLayout';
import { spineStructureSolids } from './spineStructures';
import { CHUNK_SIZE } from './terrain';
import type { Monument, Zone } from './types';
import { springLowerOasisSolids } from './springLowerOasisLayout';
import { springEntrySolids, springFlumeSolids } from './westSpringGateway';
import { westSpringSolids } from './westSpringLayout';

type Buckets = ReadonlyMap<number, readonly Monument[]>;
const empty: readonly Monument[] = [];
const column = (value: number) => Math.floor(value / CHUNK_SIZE);
const key = (x: number, z: number) => x * 64 + z;

function index(blocks: readonly Monument[]): Buckets {
  const cells = new Map<number, Monument[]>();
  for (const block of blocks) {
    for (let x = column(block.x - block.w / 2); x <= column(block.x + block.w / 2); x++) {
      for (let z = column(block.z - block.d / 2); z <= column(block.z + block.d / 2); z++) {
        const id = key(x, z);
        const entries = cells.get(id);
        if (entries) entries.push(block);
        else cells.set(id, [block]);
      }
    }
  }
  return cells;
}

const solids: Record<Zone, Buckets> = {
  basin: index([...ZONE_BLOCKS.basin, ...spineStructureSolids, ...aqueductSolids, ...courtWings,
    ...westSpringSolids, ...springEntrySolids, ...springFlumeSolids, ...springLowerOasisSolids]),
  cistern: index(ZONE_BLOCKS.cistern),
};

export function solidsInArea(zone: Zone, left: number, back: number, right: number, front: number): readonly Monument[] {
  const minX = column(left), maxX = column(right), minZ = column(back), maxZ = column(front);
  const cells = solids[zone];
  if (minX === maxX && minZ === maxZ) return cells.get(key(minX, minZ)) ?? empty;
  const found = new Set<Monument>();
  for (let x = minX; x <= maxX; x++) {
    for (let z = minZ; z <= maxZ; z++) {
      for (const block of cells.get(key(x, z)) ?? empty) found.add(block);
    }
  }
  return [...found];
}
