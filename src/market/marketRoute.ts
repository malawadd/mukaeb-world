import type { GroundPoint } from '../playground/world';
import { marketCanWalk, marketPlayerRadius, marketSegmentWalkable, withinMarketArea } from './marketCollision';
import { marketBounds, townRoads } from './marketLayout';

export type MarketRoute = { points: GroundPoint[]; distance: number };
const cell = .5;
const clearance = marketPlayerRadius + .18;
const columns = Math.ceil((marketBounds.maxX - marketBounds.minX) / cell);
const rows = Math.ceil((marketBounds.maxZ - marketBounds.minZ) / cell);
const steps = [[0, -1], [1, 0], [0, 1], [-1, 0], [1, -1], [1, 1], [-1, 1], [-1, -1]] as const;
const distance = (from: GroundPoint, to: GroundPoint) => Math.hypot(from.x - to.x, from.z - to.z);
const ground = (column: number, row: number) =>
  ({ x: marketBounds.minX + (column + .5) * cell, z: marketBounds.minZ + (row + .5) * cell });

function buildGrid() {
  return Array.from({ length: columns * rows }, (_, index) => {
    const column = index % columns, row = Math.floor(index / columns);
    const point = ground(column, row);
    const walkable = marketCanWalk(point.x, point.z, clearance);
    return { ...point, column, row, walkable, onRoad: townRoads.some((road) => withinMarketArea(point, road)) };
  });
}

let grid: ReturnType<typeof buildGrid> | undefined;
const edges = new Int16Array(columns * rows).fill(-1);

function connected(cells: ReturnType<typeof buildGrid>, index: number) {
  if (edges[index] >= 0) return edges[index];
  const point = cells[index];
  let connections = 0;
  for (const [direction, [dx, dz]] of steps.entries()) {
    const column = point.column + dx, row = point.row + dz;
    if (column < 0 || column >= columns || row < 0 || row >= rows) continue;
    const target = cells[row * columns + column];
    if (!target.walkable) continue;
    if (dx && dz && (!cells[index + dx].walkable || !cells[index + dz * columns].walkable)) continue;
    if (marketSegmentWalkable(point, target, clearance)) connections |= 1 << direction;
  }
  edges[index] = connections;
  return connections;
}

function nearestWalkable(cells: ReturnType<typeof buildGrid>, point: GroundPoint, end: boolean) {
  const column = Math.floor((point.x - marketBounds.minX) / cell);
  const row = Math.floor((point.z - marketBounds.minZ) / cell);
  let nearest = -1, gap = end ? 1.25 : 1.6;
  const exact = marketCanWalk(point.x, point.z);
  for (let z = Math.max(0, row - 3); z <= Math.min(rows - 1, row + 3); z++) {
    for (let x = Math.max(0, column - 3); x <= Math.min(columns - 1, column + 3); x++) {
      const index = z * columns + x;
      const candidate = cells[index];
      const nextGap = distance(candidate, point);
      if (!candidate.walkable || nextGap >= gap) continue;
      if (exact && !marketSegmentWalkable(point, candidate)) continue;
      nearest = index;
      gap = nextGap;
    }
  }
  return nearest;
}

function search(cells: ReturnType<typeof buildGrid>, start: number, end: number) {
  const cost = new Float64Array(cells.length).fill(Infinity);
  const previous = new Int32Array(cells.length).fill(-1);
  const queue = [{ index: start, priority: 0 }];
  cost[start] = 0;
  while (queue.length) {
    let next = 0;
    for (let i = 1; i < queue.length; i++) if (queue[i].priority < queue[next].priority) next = i;
    const { index, priority } = queue[next];
    queue[next] = queue[queue.length - 1];
    queue.pop();
    if (index === end) return previous;
    const point = cells[index];
    if (priority > cost[index] + distance(point, cells[end]) + 1e-6) continue;
    const connections = connected(cells, index);
    for (const [direction, [dx, dz]] of steps.entries()) {
      if (!(connections & (1 << direction))) continue;
      const adjacent = index + dz * columns + dx;
      const target = cells[adjacent];
      const stride = (dx && dz ? Math.SQRT2 : 1) * cell;
      const effort = cost[index] + stride * (target.onRoad ? 1 : 1.65);
      if (effort >= cost[adjacent]) continue;
      cost[adjacent] = effort;
      previous[adjacent] = index;
      queue.push({ index: adjacent, priority: effort + distance(target, cells[end]) });
    }
  }
  return null;
}

