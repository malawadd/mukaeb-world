import type { PropGroup } from '../../free-roam/renderers/storybookKit';
import type { SpringScenery } from '../rendererTypes';
import { gorgePeople } from './gorgeArtPeople';
import { gorgeCableEffects, gorgeCableStructures } from './gorgeArtCable';
import { gorgeWater, seepCascade, seepShore } from './gorgeArtSeep';
import { gorgeLandmarks } from './gorgeArtShelves';
import { gorgeSkimmerArt, skimmerRests, skimmerRoosts } from './gorgeArtSkimmer';
import { distantWalls, gorgeFloor, screePockets } from './gorgeArtTerrain';
import { gorgeWindEffects } from './gorgeArtWind';
import { gorgeGround, gorgeInside, gorgeLayout } from './gorgeLayout';
import type { GorgeState } from './gorgeState';

const { bounds, fins } = gorgeLayout;
const obstacles = [...fins, ...skimmerRoosts];
const lowerGround = () => bounds.minY;
const scene: SpringScenery = {
  tiles: gorgeFloor(bounds, lowerGround),
  art: [...distantWalls(bounds, lowerGround), ...screePockets(bounds, lowerGround), ...gorgeLandmarks(),
    ...skimmerRests(), ...seepShore(), seepCascade(), ...gorgeCableStructures()],
  surfaces: gorgeWater(),
  heightAt: gorgeGround,
  blocked(at, radius, height) {
    if (height > 1.1 && !gorgeInside(at, radius)) return true;
    return obstacles.some(fin => at.y < fin.y && at.y + height > bounds.minY &&
      Math.abs(at.x - fin.x) < fin.halfWidth + radius && Math.abs(at.z - fin.z) < fin.halfDepth + radius);
  },
};

export function gorgeScenery(): SpringScenery { return scene; }

export function gorgeEffects({ gorge }: { gorge: GorgeState }, reduced: boolean): PropGroup[] {
  return [...gorgeWindEffects(gorge, reduced), ...gorgeSkimmerArt(gorge, reduced), ...gorgePeople(gorge, reduced), ...gorgeCableEffects(gorge, reduced)];
}
