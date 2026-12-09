import { districtCargoWeight, districtClothWeight, ridgeGust } from '../districts/travel';
import { advanceFoot, blocked, canLand, distance, fitsVehicle } from './collision';
import { supportBelow } from './spineSurfaces';
import { clamp, FLIGHT_CEILING, heightAt } from './terrain';
import type { Player, Position, RoamInput, RoamSnapshot, VehicleState } from './types';

export const ROAM_STEP = 1 / 60;
export const WALK_SPEED = 4.8;
export const RUN_SPEED = 8.4;
export const CART_SPEED = 8.8;
export const FLIGHT_SPEED = 15;

const seatHeights = { horse: 1.32, driver: 1.48, passenger: 1.25 } as const;

function toward(current: number, target: number, step: number) {
  if (current > target) return Math.max(target, current - step);
  return Math.min(target, current + step);
}

function direction(input: RoamInput) {
  const x = Number.isFinite(input.x) ? input.x : 0;
  const z = Number.isFinite(input.z) ? input.z : 0;
  const length = Math.hypot(x, z);
  return length ? { x: x / length, z: z / length, yaw: Math.atan2(x, z) } : null;
}

export function moveFoot(world: RoamSnapshot, input: RoamInput): Player {
  const player = world.player;
  const aim = direction(input);
  if (!aim || player.swingTick !== null) return { ...player, speed: 0, gait: 'idle' };
  const cloth = districtClothWeight(world);
  const stride = ROAM_STEP * (input.run ? RUN_SPEED : WALK_SPEED) * (cloth === 2 ? .82 : 1);
  const position = advanceFoot(world, player, aim.x * stride, aim.z * stride);
  const speed = distance(position, player) / ROAM_STEP;
  return { ...player, ...position, speed, yaw: aim.yaw, gait: speed < .03 ? 'idle' : input.run ? 'run' : 'walk' };
}

export function beginFlight(world: RoamSnapshot): Player | null {
  const player = world.player;
  if (world.zone !== 'basin' || !canLand(world, player)) return null;
  const lift = { x: player.x, y: player.y + 1.25, z: player.z };
  if (blocked(world, lift, .65, 1.75)) return null;
  return { ...player, ...lift, ride: 'flight', gait: 'idle', speed: 0 };
}

function clearFlight(world: RoamSnapshot, point: Position) {
  return point.y >= heightAt(world.zone, point.x, point.z) + .14 && !blocked(world, point, .65, 1.75);
}

export function fly(world: RoamSnapshot, input: RoamInput): Player {
  const player = world.player;
  const aim = direction(input);
  let position: Position = { x: player.x, y: player.y, z: player.z };
  const stride = FLIGHT_SPEED * ROAM_STEP;
  if (aim) {
    const x = { ...position, x: position.x + aim.x * stride + ridgeGust(world) };
    if (clearFlight(world, x)) position = x;
    const z = { ...position, z: position.z + aim.z * stride };
    if (clearFlight(world, z)) position = z;
  }
  const ground = heightAt(world.zone, position.x, position.z);
  const rise = (Number(input.ascend) - Number(input.descend)) * 11 * ROAM_STEP;
  const support = supportBelow(world.zone, position.x, position.z, position.y + .001).y;
  const floor = { ...position, y: support };
  if (rise < 0 && position.y + rise <= support + .14 && canLand(world, floor)) {
    return { ...player, ...floor, yaw: aim?.yaw ?? player.yaw, ride: 'foot', speed: 0, gait: 'idle' };
  }
  const vertical = { ...position, y: clamp(position.y + rise, ground + .14, FLIGHT_CEILING) };
  if (clearFlight(world, vertical)) position = vertical;
  return { ...player, ...position, yaw: aim?.yaw ?? player.yaw, speed: distance(position, player) / ROAM_STEP, gait: 'idle' };
}

export function moveVehicle(world: RoamSnapshot, input: RoamInput, kind: 'horse' | 'cart'): VehicleState {
  const vehicle = world.vehicles[kind];
  const aim = direction(input);
  const horse = kind === 'horse';
  const weight = horse ? 0 : districtCargoWeight(world);
  const angle = aim ? Math.atan2(Math.sin(aim.yaw - vehicle.yaw), Math.cos(aim.yaw - vehicle.yaw)) : 0;
  const maxTurn = (horse ? 5.8 : 2.25 - weight * .14) * ROAM_STEP;
  const turned = { ...vehicle, yaw: vehicle.yaw + clamp(angle, -maxTurn, maxTurn) };
  const pose = fitsVehicle(world, turned, kind) ? turned : vehicle;
  const maxSpeed = horse ? (input.run ? 16 : 9.8) : CART_SPEED - weight * .42;
  const target = aim ? maxSpeed * Math.max(0, Math.cos(angle)) : 0;
  const speed = toward(vehicle.speed, target, (aim ? (horse ? 20 : 11) : 22) * ROAM_STEP);
  const x = pose.x + Math.sin(pose.yaw) * speed * ROAM_STEP;
  const z = pose.z + Math.cos(pose.yaw) * speed * ROAM_STEP;
  const y = heightAt(world.zone, x, z);
  const next = { x, y, z, yaw: pose.yaw, speed };
  if (Math.abs(y - pose.y) > distance(pose, next) * (horse ? .52 : .32) + .01 || !fitsVehicle(world, next, kind)) {
    return { ...pose, speed: 0 };
  }
  return next;
}

export function attachRider(player: Player, vehicle: VehicleState, ride: keyof typeof seatHeights): Player {
  const gait = vehicle.speed > 10.2 ? 'run' : vehicle.speed > .2 ? 'walk' : 'idle';
  return { ...player, ...vehicle, y: vehicle.y + seatHeights[ride], ride, gait };
}
