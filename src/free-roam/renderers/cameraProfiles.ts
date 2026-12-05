import type { Position, Zone } from '../sim/types';
import type { CubeArt } from './cubeArt';
import { placeArt } from './layoutArt';

type Box = Position & { w: number; h: number; d: number; yaw?: number };
const span = 16;
const profiles: Record<Zone, ReadonlySet<string>> = {
  basin: new Set([
    'canyon-west-one', 'canyon-west-two', 'canyon-east-one', 'canyon-east-two',
    'canyon-west-high', 'canyon-east-high', 'cistern-shaded-entrance',
    'cistern-carved-west', 'cistern-carved-east', 'cistern-back-cliff',
    'cistern-west-tower', 'cistern-east-tower', 'cistern-upper-aqueduct',
    'cistern-terrace', 'ridge-layered-shoulder', 'ridge-west-crag',
  ]),
  cistern: new Set(['warm-vault-gate']),
};

function key(column: number, row: number) { return `${column}:${row}`; }

function extent(x: number) { return Math.floor(x / span); }

function blockingLayers(item: CubeArt) {
  return item.h >= .13 && item.w >= .35 && item.d >= .20 && item.finish !== 'cloth';
}

function index(zone: Zone) {
  const cells = new Map<string, Box[]>();
  for (const group of placeArt(zone)) {
    if (!profiles[zone].has(group.id)) continue;
    for (const item of group.boxes) {
      if (!blockingLayers(item)) continue;
      const radius = Math.hypot(item.w, item.d) * .5;
      for (let row = extent(item.z - radius); row <= extent(item.z + radius); row++) {
        for (let column = extent(item.x - radius); column <= extent(item.x + radius); column++) {
          const cell = key(column, row);
          const boxes = cells.get(cell);
          if (boxes) boxes.push(item);
          else cells.set(cell, [item]);
        }
      }
    }
  }
  return cells;
}

const byZone = { basin: index('basin'), cistern: index('cistern') };

export function cameraProfiles(zone: Zone, from: Position, to: Position, padding: number) {
  const cells = byZone[zone];
  const boxes = new Set<Box>();
  const floor = Math.min(from.y, to.y) - padding, ceiling = Math.max(from.y, to.y) + padding;
  for (let row = extent(Math.min(from.z, to.z) - padding); row <= extent(Math.max(from.z, to.z) + padding); row++) {
    for (let column = extent(Math.min(from.x, to.x) - padding); column <= extent(Math.max(from.x, to.x) + padding); column++) {
      const bucket = cells.get(key(column, row));
      if (!bucket) continue;
      for (const box of bucket) {
        if (box.y <= ceiling && box.y + box.h >= floor) boxes.add(box);
      }
    }
  }
  return boxes;
}
