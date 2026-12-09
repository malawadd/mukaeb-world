import type { PropGroup } from '../../free-roam/renderers/storybookKit';
import type { SpringScenery } from '../rendererTypes';
import { marshCrewArt } from './marshArtCrew';
import { marshFlowArt } from './marshArtFlow';
import { marshHeronArt } from './marshArtHeron';
import { marshJuveniles, marshRaftArt } from './marshArtRaft';
import { marshReserve } from './marshArtReserve';
import { marshArtStations } from './marshArtStations';
import { marshHeight, marshLayout as layout, marshWalkable } from './marshLayout';
import type { MarshState } from './marshState';

const { bounds, basin } = layout;
const reserve = marshReserve(bounds, { halfWidth: basin.x, near: basin.south, far: basin.north },
  layout.reefs.map(({ minX, maxX, minZ, maxZ }) => ({ left: minX, right: maxX, far: minZ, near: maxZ })), layout.beds.stone);
const scene: SpringScenery = {
  ...reserve, art: [...reserve.art, ...marshArtStations()], heightAt: marshHeight,
  blocked(at, radius, height) {
    if (height > 1.1 && !marshWalkable(at.x, at.z)) return true;
    return height <= 1.1 && at.y < 10.9 && (Math.abs(at.x) + radius > bounds.x - .38 || at.z - radius < -bounds.z + .15);
  },
};

export function marshScenery(): SpringScenery { return scene; }

export function marshEffects(state: MarshState, reduced: boolean): PropGroup[] {
  return [...marshFlowArt(state, reduced), ...marshRaftArt(state, reduced), ...marshJuveniles(state, reduced),
    ...marshCrewArt(state, reduced), ...marshHeronArt(state, reduced)];
}
