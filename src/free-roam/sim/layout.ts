import { groundHeight, OUTER_ROAD, RIDGE_TRAIL } from './terrain';
import { SPINE_GRADED_PATHS } from './spineTerrain';
import { storybookSolids } from './storybookSolids';
import type { Monument, Npc, Point, Road, Zone } from './types';

export const POINTS = {
  spawn: { x: -4, z: 15 },
  horse: { x: 3, z: 13 },
  cart: { x: 9, z: 13 },
  portal: { x: 43, z: -50 },
  portalReturn: { x: 43, z: -47.5 },
  dungeonSpawn: { x: 0, z: 17 },
  dungeonExit: { x: 0, z: 20 },
  roadCheckpoint: { x: -1, z: 29 },
  ridgeCheckpoint: { x: 72, z: -100 },
} satisfies Record<string, Point>;

export const SHUTTLE_STOPS = [
  { x: -10, z: 12, name: 'Caravan Court' },
  { x: 34, z: -30, name: 'Canyon Crossing' },
  { x: 63, z: 29, name: 'East Waystation' },
] as const;

export const SHUTTLE_ROUTE = [
  { ...SHUTTLE_STOPS[0], stop: 0 },
  { x: -11, z: 29, stop: null }, { x: 30, z: 29, stop: null },
  { x: 34, z: 14, stop: null },
  { ...SHUTTLE_STOPS[1], stop: 1 },
  { x: 52, z: -28, stop: null }, { x: 65, z: -17, stop: null },
  { ...SHUTTLE_STOPS[2], stop: 2 },
  { x: -11, z: 29, stop: null },
] as const;

export const ROADS: readonly Road[] = [
  { id: 'outer-road', kind: 'wagon', width: 7.6, points: OUTER_ROAD },
  { id: 'caravan-route', kind: 'wagon', width: 5, points: SHUTTLE_ROUTE.concat([SHUTTLE_ROUTE[0]]) },
  { id: 'canyon-cut', kind: 'canyon', width: 2.3, points: [
    { x: -3, z: 1 }, { x: 5, z: -11 }, { x: 16, z: -17 }, { x: 20, z: -26 },
    { x: 28, z: -39 }, { x: 35, z: -46 }, { x: 43, z: -50 },
  ] },
  { id: 'amber-approach', kind: 'canyon', width: 3.2, points: [SHUTTLE_STOPS[1], POINTS.portal] },
  { id: 'ridge-trail', kind: 'ridge', width: 3.2, points: RIDGE_TRAIL },
  { id: 'northwatch-trail', kind: 'canyon', width: 2.45, points: [
    { x: -18, z: 2 }, { x: -37, z: -35 }, { x: -63, z: -32 }, { x: -83, z: -40 },
    { x: -106, z: -28 }, { x: -117, z: -53 }, { x: -133, z: -81 },
  ] },
  ...SPINE_GRADED_PATHS.map((path) => ({ ...path, kind: 'ridge' as const })),
];

export const NPCS: readonly Npc[] = [
  { id: 'stablehand', name: 'Nima · Stablehand', zone: 'basin', x: -1.5, y: 0, z: 12, yaw: .35,
    lines: 'Try the saddle by the trough. The horse can gallop across the flats, and the reins on the east cart are yours to try. The narrow canyon is easier on foot.' },
  { id: 'driver', name: 'Bram · Cart driver', zone: 'basin', x: -12.7, y: 0, z: 11.1, yaw: .5,
    lines: 'My shuttle stops here, at Canyon Crossing, and at the East Waystation. Board while it’s stopped. You can get off at any stop.' },
  { id: 'keeper', name: 'Iris · Cistern keeper', zone: 'basin', x: 39.5, y: groundHeight(39.5, -48), z: -48, yaw: .25,
    lines: 'You can walk down into the cistern. The little stone sentries patrol both rooms. Watch for the wind-up before they lunge, and swing at the crumbly gate to open the inner chamber.' },
];

export const BASIN_LANDMARKS = [
  { id: 'settlement', name: 'Caravan Court', x: -3, z: 12 },
  { id: 'crossing', name: 'Canyon Crossing', x: 34, z: -30 },
  { id: 'dungeon', name: 'Amber Cistern', ...POINTS.portal },
  { id: 'ridge', name: 'Windscar Ridge', x: 120, z: -124 },
  { id: 'east', name: 'East Waystation', x: 63, z: 29 },
  { id: 'salt', name: 'Glasswind Flats', x: 55, z: 121 },
] as const;

function block(id: string, kind: Monument['kind'], x: number, z: number, w: number, h: number, d: number, color: number, y = groundHeight(x, z)): Monument {
  return { id, kind, x, y, z, w, h, d, color };
}

