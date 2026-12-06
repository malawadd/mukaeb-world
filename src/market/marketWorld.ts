import type { PlazaStation } from '../integration-lab/labRender';
import type { GroundPoint, WorldInput } from '../playground/world';
import { marketDefinition, type MarketStation } from './protocol';

export type MarketPlace = PlazaStation & { id: MarketStation; district: string };

export const marketPlaces = [
  { id: 'glasswind', name: 'Glasswind outfitter', service: marketDefinition.districts[1].storefront, district: 'Glasswind',
    ...marketDefinition.positions.glasswind, color: 0x5aaba7, tint: 0xb1e4db, palette: 'sage' },
  { id: 'windscar', name: 'Windscar provisioner', service: marketDefinition.districts[0].storefront, district: 'Windscar',
    ...marketDefinition.positions.windscar, color: 0xc58254, tint: 0xffdfb1, palette: 'ochre' },
  { id: 'bank', name: 'the bank teller', service: 'Town Bank', district: 'Exchange',
    ...marketDefinition.positions.bank, color: 0xe3b863, tint: 0xffdf9e, palette: 'indigo' },
  { id: 'stall', name: 'the stall clerk', service: 'Caravan Stall', district: 'Exchange',
    ...marketDefinition.positions.stall, color: 0xad829e, tint: 0xf4d1e1, palette: 'indigo' },
  { id: 'rack', name: 'the freight keeper', service: 'Freight Rack', district: 'Court Dock',
    ...marketDefinition.positions.rack, color: 0x9eba7d, tint: 0xe5e6a4, palette: 'original' },
] as const satisfies readonly MarketPlace[];

export const squareSize = { width: 23, depth: 13, back: -3.15 };
const reach = 1.9;
const speed = 5.3;

export type MarketWorld = {
  player: GroundPoint & { yaw: number; walking: boolean };
  nearby: MarketStation | null;
  open: MarketStation | null;
};

export function marketPlace(id: MarketStation | null) {
  return marketPlaces.find((place) => place.id === id);
}

export function createMarketWorld(): MarketWorld {
  return {
    player: { x: 0, z: 3.7, yaw: Math.PI, walking: false },
    nearby: null, open: null,
  };
}

export function stepMarket(world: MarketWorld, input: WorldInput, dt: number): MarketWorld {
  if (world.open) return input.interact ? { ...world, open: null } : world;
  const magnitude = Math.hypot(input.x, input.z);
  if (!magnitude && !world.player.walking && !input.interact) return world;
  const stride = speed * dt / Math.max(1, magnitude);
  const width = squareSize.width * .5 - .5;
  const x = Math.min(width, Math.max(-width, world.player.x + input.x * stride));
  const z = Math.min(squareSize.depth * .5 - .45, Math.max(squareSize.back, world.player.z + input.z * stride));
  const player = {
    x, z,
    yaw: magnitude ? Math.atan2(input.x, input.z) : world.player.yaw,
    walking: x !== world.player.x || z !== world.player.z,
  };
  let nearest: MarketPlace | undefined;
  let distance = reach;
  for (const place of marketPlaces) {
    const gap = Math.hypot(place.x - x, place.z - z);
    if (gap < distance) { nearest = place; distance = gap; }
  }
  const nearby = nearest?.id ?? null;
  if (input.interact && nearest) {
    return { player: { ...player, yaw: Math.atan2(nearest.x - x, nearest.z - z), walking: false }, nearby, open: nearby };
  }
  return { player, nearby, open: null };
}
