import type { PlazaStation } from '../../integration-lab/labRender';
import type { GroundPoint } from '../../playground/world';
import { guildDeskClerks } from './guildDeskClerks';

export type GuildDesk = 'guild-registrar' | 'guild-directory' | 'guild-board' | 'guild-ledger';
export type GuildPitchStation = `guild-pitch-${1 | 2 | 3 | 4 | 5 | 6}`;
export type GuildStation = GuildDesk | GuildPitchStation;
export type MarketWaypoint = GroundPoint & { label: string };
export type GuildPlace = PlazaStation & { id: GuildStation; district: string; kind: 'guild'; pitch?: number };
type GuildWorkBay = GroundPoint & { yaw: number; publicPoint: GroundPoint };
export type GuildDeskPlace = GuildPlace & GuildWorkBay & { id: GuildDesk; guildCostume: NonNullable<PlazaStation['guildCostume']> };

export const guildHall = { x: 12.5, z: -15.9, w: 10.8, d: 8.85 };
export const guildEntrance = { x: guildHall.x, z: -11.38 };
export const guildCrossing = { x: guildEntrance.x, z: -5.4 };
export const guildWaypost = { x: 7.7, z: -8.1 };
export const guildCourtDoor = { x: 17.82, z: -16.03 };
export const guildFrieze = { x: guildHall.x, y: 2.94, z: -19.895, width: 4.26, height: 1.38 };
export const guildCistern = { x: guildHall.x, z: -19.46, w: 1.63, d: .75 };
export const guildFreight = { x: 9.7, z: 7.1, label: 'Freight Rack' } satisfies MarketWaypoint;
export const guildWorktop = { y: .94, z: .88, w: 2.30, d: .57 };

function workBay(side: -1 | 1, z: number): GuildWorkBay {
  const x = guildHall.x + side * 3.45;
  return { x, z, yaw: -side * Math.PI / 2, publicPoint: { x: x - side * 1.85, z } };
}

export const guildWorkBays: Readonly<Record<GuildDesk, GuildWorkBay>> = {
  'guild-registrar': workBay(-1, -13.64),
  'guild-directory': workBay(1, -13.64),
  'guild-board': workBay(-1, -18.0),
  'guild-ledger': workBay(1, -18.0),
};

const desks = [
  { id: 'guild-registrar', service: 'Registrar',
    color: 0xe1ac6a, palette: 'ochre', guildCostume: 'registrar', conversationStyle: 'steady' },
  { id: 'guild-directory', service: 'Shop Directory',
    color: 0x89c4b4, palette: 'sage', guildCostume: 'directory', conversationStyle: 'warm' },
  { id: 'guild-board', service: 'Market Board',
    color: 0xd1a3bc, palette: 'indigo', guildCostume: 'crier', conversationStyle: 'bright' },
  { id: 'guild-ledger', service: 'Trade Ledger',
    color: 0xaab5cd, palette: 'indigo', guildCostume: 'comptroller', conversationStyle: 'steady' },
] as const;

const pitchPositions = [
  [21, -17.4], [25.4, -17.4], [29.8, -17.4],
  [21, -8.3], [25.4, -8.3], [29.8, -8.3],
] as const;
const awningColors = [0xc7875a, 0x629589, 0x91819d, 0x5f8099, 0xb87669, 0xa29a64];

export const guildPitches: readonly GuildPlace[] = pitchPositions.map(([x, z], index) => {
  const pitch = index + 1;
  return {
    id: `guild-pitch-${pitch}` as GuildPitchStation,
    name: `Pitch ${pitch} steward`, service: `Pitch ${pitch}`, district: 'Guild Court', kind: 'guild', pitch,
    x, z, color: awningColors[index], tint: 0xe9c8a6, palette: 'original', yaw: pitchFacing(pitch) < 0 ? Math.PI - .17 : .17,
  };
});

export const guildDesks: readonly GuildDeskPlace[] = desks.map((desk) => ({
  ...desk, ...guildWorkBays[desk.id], portraitYaw: guildWorkBays[desk.id].yaw,
  name: guildDeskClerks[desk.id].name, district: 'Traders Guild', kind: 'guild',
}));
export const guildPlaces = [...guildDesks, ...guildPitches];

export function pitchFacing(pitch?: number) {
  return (pitch ?? 0) > 3 ? -1 : 1;
}

export const guildMainApproach = [
  { x: 6.85, z: guildCrossing.z, w: 16.4, d: 4.7 },
  { x: guildEntrance.x, z: -6.35, w: 5.2, d: 10.4 },
];

