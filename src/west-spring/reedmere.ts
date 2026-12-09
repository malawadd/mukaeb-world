import { buildReedmereCanal, reedmereCurrent } from './reedmereCanal';
import { buildReedmereLandscape } from './reedmereLandscape';
import { reedmereShiftArt } from './reedmereLife';
import { buildReedmereWeaving } from './reedmereWeaving';
import { springHeightAt } from './terrain';

const canal = buildReedmereCanal(springHeightAt);
const landscape = buildReedmereLandscape(springHeightAt);
const weaving = buildReedmereWeaving(springHeightAt);

export const reedmereArt = [...landscape.art, ...weaving.art, ...canal.art];
export const reedmereSolids = [...landscape.solids, ...weaving.solids, ...canal.solids];
export const reedmereSurfaces = [...landscape.surfaces, ...canal.surfaces];
export const reedmereShades = landscape.shades;

export function reedmereMotion(tick: number, reduced: boolean) {
  return [...reedmereCurrent(tick, reduced, springHeightAt), ...reedmereShiftArt(tick, reduced, springHeightAt)];
}
