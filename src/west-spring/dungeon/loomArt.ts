import type { PropGroup } from '../../free-roam/renderers/storybookKit';
import type { SpringScenery } from '../rendererTypes';
import { loomDressing } from './loomArtDress';
import { loomCrew, mothPerches, prismMoth } from './loomArtFauna';
import { floor } from './loomArtKit';
import { machineMotion } from './loomArtMachine';
import { mirrorArt, opticalPaths, receiverArt, tuningArtifacts } from './loomArtOptics';
import { loomRoom } from './loomArtRoom';
import { loomFixtures, loomStations, socketsArt } from './loomArtStations';
import { loomLayout as layout, loomOpticalY } from './loomLayout';
import type { LoomState } from './loomState';

const { x: halfWidth, z: halfDepth } = layout.bounds;
const stationPlan = { ...layout.stations, head: layout.emitter, amberEye: layout.receivers.amber, blueEye: layout.receivers.blue };
const fixtures = loomFixtures(stationPlan);
const masonry = loomRoom(halfWidth, halfDepth);
const dressing = loomDressing(halfWidth, halfDepth);
const chapter: SpringScenery = {
  ...masonry,
  surfaces: [...masonry.surfaces, ...dressing.surfaces],
  art: [...masonry.art, ...dressing.art, ...loomStations(stationPlan, loomOpticalY), ...socketsArt(Object.values(layout.pins)), ...mothPerches()],
  heightAt: floor,
  blocked(at, radius, height) {
    if (height > 1 && (Math.abs(at.x) + radius > halfWidth || Math.abs(at.z) + radius > halfDepth)) return true;
    if (height <= 1 && at.y < 9.65 && (Math.abs(at.x) + radius > halfWidth - .18 || Math.abs(at.z) + radius > halfDepth - .18)) return true;
    return fixtures.some(fixture => at.y < fixture.height && at.y + height > 0 &&
      Math.abs(at.x - fixture.x) < fixture.halfWidth + radius && Math.abs(at.z - fixture.z) < fixture.halfDepth + radius);
  },
};

export function loomScenery(_room?: 'workshop'): SpringScenery { return chapter; }

export function loomEffects({ loom: state }: { loom: LoomState }, reduced: boolean): PropGroup[] {
  return [
    ...opticalPaths(state, reduced), ...state.mirrors.flatMap(mirror => mirrorArt(mirror, state)),
    ...tuningArtifacts(state), ...(['amber', 'blue', 'lift', 'diffuser'] as const).map(target => receiverArt(state, target)),
    ...machineMotion(state, reduced), ...prismMoth(state, reduced), ...loomCrew(state, reduced),
  ];
}
