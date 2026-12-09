import { POINTS, ROADS } from './layout';
import { SPINE_SURFACES } from './spineSurfaceLayout';
import { groundHeight, nearestSegment } from './terrain';
import type { Monument, Position } from './types';

export const aqueductHead = { x: 42.55, z: -42.2, y: 17.1, w: 7.25, d: 6.75 };
export const aqueductCourt = { x: -31.5, z: 13.2, w: 7.6, d: 5.4 };
export const waterlineGauge = { x: 38.15, z: -44.1 };
export const archRise = (width: number) => Math.min(3.15, width * .44);
export const archProfile = (t: number) => Math.sqrt(Math.max(0, 1 - (t * 2 - 1) ** 2));

const points: readonly Position[] = [
  { x: aqueductHead.x, z: -40.5, y: aqueductHead.y }, { x: -6.5, z: -40.5, y: 15.8 },
  { x: -6.5, z: -25, y: 9.6 }, { x: -18.5, z: -25, y: 8.9 },
  { x: -18.5, z: -13.5, y: 8.15 }, { x: -30.5, z: -13.5, y: 7.4 },
  { x: -30.5, z: -.65, y: 6.3 },
];

export function interpolateSpan(from: Position, to: Position, amount: number): Position {
  return { x: from.x + (to.x - from.x) * amount, y: from.y + (to.y - from.y) * amount,
    z: from.z + (to.z - from.z) * amount };
}

const paths = ROADS.flatMap(({ points, width }) => points.slice(1).map((end, index) => ({ start: points[index], end, width })));
const protectedPoints = [POINTS.spawn, POINTS.portal, { x: 25.8, z: -35.7 }, { x: -27, z: 10 }, { x: -40, z: 19 }];

function pierAvailable(point: Position) {
  return protectedPoints.every(({ x, z }) => Math.hypot(point.x - x, point.z - z) > 3.4)
    && !SPINE_SURFACES.some(({ x, z, w, d }) => Math.abs(point.x - x) < w / 2 + 1.12 && Math.abs(point.z - z) < d / 2 + 1.12)
    && paths.every(({ start, end, width }) => nearestSegment(point.x, point.z, start, end).distance > width / 2 + 1.1);
}

export const aqueductSpans = points.slice(1).map((to, index) => {
  const from = points[index];
  const axis = from.x === to.x ? 'z' : 'x';
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  const bays = Math.max(1, Math.round(length / (index === 0 ? 8.75 : 7)));
  const footings = Array.from({ length: bays + 1 }, (_, order) => {
    const point = interpolateSpan(from, to, order / bays);
    return { ...point, floor: groundHeight(point.x, point.z), clear: pierAvailable(point) };
  });
  return { from, to, axis, length, footings, id: `aqueduct-${index}` };
});

export const aqueductWaterfall = points.at(-1)!;

function solid(id: string, point: Position, w: number, h: number, d: number): Monument {
  return { ...point, w, h, d, id, kind: 'wall', color: 0xb58057 };
}

const elevatedSolids = aqueductSpans.flatMap(({ from, to, axis, id, length, footings }, span) => {
  const solids: Monument[] = [];
  const sections = Math.ceil(length / 3.2);
  for (let index = 0; index < sections; index++) {
    const at = interpolateSpan(from, to, (index + .5) / sections);
    const deep = span === 0 ? 2.6 : 2.15;
    solids.push(solid(`${id}-channel-${index}`, { ...at, y: at.y - .77 },
      axis === 'x' ? length / sections : deep, 1.20, axis === 'z' ? length / sections : deep));
  }
  for (const [index, point] of footings.entries()) {
    const height = point.y - point.floor - 2.15;
    if (point.clear && height > .5) solids.push(solid(`${id}-footing-${index}`, { ...point, y: point.floor }, 1.38, height, 1.52));
  }
  const width = length / (footings.length - 1), depth = span === 0 ? 2.35 : 1.92;
  for (let bay = 1; bay < footings.length; bay++) {
    const a = footings[bay - 1], b = footings[bay], part = width / 8;
    for (let index = 0; index < 8; index++) {
      const t = (index + .5) / 8, at = interpolateSpan(a, b, t);
      const height = .33 + archRise(width) * (1 - archProfile(t));
      solids.push(solid(`${id}-arch-${bay}-${index}`, { ...at, y: at.y - .75 - height },
        axis === 'x' ? part : depth, height, axis === 'z' ? part : depth));
    }
  }
  return solids;
});

const reservoirBase = groundHeight(aqueductHead.x, aqueductHead.z);
export const aqueductSolids: readonly Monument[] = [
  ...elevatedSolids,
  solid('aqueduct-reservoir', { ...aqueductHead, y: reservoirBase }, aqueductHead.w,
    aqueductHead.y - reservoirBase + .14, aqueductHead.d),
];
