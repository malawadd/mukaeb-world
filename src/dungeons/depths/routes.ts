import type { BossId } from '../catalog';
import type { Point } from '../game/model';

export type Shape = 'landing' | 'aisle' | 'split' | 'terrace' | 'crossing' | 'sanctum';
export type Site = Point & { y: number; name: string; w: number; d: number; shape: Shape };
export type Slab = Point & { y: number; w: number; d: number };
export type Route = {
  sites: Site[];
  platforms: Slab[][];
  targets: Point[][];
  widths: number[];
  spring: Point & { y: number; room: number };
};
type Hall = [name: string, x: number, y: number, width: number, shape: Shape];
type Plan = [start: string, altitude: number, first: Hall, second: Hall, third: Hall, end: string];

const plans: Record<BossId, Plan> = {
  gloves: ['Herders’ Overlook', -16,
    ['Whistling Gallery', 3, -11, 21, 'aisle'],
    ['Twin Belfries', -9, -4, 30, 'split'],
    ['Stairs of the Tempest', 4, 2, 26, 'crossing'], 'Cathedral of Thunder'],
  gauntlets: ['The Ash Sluice', 13,
    ['Furnace Mouth', -6, 6, 24, 'crossing'],
    ['Hammerfall', 7, -2, 28, 'terrace'],
    ['The Broken Mould', -4, -5, 32, 'split'], 'Heart of the Foundry'],
  cannon: ['Caravan’s End', -10,
    ['The Lens', 0, -4, 25, 'terrace'],
    ['Parallax Walk', 10, -9, 31, 'split'],
    ['Meridian of Glass', -6, -5, 28, 'aisle'], 'Sea of Fallen Stars'],
  frost: ['The Cistern Lip', 15,
    ['The Blue Nave', 4, 8, 24, 'aisle'],
    ['Shattered Choir', -7, 2, 32, 'crossing'],
    ['The White Silence', 0, -5, 28, 'terrace'], 'Sepulchre of Winter'],
  bloom: ['The Seed Vault', -14,
    ['The Quiet Nursery', -7, -8, 26, 'terrace'],
    ['Fork of the Boughs', 0, -3, 32, 'split'],
    ['The High Orchard', 8, 3, 27, 'crossing'], 'The First Canopy'],
  sun: ['Pilgrims’ Threshold', -15,
    ['Dawn Processional', 0, -10, 20, 'aisle'],
    ['Two Horizons', 3, -6, 34, 'split'],
    ['The Last Gnomon', -3, -3, 31, 'terrace'], 'Throne of the Eclipse'],
  magnet: ['Lift Nine', 10,
    ['The Switchyard', 7, 4, 28, 'crossing'],
    ['The Suspended Line', -6, -3, 30, 'aisle'],
    ['The Divided Vein', 4, -7, 32, 'split'], 'The Buried Compass'],

};

function floor(site: Site): Slab[] {
  const { x, y, z, w, d } = site;
  function slab(dx: number, dz: number, width: number, depth: number): Slab {
    return { x: x + dx, y, z: z + dz, w: width, d: depth };
  }
  if (site.shape === 'split') {
    return [slab(0, 8, w, 6), slab(0, -8, w, 6), slab(4 - w / 2, 0, 8, 10), slab(w / 2 - 4, 0, 8, 10)];
  }
  if (site.shape === 'crossing') {
    return [slab(0, 0, w, 10), slab(0, -8, 12, 6), slab(0, 8, 12, 6)];
  }
  if (site.shape === 'terrace') {
    return [slab(0, 0, w, 13), slab(0, -8.75, w - 8, 4.5), slab(0, 8.75, w - 8, 4.5)];
  }
  return [slab(0, 0, w, d)];
}

function altars(site: Site, room: number): Point[] {
  const { x, z, w, shape } = site;
  if (room === 0 || room === 4) return [];
  if (room === 1) return [{ x, z: z - 1.5 }];
  const side = w / 2 - 4;
  const skew = shape === 'aisle' ? 3 : 0;
  const points = [{ x: x - side, z: z + skew }, { x: x + side, z: z - skew }];
  if (site.x < 0) points.reverse();
  if (room === 3) points.push({ x, z: z - 7.2 });
  return points;
}

export function buildRoute(id: BossId): Route {
  const [start, y, first, second, third, end] = plans[id];
  function hall([name, x, altitude, w, shape]: Hall, z: number): Site {
    return { name, x, y: altitude, z, w, d: 22, shape };
  }
  const sites: Site[] = [
    { name: start, x: 0, y, z: 162, w: 17, d: 16, shape: 'landing' },
    hall(first, 126), hall(second, 86), hall(third, 46),
    { name: end, x: 0, y: 0, z: 0, w: 36, d: 36, shape: 'sanctum' },
  ];
  const platforms = sites.map(floor);
  const room = id === 'magnet' ? 1 : 2;
  const hallSite = sites[room];
  const side = hallSite.x > 0 ? -1 : 1;
  const edge = hallSite.x + side * hallSite.w / 2;
  const spring = { x: edge + side * 9, y: hallSite.y, z: hallSite.z, room };
  platforms[room].push(
    { x: edge + side * 2.5, y: spring.y, z: spring.z, w: 5, d: 4 },
    { ...spring, w: 8, d: 10 },
  );
  return { sites, platforms, spring, targets: sites.map(altars),
    widths: id === 'magnet' ? [7, 5, 6, 9] : [8, 7, 6, 10] };
}

export function bridge(route: Route, index: number) {
  const a = route.sites[index], b = route.sites[index + 1];
  const start = a.z - a.d / 2;
  const end = b.z + b.d / 2;
  return { start, end, length: start - end, dx: b.x - a.x, dy: b.y - a.y, width: route.widths[index] };
}

export function bridgePoint(route: Route, index: number, z: number) {
  const { start, length, dx, dy } = bridge(route, index);
  const a = route.sites[index];
  const t = Math.max(0, Math.min(1, (start - z) / length));
  return { x: a.x + dx * t, y: a.y + dy * t, z };
}

export function heightAt(route: Route, point: Point, unlocked: number): number | undefined {
  const { x, z } = point;
  for (let i = 0; i < 4; i++) {
    const site = route.sites[i];
    if (z > site.z + site.d / 2) return;
    if (z >= site.z - site.d / 2) {
      const inside = route.platforms[i].some(p => Math.abs(x - p.x) <= p.w / 2 && Math.abs(z - p.z) <= p.d / 2);
      return inside ? site.y : undefined;
    }
    if (i > unlocked) return;
    const span = bridge(route, i);
    if (z >= span.end) {
      const middle = bridgePoint(route, i, z);
      return Math.abs(middle.x - x) <= span.width / 2 ? middle.y : undefined;
    }
  }
  if (z >= 15 && Math.abs(x) <= 6) return 0;
}
