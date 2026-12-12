import type { PlazaStation } from '../integration-lab/labRender';
import type { GroundPoint, WorldInput } from '../playground/world';
import { guildDesks, guildPitchPlace, guildPlaces, type GuildPlace, type GuildStation, type MarketWaypoint } from './guild/guildLayout';
import { districtBranches } from './marketDistricts';
import { isMarketSpecialist, marketSpecialists, type SpecialistId } from './marketSpecialists';
import { guildWardPitches } from './guildPitches';
import type { GuildShop } from './guildProtocol';
import { marketCanWalk } from './marketCollision';
import { marketSpawn } from './marketLayout';
import { marketDefinition, type MarketStation } from './protocol';

export { marketBounds, marketSpawn } from './marketLayout';
export type { MarketWaypoint } from './guild/guildLayout';

type StreetPlace = PlazaStation & { id: MarketStation; district: string; kind?: 'street' };
type DistrictId = typeof districtBranches[number]['id'] | SpecialistId;
type DistrictPlace = PlazaStation & { kind: 'district'; id: DistrictId; district: string };
export type MarketPlace = StreetPlace | GuildPlace | DistrictPlace;
export type MarketWorldStation = MarketStation | GuildStation | DistrictId;

export const marketPlaces = [
  { id: 'glasswind', tradeCostume: 'scout', name: 'Glasswind outfitter', service: marketDefinition.districts[1].storefront, district: 'Glasswind',
    ...marketDefinition.positions.glasswind, color: 0x65c6bb, tint: 0xa1f7e4, palette: 'sage', yaw: .45 },
  { id: 'windscar', tradeCostume: 'apron', name: 'Windscar provisioner', service: marketDefinition.districts[0].storefront, district: 'Windscar',
    ...marketDefinition.positions.windscar, color: 0xe3a960, tint: 0xffd291, palette: 'ochre', yaw: -.45 },
  { id: 'bank', tradeCostume: 'banker', name: 'the bank teller', service: 'Town Bank', district: 'Exchange',
    ...marketDefinition.positions.bank, color: 0xf3d181, tint: 0xd3deff, palette: 'indigo', yaw: .13 },
  { id: 'stall', tradeCostume: 'jeweler', name: 'the stall clerk', service: 'Caravan Stall', district: 'Exchange',
    ...marketDefinition.positions.stall, color: 0xca9bd0, tint: 0xf5b9e4, palette: 'original', yaw: .38 },
  { id: 'rack', tradeCostume: 'foreman', name: 'the freight keeper', service: 'Freight Rack', district: 'Court Dock',
    ...marketDefinition.positions.rack, color: 0x9eba7d, tint: 0xe5ebbc, palette: 'sage', yaw: -2.63 },
  { id: 'faucet', tradeCostume: 'mint', name: 'the mint keeper', service: marketDefinition.credit.name, district: 'Caravan Gate',
    ...marketDefinition.positions.faucet, color: 0xeec684, tint: 0xffcb91, palette: 'indigo', yaw: -1.86 },
] as const satisfies readonly StreetPlace[];

const tradeCostumes = { 'glass-cutter': 'cutter', 'copper-factor': 'factor', 'loom-broker': 'tanner' } as const;
export const districtPlaces: readonly DistrictPlace[] = [
  ...districtBranches.map((s) => ({ ...s, kind: 'district' as const })),
  ...Object.entries(marketSpecialists).map(([key, s], i) => {
    const id = key as SpecialistId;
    return { ...s, id, kind: 'district' as const, service: s.name, name: s.agent, tradeCostume: tradeCostumes[id],
      color: [0x82c8bf, 0xd29762, 0xc18dac][i], yaw: .13 };
  }),
];
export const allMarketPlaces: readonly MarketPlace[] = [...marketPlaces, ...districtPlaces, ...guildPlaces];

export type VisualShop = Pick<GuildShop, 'pitch' | 'name' | 'agent' | 'appearance' | 'status' | 'packed'>;
export function projectMarketPlaces(wards: readonly number[], shops: readonly VisualShop[]) {
  const occupied = new Map(shops.map((shop) => [shop.pitch, shop]));
  return [...marketPlaces, ...districtPlaces, ...guildDesks, ...wards.flatMap((w) =>
    guildWardPitches(w).map((n) => guildPitchPlace(n, occupied.get(n))))] as readonly MarketPlace[];
}

export function marketService(id: MarketWorldStation): MarketStation | undefined {
  if (isMarketSpecialist(id)) return 'stall';
  return districtBranches.find((s) => s.id === id)?.alias ?? marketPlaces.find((s) => s.id === id)?.id;
}

const reach = 2.15;
const speed = 6.1;

export type MarketWorld<Station extends string = MarketWorldStation> = {
  player: GroundPoint & { yaw: number; walking: boolean };
  nearby: Station | null;
  open: Station | null;
  waypoint?: MarketWaypoint | null;
};

export function marketPlace(id: MarketWorldStation | null) {
  return allMarketPlaces.find((place) => place.id === id);
}

export function createMarketWorld<Station extends string = MarketWorldStation>(): MarketWorld<Station> {
  return {
    player: { ...marketSpawn, yaw: Math.PI, walking: false },
    nearby: null, open: null,
  };
}

export function stepMarket(world: MarketWorld, input: WorldInput, dt: number): MarketWorld {
  return stepMarketWithTargets(world, input, dt, allMarketPlaces);
}

type MarketTarget<Station extends string> = GroundPoint & { id: Station };

export function stepMarketWithTargets<Station extends string>(
  world: MarketWorld<Station>, input: WorldInput, dt: number, targets: readonly MarketTarget<Station>[],
): MarketWorld<Station> {
  if (world.open) return input.interact ? { ...world, open: null } : world;
  const magnitude = Math.hypot(input.x, input.z);
  if (!magnitude && !world.player.walking && !input.interact) return world;
  const stride = speed * dt / Math.max(1, magnitude);
  const nextX = world.player.x + input.x * stride;
  const nextZ = world.player.z + input.z * stride;
  const x = marketCanWalk(nextX, world.player.z) ? nextX : world.player.x;
  const z = marketCanWalk(x, nextZ) ? nextZ : world.player.z;
  const player = {
    x, z,
    yaw: magnitude ? Math.atan2(input.x, input.z) : world.player.yaw,
    walking: x !== world.player.x || z !== world.player.z,
  };
  let nearest: MarketTarget<Station> | undefined;
  let distance = reach;
  for (const place of targets) {
    const gap = Math.hypot(place.x - x, place.z - z);
    if (gap < distance) { nearest = place; distance = gap; }
  }
  const nearby = nearest?.id ?? null;
  if (input.interact && nearest) {
    return { ...world, player: { ...player, yaw: Math.atan2(nearest.x - x, nearest.z - z), walking: false }, nearby, open: nearby };
  }
  return { ...world, player, nearby, open: null };
}