export const guildRoads = [
  ...guildMainApproach,
  { x: 5.65, z: -12.3, w: 2.5, d: 8.1 },
  { x: 21.2, z: -10.35, w: 21.5, d: 2.95 },
  { x: 12.5, z: -16.25, w: 4.1, d: 9.05 },
  { x: 25.4, z: -13.05, w: 13.9, d: 2.3 },
  { x: 18.95, z: -13.55, w: 1.85, d: 7.5 },
  { x: 16.98, z: guildCourtDoor.z - .28, w: 8.5, d: 2.44 },
  { x: 25.4, z: -5.4, w: 13.3, d: 2.1 },
  { x: 23.18, z: -10.2, w: 1.42, d: 13.45 },
  { x: 27.61, z: -10.2, w: 1.42, d: 13.45 },
];

export const guildGatePillars = [-1, 1].flatMap((side) => [
  { x: guildEntrance.x + side * 2.33, z: guildEntrance.z, w: .73, d: .68 },
  { x: guildCourtDoor.x, z: guildCourtDoor.z + side * 1.84, w: .68, d: .73 },
]);

export const guildWalls = [
  { x: 7.17, z: -15.9, w: .52, d: 8.8, h: 3.32 },
  { x: guildCourtDoor.x, z: -12.91, w: .52, d: 2.82, h: 3.26 },
  { x: guildCourtDoor.x, z: -19.02, w: .52, d: 2.55, h: 3.15 },
  { x: 12.5, z: -20.25, w: 11.16, d: .57, h: 3.72 },
  { x: 8.76, z: -11.65, w: 3.45, d: .88, h: 1.48, front: true },
  { x: 16.24, z: -11.65, w: 3.45, d: .88, h: 1.48, front: true },
];

export const guildScreens = [
  { x: 8.33, z: -15.27, w: 1.87, d: .31, h: 1.16 },
  { x: 16.78, z: -15.29, w: 1.57, d: .32, h: 1.27 },
  { x: 8.30, z: -19.55, w: 1.69, d: .29, h: 1.04 },
  { x: 16.87, z: -19.65, w: 1.51, d: .31, h: 1.12 },
];

export const guildGalleryFrames = [-1, 1].flatMap((side) => [
  { x: guildHall.x + side * 2.16, z: -13.74, width: 2.30, yaw: -side * Math.PI / 2, entry: true },
  { x: guildHall.x + side * 2.16, z: -18.54, width: 1.95, yaw: -side * Math.PI / 2, entry: false },
]);

export const guildGalleryPiers = guildGalleryFrames.flatMap(({ x, z, width }) => [-1, 1].map((end) => ({
  x, z: z + end * (width / 2 + .26), w: .61, d: .60,
})));

export const guildParapets = [
  { x: 5.52, z: -17.16, w: 2.85, d: .48 },
  { x: 24.6, z: -2.12, w: 15.4, d: .57 },
  { x: 32.65, z: -12.3, w: .56, d: 20.9 },
  { x: 25.4, z: -22.35, w: 14.15, d: .52 },
];

export const guildAvenuePosts = [
  { ...guildWaypost, w: .48, d: .48 },
  ...[-1, 1].flatMap((side) => [-8.86, -2.7].map((z) => ({ x: guildEntrance.x + side * 2.95, z, w: .43, d: .43 }))),
];

export const guildFurniture = [
  ...guildAvenuePosts, ...guildScreens, ...guildGalleryPiers, guildCistern,
  ...guildDesks.flatMap(({ x, z, yaw }) => {
    const side = Math.sign(yaw);
    return [
      { x: x + side * guildWorktop.z, z, w: guildWorktop.d, d: guildWorktop.w },
      { x: x - side * 1.26, z, w: .67, d: 2.63 },
    ];
  }),
  ...guildPitches.flatMap(({ x, z, pitch }) => {
    const facing = pitchFacing(pitch);
    return [
      { x, z: z - 1.34 * facing, w: 2.86, d: .74 },
      ...[-1, 1].flatMap((side) => [-.52, -2.56].map((offset) => ({
        x: x + side * 1.53, z: z + offset * facing, w: .42, d: .42,
      }))),
    ];
  }),
  { x: 30.8, z: -3.1, w: 2.5, d: .87 },
];

export function guildPitchWaypoint(pitch: number, shop?: string): MarketWaypoint | undefined {
  const place = guildPitches.find((entry) => entry.pitch === pitch);
  return place && { x: place.x, z: place.z, label: shop ?? place.service };
}
