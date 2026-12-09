import type { PropGroup } from '../../free-roam/renderers/storybookKit';
import type { SpringScenery } from '../rendererTypes';
import { crownThreatArt, siltbackArt } from './crownArtBeast';
import { crownCableStations } from './crownArtCable';
import { crownCrew } from './crownArtCrew';
import { crownDeckBounds, crownDeckMotion } from './crownArtDeck';
import { crownFlow } from './crownArtFlow';
import { crownRoom } from './crownArtRoom';
import { crownStations } from './crownArtStations';
import { crownHeight, crownLayout } from './crownLayout';
import type { CrownState } from './crownState';

const { bounds } = crownLayout;
const chamber = crownRoom(bounds, crownDeckBounds, crownHeight);
const scene: SpringScenery = {
  ...chamber, art: [...chamber.art, ...crownStations()], heightAt: crownHeight,
  blocked(at, radius, height) {
    if (height > 1 && (Math.abs(at.x) + radius > bounds.x || Math.abs(at.z) + radius > bounds.z)) return true;
    return at.y < 7 && (Math.abs(at.x) + radius > bounds.x + .09 || at.z - radius < -bounds.z + .08);
  },
};

export function crownScenery(): SpringScenery { return scene; }

export function crownEffects(crown: CrownState, reduced: boolean): PropGroup[] {
  return [...crownDeckMotion(crown), ...crownFlow(crown, reduced), ...crownThreatArt(crown, reduced),
    ...crownCrew(crown, reduced), ...crownCableStations(crown), siltbackArt(crown, reduced)];
}
