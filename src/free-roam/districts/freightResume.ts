import { canLand, fitsVehicle } from '../sim/collision';
import { attachRider } from '../sim/movement';
import { groundHeight } from '../sim/terrain';
import type { RoamSnapshot } from '../sim/types';
import type { DistrictId } from './model';
import { newDistrictVisit } from './simulation';

export function resumeFreight(world: RoamSnapshot, stage: 'packed' | 'weighed'): RoamSnapshot {
  const visit = world.district;
  if (visit?.scenario.id !== 'joined' || world.tick > 360 || world.zone !== 'basin') return world;
  const packed = stage === 'packed';
  const x = packed ? 80 : 76, z = packed ? 137 : 25, yaw = packed ? Math.PI / 2 : Math.PI;
  const cart = { x, z, yaw, y: groundHeight(x, z), speed: 0 };
  const feet = { x: 80, z: 135.35, y: groundHeight(80, 135.35) };
  if (!fitsVehicle(world, cart, 'cart') || packed && !canLand(world, feet)) return world;
  const player = packed ? { ...world.player, ...feet, yaw, speed: 0 } : attachRider(world.player, cart, 'driver');
  return { ...world, player, vehicles: { ...world.vehicles, cart },
    district: { ...visit, focus: packed ? 'flats' : 'east' },
    notice: packed ? 'Your sealed crate is aboard at Glasswind.' : 'Your weighed shipment is ready to leave East Waystation.' };
}

export function resetJoinedJob(world: RoamSnapshot, job: DistrictId) {
  const visit = world.district;
  if (visit?.scenario.id !== 'joined') return world;
  const run = newDistrictVisit(visit.scenario).runs[job];
  return { ...world, district: { ...visit, focus: job, opened: null, runs: { ...visit.runs, [job]: run } } };
}
