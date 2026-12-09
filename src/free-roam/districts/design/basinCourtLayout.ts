import { groundHeight } from '../../sim/terrain';
import type { Monument } from '../../sim/types';

type TowerPlan = readonly [id: string, x: number, z: number, w: number, d: number, h: number, color: number];

const plans: readonly TowerPlan[] = [
  ['dyers-outer-house', -47.4, 12, 6.7, 7.3, 9.7, 0xb97051],
  ['west-ward-windcatcher', -48, 3.7, 5.5, 6.3, 14.8, 0xc08b62],
  ['west-ward-terrace', -50, -4.2, 6.8, 8.4, 16.7, 0xc07954],
  ['west-roof-archive', -42.8, -13.2, 6.9, 7.3, 13, 0xb47255],
  ['headrace-house', -35.35, -13.25, 5.8, 5.4, 17.9, 0xc78256],
  ['headrace-north-windcatcher', -24.8, -18.2, 6.5, 6.1, 15.6, 0xb6704a],
  ['quartermaster', -12.15, -19, 5.9, 6.3, 13.9, 0xc38c5f],
  ['headrace-store', -19.2, -17.7, 4.3, 5.5, 7.6, 0xce9b6b],
  ['caravan-loggia', -17.7, 12.34, 4.7, 4.2, 7.6, 0xbb7656],
  ['forebay-east-terrace', -21.1, 16.41, 4.3, 3.8, 9.2, 0xc98b61],
  ['west-forebay-lodge', -44.75, 20.6, 4.75, 4.5, 6.65, 0xbb8055],
];

function piece(id: string, x: number, y: number, z: number, w: number, d: number, h: number, color: number): Monument {
  return { id: `basin-court-${id}`, x, y, z, w, h, d, color, kind: 'building' };
}

export const courtTowerTiers = plans.map(([id, x, z, w, d, h, color], index) => {
  const base = groundHeight(x, z) - .58;
  const terrace = h * (index % 2 ? .48 : .61);
  return [piece(`${id}-plinth`, x, base, z, w + .18, d + .20, 1, color),
    piece(`${id}-street`, x, base + .93, z, w, d, terrace - .84, color),
    piece(`${id}-upper`, x + (index % 2 ? -.35 : .38), base + terrace + .05, z - .38,
      w * .76, d * .74, h - terrace, color)];
});

export const courtTowerCrowns = courtTowerTiers.flatMap((tiers, index) => {
  if ([0, 7, 10].includes(index)) return [];
  const { id, x, z, y, w, d, h, color } = tiers[2];
  const roomW = w * .72, roomD = d * .66, roomH = index % 3 === 0 ? 2.8 : 2.3;
  return [piece(`${id}-vent-back`, x, y + h, z - roomD * .42, roomW, roomD * .20, roomH, color),
    ...[-1, 0, 1].map((split) => piece(`${id}-vent-pier-${split}`, x + split * roomW * .44, y + h,
      z + roomD * .08, roomW * .125, roomD * .86, roomH, color)),
    piece(`${id}-vent-roof`, x, y + h + roomH, z, roomW + .49, roomD + .51, .34, 0x3e7771)];
});

export const forebayGate = { x: -31.7, z: 22.05, opening: 9.45 };

export const courtGateTowers = [-1, 1].map((side, index) => {
  const x = forebayGate.x + side * 6.13, z = forebayGate.z;
  return piece(`gate-tower-${index}`, x, groundHeight(x, z) - .28, z, 2.75, 2.75, 7.25 + index * 1.15, 0xc88758);
});

export const courtGateArch = Array.from({ length: 11 }, (_, index) => {
  const width = forebayGate.opening / 11, at = Math.abs(index - 5) / 5.8;
  const y = groundHeight(forebayGate.x, forebayGate.z) + 4.12 + Math.sqrt(1 - at * at) * 2.05;
  return piece(`gate-arch-${index}`, forebayGate.x + width * (index - 5), y, forebayGate.z,
    width + .013, 2.15, 7.31 - y, index % 2 ? 0xbb7c54 : 0xcf9164);
});

const walls = [
  [-44.55, 22.05, 4.55, 1.50, 3.05], [-48.3, 22.05, 4.3, 1.5, 3.35],
  [-50.1, 19.35, 1.58, 5.6, 3.38], [-50.1, 14.55, 1.44, 4.8, 3.47],
  [-23.15, 22.05, 4.15, 1.48, 3.10], [-19.24, 22.05, 3.85, 1.48, 3.27],
  [-17.34, 20.42, 1.50, 4.34, 3.32],
];

export const courtForebayWalls = walls.map(([x, z, w, d, h], index) =>
  piece(`wall-${index}`, x, groundHeight(x, z) - .44, z, w, d, h, index % 2 ? 0xb87952 : 0xbf8055));

export const basinCourtSolids: readonly Monument[] = [
  ...courtTowerTiers.flat(), ...courtTowerCrowns, ...courtGateTowers, ...courtGateArch, ...courtForebayWalls,
];
