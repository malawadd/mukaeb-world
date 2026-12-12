import { courtOfWard, pitchSite, pitchFacing } from '../marketDistricts';
import { guildPitchLimit, guildWardOf } from '../guildPitches';
import type { GuildShop } from '../guildProtocol';
import type { PlazaStation } from '../../integration-lab/labRender';
import type { GroundPoint } from '../../playground/world';
import { guildDeskClerks } from './guildDeskClerks';

export type GuildDesk = 'guild-registrar' | 'guild-directory' | 'guild-board' | 'guild-ledger';
export type GuildPitchStation = `guild-pitch-${number}`;
export type GuildStation = GuildDesk | GuildPitchStation;
export type MarketWaypoint = GroundPoint & { label: string; ward?: number };
export type GuildPlace = PlazaStation & { id: GuildStation; district: string; kind: 'guild'; pitch?: number; packed?: boolean; decor?: NonNullable<GuildShop['appearance']>['decor'] };
type GuildWorkBay = GroundPoint & { yaw: number; publicPoint: GroundPoint };
export type GuildDeskPlace = GuildPlace & GuildWorkBay & { id: GuildDesk; guildCostume: NonNullable<PlazaStation['guildCostume']> };

// The long north axis meets the carters' court in the middle of four open work bays.
export const guildHall = { x: 13.5, z: -21.2, w: 14.8, d: 19.6 };
export const guildEntrance = { x: guildHall.x, z: guildHall.z + guildHall.d / 2 };
export const guildCrossing = { x: guildEntrance.x, z: -5.4 };
export const guildWaypost = { x: 7.7, z: -8.1 };
export const guildCourtDoor = { x: 20.64, z: guildHall.z };
export const guildGoodsLane = { x: 22.1, z: -12.85 };
export const guildFrieze = { x: guildHall.x, y: 4, z: -30.32, width: 6.35, height: 2.06 };
export const guildCistern = { x: guildHall.x, z: -29.56, w: 4.22, d: 1.62 };
export const guildFreight = { x: 9.7, z: 7.1, label: 'Freight Rack' } satisfies MarketWaypoint;
export const guildWorktop = { y: .94, z: .88, w: 2.30, d: .57 };

function workBay(side: -1 | 1, z: number): GuildWorkBay {
  const x = guildHall.x + side * 5.05;
  return { x, z, yaw: -side * Math.PI / 2, publicPoint: { x: x - side * 1.85, z } };
}