const sand = 0x9e6b47;
const ochre = 0xc88b56;
const teal = 0x407a71;
const bronze = 0x8b603e;

function shelter(id: string, x: number, z: number, w: number, d: number, color: number) {
  const ground = groundHeight(x, z);
  return [
    block(`${id}-wall`, 'building', x, z, w, 3.4, d, ochre, ground),
    block(`${id}-cap`, 'roof', x, z, w + 1, .44, d + 1, color, ground + 3.4),
    block(`${id}-tier`, 'roof', x, z, w * .68, .5, d * .66, sand, ground + 3.84),
  ];
}

const basinBlocks = [
  ...shelter('caravan-house', -17, 4, 8, 5, teal),
  ...shelter('workshop', 6, 1, 6.5, 5.2, 0x9b4b37),
  ...shelter('north-store', -9, -5, 7, 5, 0x9b4b37),
  ...shelter('stable', 8, 7, 7, 3.6, teal),
  ...shelter('east-store', 71, 22.4, 8, 4.5, teal),
  ...shelter('crossing-house', 43, -34, 5, 5, teal),
  block('horse-trough', 'building', .6, 9.8, 2.5, .55, 1.15, teal),
  block('court-flag-left', 'trim', -22, 20, .4, 4.6, .4, teal),
  block('court-flag-right', 'trim', 15, 17, .4, 4.6, .4, teal),
  block('canyon-west-one', 'rock', 3, -18, 8, 8.4, 8, sand),
  block('canyon-west-two', 'rock', 12, -27, 6.7, 10.8, 13, sand),
  block('canyon-east-one', 'rock', 17.5, -9.4, 7.3, 9.8, 9, ochre),
  block('canyon-east-two', 'rock', 24, -20, 5.2, 12, 8.5, ochre),
  block('canyon-west-high', 'rock', 12.5, -28, 3.6, 4.3, 8.4, ochre, 10.8),
  block('canyon-east-high', 'rock', 25, -21.2, 3.3, 3, 5.6, sand, 12),
  block('cistern-face-left', 'wall', 39, -51.3, 3.5, 5.4, 2.6, sand),
  block('cistern-face-right', 'wall', 46.5, -51.3, 3.5, 5.4, 2.6, sand),
  block('cistern-lintel', 'roof', 42.75, -51.3, 10.4, .8, 2.75, teal, 5.25),
  block('cistern-crest', 'roof', 42.75, -51.3, 5.8, .7, 2.25, ochre, 6.05),
  block('cistern-dark-door', 'wall', 43, -52.75, 4.2, 4.4, .28, 0x3c3739),
  block('ridge-beacon-one', 'trim', 80, -87, .46, 3, .46, teal),
  block('ridge-beacon-two', 'trim', 66.8, -103, .46, 3, .46, teal),
  block('ridge-beacon-three', 'trim', 122.5, -124, .9, 4.6, .9, teal),
];

function cisternBlock(id: string, x: number, z: number, w: number, h: number, d: number, color = bronze, y = 0): Monument {
  return block(id, 'wall', x, z, w, h, d, color, y);
}

const cisternBlocks = [
  cisternBlock('cistern-west', -12.7, 0, 1.3, 4.6, 43),
  cisternBlock('cistern-east', 12.7, 0, 1.3, 4.6, 43),
  cisternBlock('cistern-north', 0, -20.6, 25.6, 4.6, 1.3),
  cisternBlock('cistern-south-left', -7.2, 21, 10.5, 4.6, 1.3),
  cisternBlock('cistern-south-right', 7.2, 21, 10.5, 4.6, 1.3),
  cisternBlock('divider-west', -7.4, 0, 10, 4.4, 1.15),
  cisternBlock('divider-east', 7.4, 0, 10, 4.4, 1.15),
  cisternBlock('first-pillar', -6, 10, 1.2, 4.5, 1.2, ochre),
  cisternBlock('second-pillar', 6, 10, 1.2, 4.5, 1.2, ochre),
  cisternBlock('third-pillar', -6, -10, 1.2, 4.5, 1.2, ochre),
  cisternBlock('fourth-pillar', 6, -10, 1.2, 4.5, 1.2, ochre),
  cisternBlock('cistern-core', 0, -18, 3.5, .72, 2.45, teal),
  block('lower-room-roof', 'roof', 0, 10.45, 25, .55, 21, sand, 4.55),
  block('upper-room-roof', 'roof', 0, -10.25, 25, .55, 20.5, sand, 4.55),
];

export const ZONE_BLOCKS: Record<Zone, readonly Monument[]> = {
  basin: [...basinBlocks, ...storybookSolids.basin], cistern: [...cisternBlocks, ...storybookSolids.cistern],
};
