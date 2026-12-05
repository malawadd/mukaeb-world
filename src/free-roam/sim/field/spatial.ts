import { CHUNK_SIZE } from '../terrain';
import type { Point, Zone } from '../types';
import { FIELD_FINDS } from './finds';
import { FIELD_SITES } from './sites';
import type { FieldFind, FieldPlace, FieldSite } from './types';

type Cell = { finds: FieldFind[]; sites: FieldSite[] };
const cells = new Map<string, Cell>();
const columnAt = (n: number) => Math.floor(n / CHUNK_SIZE);
const key = (zone: Zone, x: number, z: number) => `${zone}:${x}:${z}`;

function cellFor(place: FieldPlace) {
  const id = key(place.zone, columnAt(place.x), columnAt(place.z));
  const existing = cells.get(id);
  if (existing) return existing;
  const cell: Cell = { finds: [], sites: [] };
  cells.set(id, cell);
  return cell;
}

for (const site of FIELD_SITES) cellFor(site).sites.push(site);
for (const find of FIELD_FINDS) cellFor(find).finds.push(find);

export function fieldNearby(zone: Zone, point: Point, radius: number) {
  const nearby: Cell = { sites: [], finds: [] };
  const radiusSquared = radius * radius;
  const within = ({ x, z }: Point) => (x - point.x) ** 2 + (z - point.z) ** 2 <= radiusSquared;
  for (let x = columnAt(point.x - radius); x <= columnAt(point.x + radius); x++) {
    for (let z = columnAt(point.z - radius); z <= columnAt(point.z + radius); z++) {
      const cell = cells.get(key(zone, x, z));
      if (!cell) continue;
      for (const site of cell.sites) if (within(site)) nearby.sites.push(site);
      for (const find of cell.finds) if (within(find)) nearby.finds.push(find);
    }
  }
  return nearby;
}