export const guildWorkBays: Readonly<Record<GuildDesk, GuildWorkBay>> = {
  'guild-registrar': workBay(-1, -16.1),
  'guild-directory': workBay(1, -16.1),
  'guild-board': workBay(-1, -26.3),
  'guild-ledger': workBay(1, -26.3),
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

const awningColors = [
  [0xc7875a, 0x629589, 0x91819d, 0x5f8099, 0xb87669, 0xa29a64],
  [0x448881, 0x5e8492, 0x829b85, 0x39827f, 0x688c98, 0x79958f],
  [0xa95e46, 0xb58a58, 0xac795a, 0xa56d49, 0xbf8554, 0x976749],
  [0x8a6080, 0xaa778e, 0x85739c, 0xa86179, 0x88758e, 0xb87f83],
];
export function guildPitchPlace(pitch: number, shop?: Pick<GuildShop, 'name' | 'agent' | 'appearance' | 'status' | 'packed'>): GuildPlace {
  const site = pitchSite(pitch);
  const active = shop?.status === 'active' && !shop.packed;
  return {
    id: `guild-pitch-${pitch}`, ...site, kind: 'guild', pitch, packed: shop?.packed,
    name: active ? shop.agent : `Pitch ${pitch} noticeboard`, service: shop?.packed ? `${shop.name} · Packed` : active ? shop.name : `Pitch ${pitch}`,
    color: awningColors[courtOfWard(guildWardOf(pitch))][(pitch - 1) % 6], vacant: !active, decor: active ? shop.appearance?.decor ?? 'woven' : undefined,
    tradeVariant: active ? (pitch - 1) % 8 : undefined,
    tradeCostume: active ? shop.appearance?.outfit ?? 'apron' : undefined,
    yaw: pitchFacing(pitch) < 0 ? Math.PI - .17 : .17,
  };
}
export const guildPitches = Array.from({ length: 24 }, (_, i) => guildPitchPlace(i + 1));
export { pitchFacing };

export const guildDesks: readonly GuildDeskPlace[] = desks.map((desk) => ({
  ...desk, ...guildWorkBays[desk.id], portraitYaw: guildWorkBays[desk.id].yaw,
  name: guildDeskClerks[desk.id].name, district: 'Traders Guild', kind: 'guild',
}));
export const guildPlaces = [...guildDesks, ...guildPitches];

export const guildMainApproach = [
  { x: 7.35, z: guildCrossing.z, w: 17.8, d: 4.7 },
  { x: guildEntrance.x, z: -6.35, w: 6.2, d: 10.4 },
];

export const guildRoads = [
  ...guildMainApproach,
  { x: 24, z: -10.1, w: 23, d: 2.7 },
  { x: guildEntrance.x, z: -21.2, w: 5.92, d: 19.6 },
  { x: 29.1, z: guildGoodsLane.z, w: 14.6, d: 3.4 },
  { x: guildGoodsLane.x, z: -13.55, w: 2.3, d: 18.8 },
  { x: 27.25, z: guildCourtDoor.z, w: 14.58, d: 3.18 },
  { x: 26.10, z: -5.4, w: 18.3, d: 2.1 },
  { x: 26.90, z: -13.1, w: 1.42, d: 16.2 },
  { x: 31.30, z: -13.1, w: 1.42, d: 16.2 },
];

export const guildGatePillars = [-1, 1].flatMap((side) => [
  { x: guildEntrance.x + side * 3.67, z: -12.11, w: 1.34, d: 1.4 },
  { x: guildEntrance.x + side * 6.49, z: -12.39, w: 1.72, d: 1.72 },
  { x: guildCourtDoor.x, z: guildCourtDoor.z + side * 2.25, w: .86, d: .72 },
]);

export const guildWalls: (GroundPoint & { w: number; d: number; h: number; front?: boolean })[] = [
  { x: 6.37, z: -21.2, w: .54, d: 18.74, h: 5.34 },
  { x: guildCourtDoor.x, z: -15.66, w: .52, d: 6.14, h: 5.38 },
  { x: guildCourtDoor.x, z: -27.22, w: .52, d: 6.86, h: 5.38 },
  { x: guildHall.x, z: -30.71, w: 14.8, d: .58, h: 6.85 },
  ...[-1, 1].map(side => ({ x: guildHall.x + side * 5, z: -12.22, w: 1.61, d: .96, h: 5.88, front: true })),
];

export const guildScreens = [-1, 1].flatMap(side =>
  [-18.91, -23.5].map(z => ({ x: guildHall.x + side * 5.79, z, w: 1.94, d: .36, h: 1.28 })));

export const guildGalleryFrames = guildDesks.map(({ x, z, yaw, color }) => ({
  x: x + Math.sign(yaw) * 1.66, z, width: 4.16, yaw, color,
}));

export const guildGalleryPiers = guildGalleryFrames.flatMap(({ x, z, width }) => [-1, 1].map((end) => ({
  x, z: z + end * (width / 2 + .28), w: .61, d: .60,
})));

export const guildParapets = [
  { x: 26.47, z: -2.12, w: 18.88, d: .57 },
  { x: 36.15, z: -13.36, w: .56, d: 22.94 },
  { x: 28.53, z: -24.62, w: 14.68, d: .52 },
];

export const guildAvenuePosts = [
  { ...guildWaypost, w: .48, d: .48 },
  ...[-1, 1].flatMap((side) => [-8.66, -2.7].map((z) => ({ x: guildEntrance.x + side * 3.53, z, w: .43, d: .43 }))),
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
  { x: 34, z: -3.1, w: 2.5, d: .87 },
];

export function guildPitchWaypoint(pitch: number, shop?: string): MarketWaypoint | undefined {
  if (!Number.isSafeInteger(pitch) || pitch < 1 || pitch > guildPitchLimit) return undefined;
  const { x, z } = pitchSite(pitch);
  return { x: x - 1.26, z: z + 1.28 * pitchFacing(pitch), ward: guildWardOf(pitch), label: shop ?? `Pitch ${pitch}` };
}
