import { groundHeight } from './terrain';
import type { Monument } from './types';

export type SpringTerrace = Monument & { finish: 'reservoir' | 'orchard' | 'garden' | 'tower' };
const limestone = 0xd0ad85;
const bankStone = 0xb78561;

function terrace(id: string, x: number, z: number, w: number, d: number, top: number,
  finish: SpringTerrace['finish'], color = bankStone): SpringTerrace {
  const samples = [-.5, 0, .5].flatMap((col) => [-.5, 0, .5].map((row) => groundHeight(x + col * w, z + row * d)));
  const y = Math.min(top - .65, ...samples) - .35;
  return { id: `west-spring-${id}`, kind: 'building', x, y, z, w, d, h: top - y, color, finish };
}

export const springTerraces = [
  terrace('header', -136.1, 91.7, 6.8, 8.1, 27.28, 'reservoir'),
  terrace('settling-pool', -127.35, 85.9, 7.2, 5.4, 17.72, 'reservoir'),
  terrace('oasis', -118.6, 87.3, 8.4, 8.1, 6.79, 'reservoir', limestone),
  terrace('lower-orchard', -137.2, 101.65, 6.5, 3.85, 26.66, 'orchard'),
  terrace('upper-orchard', -136.6, 97.75, 5.7, 3.65, 26.2, 'orchard'),
  terrace('garden-west', -117.25, 96.95, 1.85, 2.2, 8.16, 'garden'),
  terrace('garden-east', -114.7, 96.25, 3, 3.1, 6.7, 'garden'),
  terrace('headworks-tower', -139.6, 91.25, 3.35, 3.4, 36.3, 'tower'),
];

const shelter = { x: -117.3, z: 93.25, width: 3.4, depth: 2.9 };
const pierBases = [-1, 1].flatMap((col) => [-1, 1].map((row) => {
  const { x: centerX, z: centerZ, width, depth } = shelter;
  const x = centerX + col * (width / 2 - .23), z = centerZ + row * (depth / 2 - .23);
  return { id: `west-spring-arcade-${col}-${row}`, x, z, y: groundHeight(x, z) - .08 };
}));
const shelterRoof = Math.max(...pierBases.map(({ y }) => y)) + 3.54;

export const springShelter = { ...shelter, roof: shelterRoof };
export const springShelterPiers: readonly Monument[] = pierBases.map((pier) => ({
  ...pier, kind: 'wall', w: .54, d: .58, h: shelterRoof - pier.y, color: limestone,
}));

const upperPalms: readonly [number, number, number][] = [
  [-132.3, 114.6, 6.65], [-124.3, 114.2, 6.19], [-139.1, 103.1, 5.5], [-139.4, 105.7, 6.75],
];
export const springUpperPalms: readonly Monument[] = upperPalms.map(([x, z, h], index) => ({
  id: `west-spring-upper-palm-${index}`, kind: 'trim', x, y: groundHeight(x, z) - .06, z, w: .46, d: .46, h, color: 0x7c6446,
}));

export const westSpringSolids: readonly Monument[] = [...springTerraces, ...springShelterPiers, ...springUpperPalms];
