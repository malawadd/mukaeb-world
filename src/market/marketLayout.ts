import { marketDefinition } from './protocol';
import { guildEntrance, guildFurniture, guildGatePillars, guildHall, guildParapets, guildRoads, guildWalls } from './guild/guildLayout';

export { guildMainApproach } from './guild/guildLayout';

export const marketBounds = { minX: -17, maxX: 32.4, minZ: -22.1, maxZ: 13.8 };
export const marketSpawn = { x: .4, z: 8.5 };

export type Footprint = { x: number; z: number; w: number; d: number };
export type MarketBuilding = Footprint & { h: number; color: number; trim: number; tower?: boolean };

export const marketWalkZones: readonly Footprint[] = [
  { x: 0, z: -1.6, w: 34, d: 30.8 },
  { x: 19.65, z: -12.25, w: 25.5, d: 19.7 },
];

const teal = 0x39787c;
const rust = 0xb36c49;
const buff = 0xd5a47d;

export const bankHall = { x: 0, z: -13.4, w: 8, d: 6.5, h: 5.75, color: 0xcc9b73, trim: teal, tower: true };
export const waterCourt = { x: -3.7, z: 2.85, w: 2.65, d: 1.75 };

export const marketBuildings: readonly MarketBuilding[] = [
  { x: -9.2, z: -7.75, w: 5.2, d: 4.35, h: 4.65, color: 0xb07560, trim: teal },
  { x: -13.8, z: -8.8, w: 3.9, d: 5.4, h: 6.45, color: rust, trim: 0x6e5974, tower: true },
  { x: 16.85, z: 1.2, w: 2.65, d: 4.35, h: 3.52, color: 0xcb9669, trim: 0x786080 },
  { x: -15.5, z: .9, w: 4.3, d: 5.3, h: 4.65, color: 0xbe8a61, trim: 0x548c87 },
  { x: 14.8, z: 7.1, w: 4.45, d: 4.9, h: 2.65, color: 0xb57853, trim: 0xb4904d },
  { x: -14.8, z: 8.9, w: 3.5, d: 4.07, h: 3.05, color: 0xbc8f72, trim: 0x705e7c },
  { x: -10.5, z: -15.6, w: 5.05, d: 3.7, h: 4.6, color: 0xca9474, trim: teal },
  { x: 22.5, z: -22.9, w: 5.5, d: 3.7, h: 4.2, color: buff, trim: 0xb37b58 },
  { x: 28.2, z: -23.7, w: 4.3, d: 4.75, h: 5.3, color: rust, trim: teal, tower: true },
];

export const townRoads: readonly Footprint[] = [
  { x: .4, z: 5.1, w: 5.0, d: 24.7 },
  { x: -.6, z: -.05, w: 25.6, d: 3.45 },
  { x: 0, z: -4.55, w: 8.7, d: 4.6 },
  { x: -.3, z: 7.13, w: 24.5, d: 2.5 },
  { x: -11.6, z: 2.48, w: 2.25, d: 10.7 },
  { x: 11.4, z: 1.5, w: 2.36, d: 12.4 },
  { x: -5.55, z: -10.25, w: 2.2, d: 10.8 },
  { x: 5.8, z: -10.20, w: 2.27, d: 11.35 },
  ...guildRoads,
];

const { glasswind, windscar, stall, rack, faucet } = marketDefinition.positions;

export const marketObstacles: readonly Footprint[] = [
  bankHall, ...marketBuildings, waterCourt,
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
