import { SPINE_SURFACES, surfaceTop, type Surface } from './spineSurfaceLayout';
import { CHUNK_SIZE, heightAt } from './terrain';
import type { Position, Zone } from './types';

export { SPINE_SURFACES, surfaceTop, type Surface } from './spineSurfaceLayout';

const byId = new Map(SPINE_SURFACES.map((surface) => [surface.id, surface]));
const cells = new Map<number, Surface[]>();
const empty: readonly Surface[] = [];
const column = (value: number) => Math.floor(value / CHUNK_SIZE);
const key = (col: number, row: number) => col * 64 + row;

for (const surface of SPINE_SURFACES) {
  for (let x = column(surface.x - surface.w / 2); x <= column(surface.x + surface.w / 2); x++) {
    for (let z = column(surface.z - surface.d / 2); z <= column(surface.z + surface.d / 2); z++) {
      const id = key(x, z);
      const entries = cells.get(id);
      if (entries) entries.push(surface);
      else cells.set(id, [surface]);
    }
  }
}

function contains(surface: Surface, x: number, z: number) {
  return Math.abs(x - surface.x) <= surface.w / 2 + 1e-8 && Math.abs(z - surface.z) <= surface.d / 2 + 1e-8;
}

export function surfaceHeight(id: string, x: number, z: number) {
  const surface = byId.get(id);
  return surface && contains(surface, x, z) ? surfaceTop(surface, x, z) : undefined;
}

export function supportBelow(zone: Zone, x: number, z: number, ceiling = Infinity) {
  let y = heightAt(zone, x, z);
  let id: string | null = null;
  if (zone === 'basin') {
    for (const surface of cells.get(key(column(x), column(z))) ?? empty) {
      if (!contains(surface, x, z)) continue;
      const top = surfaceTop(surface, x, z);
      if (top >= y - 1e-8 && top <= ceiling) { y = top; id = surface.id; }
    }
  }
  return { id, y };
}

export function spineSurfaceBlocked(zone: Zone, point: Position, radius: number, height: number, soleAllowance = 0) {
  if (zone !== 'basin') return false;
  for (let x = column(point.x - radius); x <= column(point.x + radius); x++) {
    for (let z = column(point.z - radius); z <= column(point.z + radius); z++) {
      for (const surface of cells.get(key(x, z)) ?? empty) {
        const gapX = Math.max(0, Math.abs(point.x - surface.x) - surface.w / 2);
        const gapZ = Math.max(0, Math.abs(point.z - surface.z) - surface.d / 2);
        if (gapX * gapX + gapZ * gapZ >= radius * radius) continue;
        const top = surfaceTop(surface, point.x, point.z);
        if (point.y + soleAllowance < top - 1e-5 && point.y + height > top - surface.thickness) return true;
      }
    }
  }
  return false;
}