function roadCost(from: GroundPoint, to: GroundPoint) {
  const length = distance(from, to);
  const count = Math.max(1, Math.ceil(length / cell));
  let crossings = 0;
  for (let index = 0; index < count; index++) {
    const rate = (index + .5) / count;
    const point = { x: from.x + (to.x - from.x) * rate, z: from.z + (to.z - from.z) * rate };
    if (!townRoads.some((road) => withinMarketArea(point, road))) crossings++;
  }
  return length * (1 + .65 * crossings / count);
}

function straighten(path: GroundPoint[]) {
  const points = [path[0]];
  const cost = path.reduce<number[]>((sum, point, index) => {
    sum.push(index ? sum[index - 1] + roadCost(path[index - 1], point) : 0);
    return sum;
  }, []);
  let from = 0;
  while (from < path.length - 1) {
    let end = path.length - 1;
    while (end > from + 1 && (roadCost(path[from], path[end]) > cost[end] - cost[from] + .26
      || !marketSegmentWalkable(path[from], path[end], clearance))) end--;
    points.push(path[end]);
    from = end;
  }
  return points;
}

function makeRoute(points: GroundPoint[]): MarketRoute {
  return { points, distance: points.reduce((length, point, index) => index ? length + distance(points[index - 1], point) : length, 0) };
}

export function findMarketRoute(from: GroundPoint, destination: GroundPoint): MarketRoute | null {
  const cells = grid ??= buildGrid();
  const start = nearestWalkable(cells, from, false);
  const end = nearestWalkable(cells, destination, true);
  if (start === -1 || end === -1) return null;
  const previous = search(cells, start, end);
  if (!previous) return null;
  const path: GroundPoint[] = [];
  for (let cursor = end; cursor !== -1; cursor = previous[cursor]) {
    const { x, z } = cells[cursor];
    path.push({ x, z });
  }
  path.reverse();
  if (distance(from, path[0]) > .01) path.unshift({ x: from.x, z: from.z });
  const goal = path.at(-1)!;
  if (distance(goal, destination) > .01 && marketSegmentWalkable(goal, destination)) {
    path.push({ x: destination.x, z: destination.z });
  }
  return makeRoute(straighten(path));
}

export function advanceMarketRoute(route: MarketRoute, player: GroundPoint) {
  let closest: GroundPoint | null = null;
  let gap = .88, next = 0;
  for (let index = 1; index < route.points.length; index++) {
    const start = route.points[index - 1], end = route.points[index];
    const x = end.x - start.x, z = end.z - start.z;
    const lengthSquared = x * x + z * z;
    if (!lengthSquared) continue;
    const ratio = Math.max(0, Math.min(1, ((player.x - start.x) * x + (player.z - start.z) * z) / lengthSquared));
    const point = { x: start.x + x * ratio, z: start.z + z * ratio };
    const offset = distance(player, point);
    if (offset < gap && marketSegmentWalkable(player, point)) {
      gap = offset;
      closest = point;
      next = index;
    }
  }
  if (!closest) return null;
  const remaining = route.points.slice(next);
  return makeRoute(gap < .04 ? [closest, ...remaining] : [{ x: player.x, z: player.z }, closest, ...remaining]);
}

export function marketRouteGuide(route: MarketRoute, lead = 5.5): GroundPoint | null {
  if (route.distance < 1.05) return null;
  let traveled = 0;
  for (let index = 1; index < route.points.length; index++) {
    const start = route.points[index - 1], end = route.points[index];
    const span = distance(start, end);
    if (traveled + span >= lead) {
      const fraction = (lead - traveled) / span;
      return { x: start.x + (end.x - start.x) * fraction, z: start.z + (end.z - start.z) * fraction };
    }
    traveled += span;
    if (traveled >= 2.5) return end;
  }
  return route.points.at(-1) ?? null;
}
