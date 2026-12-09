import type { Point } from '../../free-roam/sim/types';

export const irrigationStations = {
  inlet: { x: 76, z: 7 },
  seed: { x: 79, z: -3 },
  market: { x: 96, z: -3 },
  return: { x: 87, z: 1 },
} as const;

export const irrigationPlots = {
  seed: { x: 79, z: -12, width: 7.8, depth: 9.4 },
  market: { x: 96, z: -12, width: 7.8, depth: 9.4 },
} as const;

export const irrigationChannels: Record<'header' | 'seed' | 'market' | 'return', readonly Point[]> = {
  header: [{ x: 76.95, z: 5.85 }, { x: 86.8, z: 5.85 }, { x: 86.8, z: -2 }],
  seed: [{ x: 86.8, z: -2 }, { x: 79, z: -2 }, { x: 79, z: -15.9 }],
  market: [{ x: 86.8, z: -2 }, { x: 96, z: -2 }, { x: 96, z: -15.9 }],
  return: [{ x: 86.8, z: -2 }, { x: 90.6, z: -2 }, { x: 90.6, z: 1.77 }, { x: 87.95, z: 1.77 }],
};
