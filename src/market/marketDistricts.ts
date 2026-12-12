import type { GroundPoint } from '../playground/world';
import { guildWardName, guildWardOf } from './guildPitches';

export const marketCourts = [
  { x: 29.1, z: -12.85, spacing: 4.4, row: 4.55 },
  { x: -32, z: 2, spacing: 5.3, row: 3.7 },
  { x: 32, z: 6.5, spacing: 5.3, row: 3.65 },
  // Keep the aisle between pitches 20 and 21 aligned with the south arch.
  { x: -2.4, z: 24.2, spacing: 5.6, row: 3.8 },
] as const;

export function courtOfWard(ward: number) { return ward === 1 ? 0 : (ward - 2) % 3 + 1; }
export function pitchFacing(pitch = 1) { return (pitch - 1) % 6 < 3 ? 1 : -1; }
export function pitchSite(pitch: number) {
  const ward = guildWardOf(pitch);
  const court = marketCourts[courtOfWard(ward)];
  return { x: court.x + ((pitch - 1) % 3 - 1) * court.spacing, z: court.z - pitchFacing(pitch) * court.row,
    district: guildWardName(ward) };
}

export const districtZones = [
  { x: -29.25, z: -.25, w: 25.5, d: 29.5 },
  { x: 30.4, z: 10.6, w: 28.2, d: 26 },
  { x: -.2, z: 26, w: 37.4, d: 25.8 },
];
export const districtAvenues = [
  { x: -26, z: 4.1, w: 32.5, d: 2.7 }, { x: -22, z: -3.6, w: 3, d: 18 },
  { x: -30.7, z: -9, w: 19.4, d: 2.8 }, { x: -39.5, z: -1.9, w: 2.4, d: 17 },
  { x: 25, z: 4.1, w: 30.8, d: 3 }, { x: 20.7, z: 10.6, w: 2.8, d: 18 },
  { x: 30.5, z: 18.4, w: 21.8, d: 2.65 }, { x: 40, z: 12.2, w: 2.6, d: 15 },
  { x: .4, z: 19.2, w: 3.5, d: 15 }, { x: -.3, z: 24.2, w: 24, d: 3.3 },
  { x: -11.5, z: 29.1, w: 2.6, d: 13.6 }, { x: .1, z: 35.7, w: 25.6, d: 2.7 },
  { x: 11.5, z: 29.1, w: 2.6, d: 13.6 },
];

export const districtLandmarks = [
  { x: -38.6, z: 10.9, service: 'Glassworks', height: 5.1 },
  { x: 22.3, z: 13.7, service: 'Copper Weighyard', height: 5.1 },
  { x: 9.6, z: 18.2, service: 'Loom Court', height: 4.9 },
];
export const districtBuildings = [
  { x: -39.6, z: -11.9, w: 3.8, d: 4, h: 4.3, color: 0xba917d, trim: 0x487f7b, tower: true },
  { x: -23.7, z: 10.8, w: 4.6, d: 4, h: 3.9, color: 0xc9ab83, trim: 0x5d9290 },
  { x: 23, z: 20.7, w: 4.3, d: 3.6, h: 3.2, color: 0xb3805d, trim: 0x99703e },
  { x: 39, z: -.1, w: 4, d: 3.1, h: 4.9, color: 0xb58066, trim: 0x835851, tower: true },
  { x: -14.4, z: 18.2, w: 3.9, d: 4.5, h: 4.1, color: 0xba8c82, trim: 0x85577f },
  { x: 14, z: 36.4, w: 4, d: 3.3, h: 3.6, color: 0xcda781, trim: 0xae728c },
];
export const districtBranches = [
  { id: 'glass-depot', name: 'Nuri the lampwright', service: 'Lampwright Supply', alias: 'glasswind', district: 'Glassworks',
    x: -25.1, z: -10, color: 0x6caca4, tradeCostume: 'lampwright' },
  { id: 'copper-freight', name: 'Iman the dock porter', service: 'East Freight Dock', alias: 'rack', district: 'Copper Weighyard',
    x: 38.4, z: 17.6, color: 0xbb885a, tradeCostume: 'porter' },
  { id: 'loom-supply', name: 'Nahla the caravan dyer', service: 'Dyers’ Provisions', alias: 'windscar', district: 'Loom Court',
    x: 6, z: 35, color: 0xa77b99, tradeCostume: 'weaver' },
] as const;

export const stallBarrier = ({ x, z }: GroundPoint) => ({ x, z: z - 1.75, w: 3.7, d: 1.55 });
