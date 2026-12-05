import { blocked } from '../collision';
import type { RoamSnapshot } from '../types';
import type { FieldPlace } from './types';

export type FieldAction = {
  id: string;
  label: string;
  distance: number;
  apply: (world: RoamSnapshot) => RoamSnapshot;
};

export function fieldReach(world: RoamSnapshot, at: FieldPlace, range: number) {
  if (world.zone !== at.zone || Math.abs(world.player.y - at.y) > .85) return null;
  const { player } = world;
  const distance = Math.hypot(player.x - at.x, player.z - at.z);
  if (distance > range) return null;
  const midpoint = { x: (player.x + at.x) / 2, y: (player.y + at.y) / 2 + .7, z: (player.z + at.z) / 2 };
  return blocked(world, midpoint, .08, .15) ? null : distance;
}

export function fieldAction(world: RoamSnapshot, at: FieldPlace, id: string, label: string,
  apply: FieldAction['apply'], range = 2.15): FieldAction | null {
  const distance = fieldReach(world, at, range);
  return distance === null ? null : { id, label, distance, apply };
}

export function nearer(first: FieldAction | null, next: FieldAction | null) {
  if (!next) return first;
  return !first || next.distance < first.distance ? next : first;
}
