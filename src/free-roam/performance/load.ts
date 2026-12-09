import type { LoadPreset } from '../sceneTypes';
import { buildLoadBlocks, type LoadBlock } from './loadBlocks';
import { maxTrafficCarts, trafficPopulation } from './trafficPopulation';
import type { Traffic } from './trafficSchedule';

export { sampleTraffic, type Traffic, type TrafficActivity, type TrafficPose } from './trafficSchedule';
export { TRAFFIC_STATIONS } from './trafficStations';
export { loadCellKey, type LoadBlock } from './loadBlocks';

export const loadPresets = {
  baseline: { label: 'Baseline', actors: 0, carts: 0, blocks: 0 },
  busy: { label: 'Busy', actors: 32, carts: 8, blocks: 512 },
  dense: { label: 'Dense', actors: 96, carts: 20, blocks: 2_048 },
  max: { label: 'Max', actors: 192, carts: maxTrafficCarts, blocks: 8_192 },
} as const satisfies Record<LoadPreset, { label: string; actors: number; carts: number; blocks: number }>;

type Load = {
  actors: readonly Traffic[];
  carts: readonly Traffic[];
  blocksByCell: ReadonlyMap<string, readonly LoadBlock[]>;
};

const cache = new Map<LoadPreset, Load>();

export function getRoamLoad(preset: LoadPreset): Load {
  const cached = cache.get(preset);
  if (cached) return cached;
  const { actors, carts, blocks } = loadPresets[preset];
  const load = {
    actors: trafficPopulation(actors, 'walker'),
    carts: trafficPopulation(carts, 'cart'),
    blocksByCell: buildLoadBlocks(blocks),
  };
  cache.set(preset, load);
  return load;
}
