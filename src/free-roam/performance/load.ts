import type { LoadPreset } from '../sceneTypes';
import { POINTS, ROADS, SHUTTLE_STOPS } from '../sim/layout';
import { BASIN_HALF, CHUNK_SIZE, nearestSegment } from '../sim/terrain';

export const loadPresets = {
  baseline: { label: 'Baseline', actors: 0, carts: 0, blocks: 0 },
  busy: { label: 'Busy', actors: 32, carts: 8, blocks: 512 },
  dense: { label: 'Dense', actors: 96, carts: 20, blocks: 2_048 },
  max: { label: 'Max', actors: 192, carts: 40, blocks: 8_192 },
} as const satisfies Record<LoadPreset, { label: string; actors: number; carts: number; blocks: number }>;

export type LoadBlock = { x: number; z: number; w: number; h: number; d: number; color: number };
export type Traffic = {
  id: string;
  color: number;
  x: number;
  z: number;
  spanX: number;
  spanZ: number;
  phase: number;
  speed: number;
};

type Load = {
  actors: readonly Traffic[];
  carts: readonly Traffic[];
  blocksByCell: ReadonlyMap<string, readonly LoadBlock[]>;
};

const tau = Math.PI * 2;
const stressSites = [
  { x: 18, z: 30, width: 40, depth: 18 },
  { x: 53, z: 25, width: 31, depth: 15 },
  { x: 81, z: -87, width: 30, depth: 22 },
  { x: 97, z: -43, width: 27, depth: 29 },
  { x: -67, z: -34, width: 29, depth: 30 },
  { x: -90, z: 76, width: 25, depth: 25 },
];
const terrainColors = [0xc09769, 0xcdad7d, 0x87664f, 0x986e55, 0xae865d, 0xa1a075];
const trafficColors = [0x42796e, 0x946d45, 0xbb945b, 0x4b7388, 0x8d5664];
const cache = new Map<LoadPreset, Load>();
const reservedPoints = [POINTS.spawn, POINTS.horse, POINTS.cart, POINTS.portal, ...SHUTTLE_STOPS];
const lanes = ROADS.flatMap(({ points, width }) => points.slice(1).map((end, index) => ({ from: points[index], end, gutter: width / 2 + .8 })));

export function loadCellKey(column: number, row: number) {
  return `${column},${row}`;
}

function randomSource(seed: number) {
  return () => {
    seed = (Math.imul(1_664_525, seed) + 1_013_904_223) >>> 0;
    return seed / 4_294_967_296;
  };
}

function buildTraffic(count: number, kind: 'walker' | 'cart') {
  const cart = kind === 'cart';
  const random = randomSource(cart ? 910 : 577);
  return Array.from({ length: count }, (_, index): Traffic => {
    const site = stressSites[index % stressSites.length];
    return {
      id: `${kind}:${index}`,
      color: trafficColors[Math.floor(random() * trafficColors.length)],
      x: site.x + (random() - .5) * site.width,
      z: site.z + (random() - .5) * site.depth,
      spanX: (cart ? 4 : .9) + random() * (cart ? 6 : 4),
      spanZ: (cart ? 2 : .7) + random() * (cart ? 3.5 : 2.5),
      phase: random() * tau,
      speed: cart ? .48 + random() * .2 : .32 + random() * .35,
    };
  });
}

function buildBlocks(count: number) {
  const byCell = new Map<string, LoadBlock[]>();
  const random = randomSource(4_867);
  let index = 0;
  while (index < count) {
    const site = stressSites[index % stressSites.length];
    const denseSite = random() < .84;
    const extent = BASIN_HALF - 4;
    const x = denseSite ? site.x + (random() * 2 - 1) * site.width : (random() * 2 - 1) * extent;
    const z = denseSite ? site.z + (random() * 2 - 1) * site.depth : (random() * 2 - 1) * extent;
    if (reservedPoints.some((point) => Math.hypot(x - point.x, z - point.z) < 3)) continue;
    if (lanes.some(({ from, end, gutter }) => nearestSegment(x, z, from, end).distance < gutter)) continue;
    const width = .22 + random() ** 2 * .95;
    const block = {
      x, z, w: width, d: .18 + width * (.45 + random() * .5),
      h: .14 + random() ** 2 * (denseSite ? .65 : 1.25),
      color: terrainColors[Math.floor(random() * terrainColors.length)],
    };
    const key = loadCellKey(Math.floor(x / CHUNK_SIZE), Math.floor(z / CHUNK_SIZE));
    const cell = byCell.get(key);
    if (cell) cell.push(block);
    else byCell.set(key, [block]);
    index++;
  }
  return byCell;
}

export function getRoamLoad(preset: LoadPreset): Load {
  const cached = cache.get(preset);
  if (cached) return cached;
  const { actors, carts, blocks } = loadPresets[preset];
  const load = {
    actors: buildTraffic(actors, 'walker'),
    carts: buildTraffic(carts, 'cart'),
    blocksByCell: buildBlocks(blocks),
  };
  cache.set(preset, load);
  return load;
}

export function sampleTraffic(traffic: Traffic, elapsed: number) {
  const angle = traffic.phase + elapsed * traffic.speed;
  const cosine = Math.cos(angle);
  const sine = Math.sin(angle);
  return {
    x: traffic.x + cosine * traffic.spanX,
    z: traffic.z + sine * traffic.spanZ,
    yaw: Math.atan2(-sine * traffic.spanX, cosine * traffic.spanZ),
  };
}
