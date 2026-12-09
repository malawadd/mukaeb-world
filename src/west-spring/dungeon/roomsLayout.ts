import type { Point, Position, RoamInput } from '../../free-roam/sim/types';

export type RoomActor = Position & Pick<RoamInput, 'interact' | 'run'> & { id: string; cast?: boolean };
export type RoomGuide = { objective: string; detail: string; notice: string; prompt: string | null; warning: boolean; canCloseInlet?: boolean };

export const waterStations = {
  feed: { x: 0, z: 8 }, left: { x: -10, z: 1 }, right: { x: 10, z: 1 }, relief: { x: 0, z: -7 },
  relayLeft: { x: -2.8, z: 6 }, relayRight: { x: 2.8, z: 6 },
} as const;
export type WaterStation = keyof typeof waterStations;

export const animalStations = {
  bell: { x: 0, z: 11 }, sluice: { x: -10, z: 1 }, keep: { x: 10, z: 1 }, hearth: { x: 0, z: -11 },
} as const;
export const animalHome = { x: 0, z: 8 };
export const animalShelters = [{ x: -8, z: 2 }, { x: 8, z: 2 }, { x: -8, z: -5 }, { x: 8, z: -5 }] as const;

export const roomDistance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);

export function nearestRoomStation<TKey extends string>(player: Position, stations: Readonly<Record<TKey, Point>>, reach = 2.25) {
  if (Math.abs(player.y) > 1.05) return null;
  let nearest: TKey | null = null, distance = reach;
  for (const id of Object.keys(stations) as TKey[]) {
    const next = roomDistance(player, stations[id]);
    if (next > distance) continue;
    nearest = id;
    distance = next;
  }
  return nearest;
}
