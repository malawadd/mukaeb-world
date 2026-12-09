import { groundHeight } from './terrain';
import type { Position, RoamSnapshot } from './types';

const approach = { x: -4, z: 19 };
export const marketGate = {
  ...approach,
  y: groundHeight(approach.x, approach.z),
  id: 'caravan-exchange-gate',
  name: 'Caravan Exchange',
  range: 2.2,
};
export const marketArch = { ...marketGate, z: marketGate.z + 1.6 };

type GateSolid = Position & { w: number; h: number; d: number };

export const marketGateSolids: readonly GateSolid[] = [
  ...[-1, 1].map((side) => ({
    x: marketArch.x + side * 1.67, y: marketArch.y, z: marketArch.z,
    w: .68, h: 2.70, d: .72,
  })),
  { x: marketArch.x, y: marketArch.y + 2.62, z: marketArch.z, w: 4.10, h: .40, d: .80 },
];

export function hasMarketGate(world: RoamSnapshot) {
  return world.zone === 'basin' && world.marketGate !== undefined;
}
