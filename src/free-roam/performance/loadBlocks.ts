import { POINTS, ROADS, SHUTTLE_STOPS } from '../sim/layout';
import { CHUNK_SIZE, groundHeight, nearestSegment } from '../sim/terrain';
import type { Point, Position } from '../sim/types';
import { clearTrafficPoint } from './trafficClearance';
import { freightLanes, TRAFFIC_STATIONS, workerCrews } from './trafficStations';

export type LoadBlock = Point & { w: number; h: number; d: number; color: number; lift: number };

const yards = [
  [20, 47], [49, 44], [86, 48], [115, 69], [126, 88], [129, 140], [90, 163], [49, 166],
  [20, 137], [-12, 132], [-44, 139], [-74, 115], [-86, 85], [-94, 54], [-75, 37], [-56, 58],
  [-27, 46], [9, 57], [41, 65], [76, 76], [98, 87], [24, 100], [-16, 76], [-52, 83],
  [-111, -18], [-82, -12], [-71, -55], [-42, -47], [-24, -66], [2, -49],
  [59, -15], [84, -4], [113, 8], [116, -30], [143, -39], [41, -85],
] as const;

const shades = [0x9d8467, 0xb09a7a, 0xa58769, 0xbb9d78, 0x9a886d];
const reserve = [POINTS.spawn, POINTS.horse, POINTS.cart, POINTS.portal, ...SHUTTLE_STOPS, ...TRAFFIC_STATIONS];
const lanes = [
  ...ROADS.flatMap(({ points, width }) => points.slice(1).map((end, index) => ({ from: points[index], end, margin: width / 2 + 1.15 }))),
  ...freightLanes.flatMap(({ route }) => route.map((from, index) => ({ from, end: route[(index + 1) % route.length], margin: 3.1 }))),
  ...workerCrews.map(({ pickup, handoff }) => ({ from: pickup, end: handoff, margin: 4.25 })),
];

const cratePlaces: Position[] = [];
let scanned = 0;
const side = 11;
const capacity = yards.length * side * side;

export function loadCellKey(column: number, row: number) {
  return `${column},${row}`;
}

function grid(value: number) {
  return (value - 5) * 1.03 + (Math.floor(value / 3) - 1) * .53;
}

function nextPallet() {
  const [yardX, yardZ] = yards[scanned % yards.length];
  const spot = Math.floor(scanned / yards.length);
  scanned++;
  const x = yardX + grid(spot % side), z = yardZ + grid(Math.floor(spot / side));
  if (reserve.some((point) => Math.hypot(x - point.x, z - point.z) < 4.2)) return;
  if (lanes.some(({ from, end, margin }) => nearestSegment(x, z, from, end).distance < margin)) return;
  const y = groundHeight(x, z), point = { x, y, z };
  if (!clearTrafficPoint(point, .57, .64)) return;
  if (Math.abs(groundHeight(x + .4, z) - y) > .22 || Math.abs(groundHeight(x, z + .4) - y) > .22) return;
  cratePlaces.push(point);
}

function batch(point: Point, index: number): readonly LoadBlock[] {
  const { x, z } = point;
  const color = shades[index % shades.length];
  const low = .27 + index % 4 * .054;
  return [
    { x, z, w: .83, d: .76, h: .084, lift: 0, color: 0x756250 },
    { x, z, w: .67, d: .60, h: low, lift: .084, color },
    { x, z, w: .73, d: .64, h: .047, lift: .084 + low, color: 0xac9275 },
    { x, z: z + .308, w: .45, d: .025, h: .058, lift: .145, color: index % 9 ? 0x806d60 : 0x687969 },
  ];
}

export function buildLoadBlocks(count: number) {
  const byCell = new Map<string, LoadBlock[]>();
  const required = Math.ceil(count / 4);
  while (cratePlaces.length < required && scanned < capacity) nextPallet();
  if (cratePlaces.length < required) throw new Error('Stress-load pallets exceed authored storage yards');
  for (let index = 0; index < required; index++) {
    const pieces = batch(cratePlaces[index], index).slice(0, Math.min(4, count - index * 4));
    for (const piece of pieces) {
      const key = loadCellKey(Math.floor(piece.x / CHUNK_SIZE), Math.floor(piece.z / CHUNK_SIZE));
      const existing = byCell.get(key);
      if (existing) existing.push(piece);
      else byCell.set(key, [piece]);
    }
  }
  return byCell;
}
