import type { Monument, Position } from '../free-roam/sim/types';
import { buildWestSpringArchitecture } from './architecture';
import { caravanMarketArt, caravanMarketSolids, caravanMarketSurfaces } from './caravanMarket';
import { charterOutpostArt, charterOutpostSolids } from './charterOutposts';
import { charterRoads } from './charterRoads';
import { ashglassHubArt } from './dungeon/kilnHubArt';
import { orchardHubArt, orchardHubSolids } from './dungeon/orchardHubArt';
import { lanternHubArt, lanternHubSolids } from './dungeon/lanternHubArt';
import { loomHubArt, loomHubSolids } from './dungeon/loomHubArt';
import { gorgeHubArt, gorgeHubSolids } from './dungeon/gorgeHubArt';
import { crownHubArt, crownHubSolids } from './dungeon/crownHubArt';
import { marshHubArt, marshHubSolids } from './dungeon/marshHubArt';
import { hollowHubArt, hollowHubSolids } from './dungeon/hollowBellHubArt';
import { threadglassHubArt, threadglassHubSolids } from './dungeon/threadglassHubArt';
import { commonDrawHubArt, commonDrawHubSolids } from './dungeon/commonDrawHubArt';
import { mothglassHubArt, mothglassHubSolids } from './dungeon/mothglassHubArt';
import { undertowHubArt } from './dungeon/vaultHubArt';
import { buildCliffIntake } from './cliffIntake';
import { springCourts } from './courtPaths';
import { westSpringGroveArt, westSpringGroveSolids, westSpringGroveSurfaces } from './grove';
import { eastOrchardArt, eastOrchardSolids, eastOrchardSurfaces } from './lowerOrchard';
import { kilnCourtArt, kilnCourtSolids, kilnCourtSurfaces } from './kilnCourt';
import { irrigationArt, irrigationSolids } from './quest/irrigationArt';
import { reedmereArt, reedmereShades, reedmereSolids, reedmereSurfaces } from './reedmere';
import type { SpringScenery } from './rendererTypes';
import { springHeightAt, springLimits, springTiles } from './terrain';
import { springWaterSurfaces, springWaterworks, springWorksSolids } from './waterworks';
import { springWorkSolids, springWorkyard } from './worksites';

const architecture = buildWestSpringArchitecture(springHeightAt);
const intake = buildCliffIntake(springHeightAt);
const solids = [...architecture.solids, ...westSpringGroveSolids(springHeightAt), ...springWorksSolids, ...springWorkSolids,
  ...caravanMarketSolids, ...eastOrchardSolids, ...intake.solids, ...irrigationSolids, ...kilnCourtSolids, ...charterOutpostSolids, ...reedmereSolids,
  ...orchardHubSolids, ...lanternHubSolids, ...loomHubSolids, ...gorgeHubSolids, ...crownHubSolids, ...marshHubSolids, ...hollowHubSolids,
  ...threadglassHubSolids, ...commonDrawHubSolids, ...mothglassHubSolids];
const cellSize = 8;
const cell = (coordinate: number) => Math.floor(coordinate / cellSize);
const key = (x: number, z: number) => x * 64 + z;
const grid = new Map<number, Monument[]>();
for (const item of solids) {
  for (let z = cell(item.z - item.d * .5); z <= cell(item.z + item.d * .5); z++) {
    for (let x = cell(item.x - item.w * .5); x <= cell(item.x + item.w * .5); x++) {
      const id = key(x, z), bucket = grid.get(id);
      if (bucket) bucket.push(item);
      else grid.set(id, [item]);
    }
  }
}

function intersects(point: Position, radius: number, height: number, item: Monument) {
  if (point.y >= item.y + item.h || point.y + height <= item.y) return false;
  const dx = Math.max(0, Math.abs(point.x - item.x) - item.w * .5);
  const dz = Math.max(0, Math.abs(point.z - item.z) - item.d * .5);
  return dx * dx + dz * dz < radius * radius;
}

export function springBlocked(point: Position, radius: number, height: number) {
  for (let z = cell(point.z - radius); z <= cell(point.z + radius); z++) {
    for (let x = cell(point.x - radius); x <= cell(point.x + radius); x++) {
      if (grid.get(key(x, z))?.some((item) => intersects(point, radius, height, item))) return true;
    }
  }
  return false;
}

export function outsideSpring(x: number, z: number, radius: number) {
  return Math.abs(x) + radius >= springLimits.x || z - radius <= springLimits.north || z + radius >= springLimits.south;
}

export const springScenery: SpringScenery = {
  tiles: springTiles, heightAt: springHeightAt, blocked: springBlocked,
  art: [...springCourts, ...springWaterworks, ...architecture.art, ...springWorkyard, ...caravanMarketArt, ...westSpringGroveArt(springHeightAt),
    ...eastOrchardArt, ...intake.art, ...irrigationArt, ...kilnCourtArt, ...charterOutpostArt, ...charterRoads, ...reedmereArt,
    ...undertowHubArt, ...ashglassHubArt, ...orchardHubArt, ...lanternHubArt, ...loomHubArt, ...gorgeHubArt, ...crownHubArt, ...marshHubArt,
    ...hollowHubArt, ...threadglassHubArt, ...commonDrawHubArt, ...mothglassHubArt],
  surfaces: [...springWaterSurfaces, ...caravanMarketSurfaces, ...westSpringGroveSurfaces(springHeightAt), ...eastOrchardSurfaces,
    ...intake.surfaces, ...kilnCourtSurfaces, ...reedmereSurfaces], shades: reedmereShades,
};
