import { districtBlocked } from '../districts/simulation';
import { solidsInArea } from './solidIndex';
import { hasMarketGate, marketGateSolids } from './marketGate';
import { spineSurfaceBlocked, supportBelow } from './spineSurfaces';
import { BASIN_HALF, CISTERN_HALF_DEPTH, CISTERN_HALF_WIDTH, heightAt } from './terrain';
import type { Position, RoamSnapshot, VehicleState } from './types';

export const WALK_RADIUS = .37;
export const BODY_HEIGHT = 1.55;

export function distance(a: { x: number; z: number }, b: { x: number; z: number }) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

function intersects(point: Position, radius: number, height: number, box: Position & { w: number; h: number; d: number }) {
  if (point.y >= box.y + box.h || point.y + height <= box.y) return false;
  const x = Math.max(0, Math.abs(point.x - box.x) - box.w / 2);
  const z = Math.max(0, Math.abs(point.z - box.z) - box.d / 2);
  return x * x + z * z < radius * radius;
}

export function blocked(world: RoamSnapshot, point: Position, radius = WALK_RADIUS, height = BODY_HEIGHT, soleAllowance = 0) {
  const inBasin = world.zone === 'basin';
  const maxX = inBasin ? BASIN_HALF : CISTERN_HALF_WIDTH;
  const maxZ = inBasin ? BASIN_HALF : CISTERN_HALF_DEPTH;
  if (Math.abs(point.x) > maxX - radius || Math.abs(point.z) > maxZ - radius) return true;
  if (districtBlocked(world, point, radius)) return true;
  const solids = solidsInArea(world.zone, point.x - radius, point.z - radius, point.x + radius, point.z + radius);
  if (solids.some((box) => intersects(point, radius, height, box))) return true;
  if (hasMarketGate(world) && marketGateSolids.some((box) => intersects(point, radius, height, box))) return true;
  if (spineSurfaceBlocked(world.zone, point, radius, height, soleAllowance)) return true;
  return !inBasin && world.breakables.some((box) => !box.broken && intersects(point, radius, height, box));
}

export function canLand(world: RoamSnapshot, point: Position) {
  if (blocked(world, point)) return false;
  const center = supportBelow(world.zone, point.x, point.z, point.y + .028);
  if (Math.abs(center.y - point.y) > .03) return false;
  return [[-.38, 0], [.38, 0], [0, -.38], [0, .38]].every(([dx, dz]) => {
    return Math.abs(supportBelow(world.zone, point.x + dx, point.z + dz, point.y + .299).y - point.y) < .3;
  });
}

export function advanceFoot(world: RoamSnapshot, from: Position, dx: number, dz: number, radius = WALK_RADIUS, height = BODY_HEIGHT) {
  let position = from;
  for (const [x, z] of [[from.x + dx, from.z], [from.x, from.z + dz]]) {
    const targetX = x === from.x ? position.x : x;
    const targetZ = z === from.z ? position.z : z;
    const step = Math.hypot(targetX - position.x, targetZ - position.z);
    const stepLimit = step * .91 + .01;
    const { y, id } = supportBelow(world.zone, targetX, targetZ, position.y + stepLimit);
    const next = { x: targetX, y, z: targetZ };
    if (Math.abs(y - position.y) > stepLimit || blocked(world, next, radius, height, id ? .31 : 0)) continue;
    position = next;
  }
  return position;
}

type VehicleKind = 'horse' | 'cart' | 'shuttle';
const footprints = {
  horse: [{ offset: -.35, radius: .64 }, { offset: .42, radius: .61 }],
  cart: [{ offset: -1.12, radius: 1.01 }, { offset: .2, radius: .99 }, { offset: 1.65, radius: .64 }],
  shuttle: [{ offset: -1.15, radius: 1.05 }, { offset: .26, radius: 1.05 }, { offset: 1.71, radius: .7 }],
} as const;

function footprint(vehicle: VehicleState, key: VehicleKind) {
  return footprints[key].map(({ offset, radius }) => ({
    x: vehicle.x + Math.sin(vehicle.yaw) * offset,
    y: vehicle.y,
    z: vehicle.z + Math.cos(vehicle.yaw) * offset,
    radius,
  }));
}

export function fitsVehicle(world: RoamSnapshot, vehicle: VehicleState, key: VehicleKind) {
  const obstacles = (['horse', 'cart', 'shuttle'] as const)
    .filter((name) => name !== key)
    .flatMap((name) => footprint(world.vehicles[name], name));
  return footprint(vehicle, key).every((part) => {
    if (Math.abs(heightAt(world.zone, part.x, part.z) - vehicle.y) > .62) return false;
    if (blocked(world, part, part.radius, 2.65)) return false;
    return obstacles.every((other) => distance(part, other) >= part.radius + other.radius - .04);
  });
}

export function dismountPoint(world: RoamSnapshot, vehicle: VehicleState): Position | null {
  const vehicles = (['horse', 'cart', 'shuttle'] as const)
    .flatMap((key) => footprint(world.vehicles[key], key));
  for (const [side, travel] of [[1.65, 0], [-1.65, 0], [1.92, -.5], [-1.92, -.5], [0, -2.7]]) {
    const x = vehicle.x + Math.cos(vehicle.yaw) * side + Math.sin(vehicle.yaw) * travel;
    const z = vehicle.z - Math.sin(vehicle.yaw) * side + Math.cos(vehicle.yaw) * travel;
    const point = { x, y: heightAt(world.zone, x, z), z };
    if (Math.abs(point.y - vehicle.y) > .54 || !canLand(world, point)) continue;
    if (vehicles.some((part) => distance(point, part) < WALK_RADIUS + part.radius)) continue;
    return point;
  }
  return null;
}
