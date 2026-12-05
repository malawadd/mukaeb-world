import type { Group } from 'three';
import { prism } from '../rig';

type Outline = readonly (readonly [number, number])[];

/** Makes an XZ-plane plate that can be hinged by its containing wing joint. */
export function wingPlate(parent: Group, side: number, outline: Outline, height: number, depth: number, color: string) {
  const plate = prism(parent, outline.map(([x, z]) => [x * side, z]), depth, color);
  plate.rotation.x = Math.PI / 2;
  plate.position.y = height;
  return plate;
}

export function wingStripe(parent: Group, side: number, outline: Outline, color: string, height = .043) {
  wingPlate(parent, side, outline, height, .012, color);
}
