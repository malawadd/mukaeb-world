import { districtAvenues, districtBuildings, districtLandmarks, districtBranches, districtZones, stallBarrier } from './marketDistricts';
import { marketSpecialists } from './marketSpecialists';
import { marketDefinition } from './protocol';
import { guildEntrance, guildFurniture, guildGatePillars, guildHall, guildParapets, guildRoads, guildWalls } from './guild/guildLayout';

export { guildMainApproach } from './guild/guildLayout';

export const marketBounds = { minX: -42, maxX: 44.5, minZ: -31.3, maxZ: 38.9 };
export const marketSpawn = { x: .4, z: 8.5 };

export type Footprint = { x: number; z: number; w: number; d: number };
export type MarketBuilding = Footprint & { h: number; color: number; trim: number; tower?: boolean };

export const marketWalkZones: readonly Footprint[] = [
  { x: 0, z: -1.6, w: 34, d: 30.8 },
  ...districtZones,
  { x: 13.5, z: -16.85, w: 15.2, d: 28.9 },
  { x: 28.45, z: -13.65, w: 15.7, d: 22.5 },
];

const teal = 0x39787c;
const rust = 0xb36c49;
const buff = 0xd5a47d;

export const bankHall = { x: 0, z: -14.7, w: 11.4, d: 9.6, h: 7.45, color: 0xe4b77e, trim: teal, tower: true };
export const waterCourt = { x: -3.7, z: 2.85, w: 2.65, d: 1.75 };
export const meetingTables = [
  { x: 4.65, z: 2.35, w: 1.06, d: 1.06, name: 'Tea court' },
  { x: -5.5, z: 11.4, w: 1.06, d: 1.06, name: 'Date garden' },
];
export const gardenSeat = { x: meetingTables[1].x, z: meetingTables[1].z - 1.65, w: 4.83, d: .68 };
export const marketPalms = [
  [-5.94, -8.45], [5.94, -8.45], [-11.84, -1.7], [10.76, -2.24], [-6.65, 4.4],
  [-41.2, -6.6], [-36.3, -13.86], [-24, -13.2], [-21, 8.7], [26.4, 14.23], [41.8, 12.36],
  [23.1, 2.81], [34.17, -.71], [-9.16, 31.51], [7.66, 32.4], [-14.86, 27.11], [14.21, 23.8],
];
export const porchPalms = [[8.40, 12.03], [-11.5, -4.3], [12.35, 2.41]];

export const marketBuildings: readonly MarketBuilding[] = [
  ...districtBuildings,
  { x: -9.2, z: -7.75, w: 5.2, d: 4.35, h: 4.65, color: 0xb07560, trim: teal },
  { x: -13.8, z: -8.8, w: 3.9, d: 5.4, h: 6.45, color: rust, trim: 0x6e5974, tower: true },
  { x: 16.85, z: .26, w: 2.65, d: 3.34, h: 3.52, color: 0xcb9669, trim: 0x786080 },
  { x: -15.5, z: .15, w: 4.3, d: 4.8, h: 4.65, color: 0xbe8a61, trim: 0x548c87 },
  { x: 14.8, z: 7.42, w: 4.45, d: 4.15, h: 2.65, color: 0xb57853, trim: 0xb4904d },
  { x: -14.8, z: 9.32, w: 3.5, d: 3.4, h: 3.05, color: 0xbc8f72, trim: 0x705e7c },
  { x: -10.5, z: -15.6, w: 5.05, d: 3.7, h: 4.6, color: 0xca9474, trim: teal },
  { x: 26.2, z: -26.7, w: 5.5, d: 3.7, h: 4.2, color: buff, trim: 0xb37b58 },
  { x: 31.9, z: -26.7, w: 4.3, d: 4.75, h: 5.3, color: rust, trim: teal, tower: true },
];

export const townRoads: readonly Footprint[] = [
  { x: .4, z: 5.1, w: 5.65, d: 24.7 },
  { x: -.6, z: -.05, w: 26.6, d: 3.85 },
  { x: 0, z: -6.05, w: 11.7, d: 7.8 },
  { x: -.3, z: 7.13, w: 24.5, d: 2.5 },
  { x: -16.72, z: 6.48, w: 11.8, d: 2.29 },
  { x: -11.6, z: 2.48, w: 2.25, d: 10.7 },
  { x: 11.4, z: 1.5, w: 2.36, d: 12.4 },
  { x: 7.5, z: -8.75, w: 4, d: 4.5 },
  { x: 4.65, z: 3.05, w: 5.42, d: 4.25 },
  { x: -5.5, z: 10.58, w: 6.88, d: 5.62 },
  ...guildRoads, ...districtAvenues,
];

const { glasswind, windscar, stall, rack, faucet } = marketDefinition.positions;

export const marketObstacles: readonly Footprint[] = [
  bankHall, ...marketBuildings, waterCourt, ...meetingTables, gardenSeat,
  ...[...marketPalms, ...porchPalms].map(([x, z]) => ({ x, z, w: .47, d: .47 })),
  ...[...districtBranches, ...Object.values(marketSpecialists)].map(stallBarrier),
  ...districtLandmarks.map(({ x, z }) => ({ x, z, w: 2.7, d: 2.4 })),
  ...[-1, 1].map((side) => ({ x: .4 + side * 2.86, z: 15.5, w: 1.25, d: 1.46 })),
  ...guildWalls, ...guildGatePillars, ...guildParapets, ...guildFurniture,
  { x: glasswind.x, z: glasswind.z - 2.05, w: 3.6, d: 1.45 },
  { x: windscar.x, z: windscar.z - 2.15, w: 3.3, d: 1.24 },
  { x: stall.x, z: stall.z - 1.65, w: 3.5, d: 1.08 },
  { x: rack.x, z: rack.z + 1.55, w: 4.15, d: 1.25 },
  { x: faucet.x + 1.65, z: faucet.z, w: 1.12, d: 3.55 },
  { x: 11.65, z: 10.8, w: 1.4, d: 1.65 },
  { x: -10.9, z: 10.9, w: 1.45, d: .94 },
];

export const marketLandmarks = { waterCourt, hall: bankHall, guildHall, guildEntrance, gate: { x: .4, z: 15.5 } };
