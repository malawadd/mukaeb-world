import { groundHeight } from './terrain';
import type { Monument, Point } from './types';
import { spillwayWalk } from './westSpringRoutes';

const stone = 0xc49671;
const terracotta = 0xaa7152;

function heightAcross(x: number, z: number, w: number, d: number) {
  const samples = [-.5, 0, .5].flatMap((col) => [-.5, 0, .5].map((row) => groundHeight(x + col * w, z + row * d)));
  return { floor: Math.min(...samples), crest: Math.max(...samples) };
}

function monument(id: string, x: number, y: number, z: number, w: number, d: number, h: number, color = stone): Monument {
  return { id: `lower-oasis-${id}`, x, y, z, w, d, h, kind: 'building', color };
}

function masonry(id: string, x: number, z: number, w: number, d: number, height: number, color = stone) {
  const { floor, crest } = heightAcross(x, z, w, d);
  return monument(id, x, floor - .12, z, w, d, crest - floor + height + .12, color);
}

const pool = { x: -97.8, z: 88.1, w: 12.6, d: 8.3 };
const poolHeights = heightAcross(pool.x, pool.z, pool.w, pool.d);
export const lowerOasisPool = { ...pool, y: poolHeights.floor - .22, rim: poolHeights.crest + .91 };
const poolCollision = [
  monument('pool-long', pool.x, lowerOasisPool.y, pool.z, pool.w, pool.d * .8, lowerOasisPool.rim - lowerOasisPool.y),
  monument('pool-wide', pool.x, lowerOasisPool.y, pool.z, pool.w * .8, pool.d, lowerOasisPool.rim - lowerOasisPool.y),
];

export const lowerOasisWaterInlet = { x: -104.2, z: 87.95, y: lowerOasisPool.rim + .02 };
export const lowerOasisCourt = { x: -101, z: 94.15, w: 8.2, d: 4.65 };
export const lowerOasisArrival: Point = { x: -105, z: 94.45 };
export const lowerOasisPath: readonly Point[] = [
  lowerOasisArrival, { x: -102.8, z: 94.45 }, { x: -101.8, z: 94.4 },
  { x: -101.8, z: 96.75 }, { x: -101.8, z: 99.5 }, { x: -103, z: 102 },
  { x: -102.15, z: 106 }, { x: -101.25, z: 109.5 }, { x: -101.0, z: 112.0 },
];
export const lowerOasisSpillwayLink: readonly Point[] = [
  spillwayWalk.at(-1)!, { x: -105.52, z: 97.5 }, { x: -105.52, z: 94.45 }, lowerOasisArrival,
];

const gate = { x: -104.25, z: lowerOasisArrival.z, opening: 3.85 };
export const lowerOasisGate = { ...gate, y: groundHeight(gate.x, gate.z) };
export const lowerOasisGatePiers = [-1, 1].map((side) =>
  masonry(`gate-${side}`, gate.x, gate.z + side * (gate.opening / 2 + .33), 1.45, .76, 3.8));

const pavilion = { x: -100.45, z: 96.8, w: 6.6, d: 2.8 };
const pierLocations = [-1, 0, 1].flatMap((column) => [-1, 1].map((row) => {
  const x = pavilion.x + column * (pavilion.w / 2 - .24), z = pavilion.z + row * (pavilion.d / 2 - .25);
  return { x, z, y: groundHeight(x, z) - .12 };
}));
const pavilionRoof = Math.max(...pierLocations.map(({ y }) => y)) + 3.44;
export const lowerOasisPavilion = { ...pavilion, roof: pavilionRoof };
export const lowerOasisPavilionPiers = pierLocations.map(({ x, y, z }, index) =>
  monument(`pavilion-pier-${index}`, x, y, z, .54, .61, pavilionRoof - y));

// This wall steps out around the far shore. Its south side leaves the wild skitter bank and den trail clear.
export const lowerOasisBanks = [
  masonry('bank-west', -104.15, 83.5, 1.28, 3.55, 1.32),
  masonry('bank-northwest', -101.7, 81.64, 4.4, 1.32, 2.35),
  masonry('bank-north', -97.54, 80.9, 4.05, 1.27, 2.81),
  masonry('bank-northeast', -93.55, 81.5, 4.21, 1.5, 2.61),
  masonry('bank-east', -90.58, 84.3, 1.33, 4.34, 1.66),
  masonry('bank-terrace-west', -103.33, 82.68, 3.0, 2.2, 1.13, terracotta),
  masonry('bank-terrace-east', -91.25, 85.75, 2.05, 3.4, 1.17, terracotta),
];

export const lowerOasisHalls = [
  masonry('measuring-tower', -93.23, 82.4, 2.8, 2.62, 8.6, terracotta),
  masonry('reed-store', -101.58, 82.63, 3.25, 2.7, 3.95),
];

const palms: readonly [number, number, number][] = [
  [-104.72, 85.45, 4.9], [-103.0, 84.51, 5.8], [-99.4, 82.95, 5.5],
  [-96.62, 82.72, 6.4], [-94.73, 84.43, 5.15], [-91.03, 87.3, 6.7], [-91.5, 91.9, 4.92],
  [-104.63, 101.21, 4.18], [-98.4, 100.1, 5.5], [-104.05, 107.8, 5.76],
  [-98.4, 106.8, 5.0], [-103.56, 112.25, 4.5], [-98.26, 111.58, 6.03],
];
export const lowerOasisPalms = palms.map(([x, z, h], index) =>
  monument(`palm-${index}`, x, groundHeight(x, z) - .06, z, .45, .46, h, 0x7c6446));

export const springLowerOasisSolids: readonly Monument[] = [
  ...poolCollision, ...lowerOasisGatePiers, ...lowerOasisPavilionPiers, ...lowerOasisBanks, ...lowerOasisHalls, ...lowerOasisPalms,
];
