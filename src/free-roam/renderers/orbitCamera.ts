import type { Camera3D } from '@pixi/3d';
import type { RoamFrame, ShotCamera } from '../sceneTypes';
import { hasMarketGate, marketGateSolids } from '../sim/marketGate';
import { solidsInArea } from '../sim/solidIndex';
import { spineSurfaceBlocked, supportBelow } from '../sim/spineSurfaces';
import { BASIN_HALF, CISTERN_HALF_DEPTH, CISTERN_HALF_WIDTH, clamp, heightAt } from '../sim/terrain';
import type { Position, RoamSnapshot } from '../sim/types';
import { cameraProfiles } from './cameraProfiles';

export type CameraCoverage = { position: Position; yaw: number; halfFov: number; lookDown: number };
const radius = .24;
const axes = ['x', 'y', 'z'] as const;

export function frameShot(camera: Camera3D, shot: ShotCamera, aspect: number): CameraCoverage {
  const { position, target, fov } = shot;
  const x = position.x - target.x, z = position.z - target.z;
  camera.fov = fov;
  camera.far = 340;
  camera.position.set(position.x, position.y, position.z);
  camera.lookAt(target);
  return {
    position, yaw: Math.atan2(x, z), lookDown: Math.atan2(position.y - target.y, Math.hypot(x, z)),
    halfFov: Math.atan(Math.tan(fov * Math.PI / 360) * aspect),
  };
}

type Block = Position & { w: number; h: number; d: number; yaw?: number };

function intersectBox(origin: Position, end: Position, block: Block) {
  if (block.yaw) {
    const cosine = Math.cos(block.yaw), sine = Math.sin(block.yaw);
    const local = (point: Position) => ({
      x: block.x + (point.x - block.x) * cosine - (point.z - block.z) * sine,
      y: point.y, z: block.z + (point.x - block.x) * sine + (point.z - block.z) * cosine,
    });
    origin = local(origin);
    end = local(end);
  }
  const extents = { x: block.w * .5, y: 0, z: block.d * .5 };
  let enter = 0;
  let exit = 1;
  for (const axis of axes) {
    const low = block[axis] - extents[axis] - radius;
    const high = block[axis] + (axis === 'y' ? block.h : extents[axis]) + radius;
    const direction = end[axis] - origin[axis];
    if (Math.abs(direction) < .00001) {
      if (origin[axis] < low || origin[axis] > high) return 1;
      continue;
    }
    const a = (low - origin[axis]) / direction;
    const b = (high - origin[axis]) / direction;
    enter = Math.max(enter, Math.min(a, b));
    exit = Math.min(exit, Math.max(a, b));
    if (exit < enter) return 1;
  }
  // A nearby wall can touch the sphere at the player. Allow it to move away.
  return enter === 0 ? 1 : enter;
}

function between(from: Position, to: Position, t: number): Position {
  return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, z: from.z + (to.z - from.z) * t };
}

export function clearBoom(world: RoamSnapshot, from: Position, to: Position) {
  let free = 1;
  for (const block of solidsInArea(world.zone, Math.min(from.x, to.x) - radius, Math.min(from.z, to.z) - radius,
    Math.max(from.x, to.x) + radius, Math.max(from.z, to.z) + radius)) {
    if (world.zone === 'cistern' && block.kind === 'roof') continue;
    free = Math.min(free, intersectBox(from, to, block));
  }
  for (const block of cameraProfiles(world.zone, from, between(from, to, free), radius)) {
    free = Math.min(free, intersectBox(from, to, block));
  }
  if (hasMarketGate(world)) {
    for (const block of marketGateSolids) free = Math.min(free, intersectBox(from, to, block));
  }
  if (world.zone === 'cistern') {
    for (const block of world.breakables) if (!block.broken) free = Math.min(free, intersectBox(from, to, block));
  }

  const basin = world.zone === 'basin';
  const width = basin ? BASIN_HALF + 5 : CISTERN_HALF_WIDTH;
  const depth = basin ? BASIN_HALF + 5 : CISTERN_HALF_DEPTH - 1;
  const length = Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z);
  const steps = Math.max(1, Math.ceil(length * 2.5));
  const obstructed = (point: Position) => Math.abs(point.x) > width - radius || Math.abs(point.z) > depth - radius
    || point.y - radius < heightAt(world.zone, point.x, point.z) + .12
    || spineSurfaceBlocked(world.zone, { ...point, y: point.y - radius }, radius, radius * 2);
  for (let index = 1; index <= steps; index++) {
    const t = free * index / steps;
    if (!obstructed(between(from, to, t))) continue;
    let low = free * (index - 1) / steps;
    let high = t;
    for (let pass = 0; pass < 6; pass++) {
      const midpoint = (low + high) * .5;
      if (obstructed(between(from, to, midpoint))) high = midpoint;
      else low = midpoint;
    }
    free = low;
    break;
  }
  return free < 1 ? Math.max(.005, free - .025 / Math.max(1, length)) : 1;
}

export function followOrbit(camera: Camera3D) {
  let center: Position | undefined;
  let arm = 1;
  let lift = 0;
  let last = 0;
  let reset: number | undefined;
  let zone: RoamSnapshot['zone'] | undefined;

  return (world: RoamSnapshot, frame: RoamFrame, aspect: number): CameraCoverage => {
    const { player } = world;
    const orbit = frame.camera;
    const inside = world.zone === 'cistern';
    const support = supportBelow(world.zone, player.x, player.z, player.y + .025);
    const air = Math.max(0, player.y - support.y);
    const yaw = orbit?.yaw ?? 0;
    const pitch = clamp(orbit?.pitch ?? .53, .13, 1.30);
    const zoom = clamp(orbit?.zoom ?? 1, .57, 1.75);
    const dt = Math.min(.10, Math.max(0, frame.elapsed - last));
    const pivot = { x: player.x, y: player.y + 1.15, z: player.z };
    const snap = frame.reducedMotion || !center || zone !== world.zone || frame.elapsed < last
      || reset !== orbit?.recenter || Math.hypot(center.x - pivot.x, center.z - pivot.z) > 12;
    center = snap || !center ? pivot : between(center, pivot, 1 - Math.exp(-9.6 * dt));
    center.y = Math.max(center.y, heightAt(world.zone, center.x, center.z) + .91);
    last = frame.elapsed;
    zone = world.zone;
    reset = orbit?.recenter;

    const distance = (inside ? 9.2 : 13.8 + Math.min(13, air * .30)) * zoom;
    const base = center;
    const directionX = Math.sin(yaw), directionZ = Math.cos(yaw);
    function boom(angle: number) {
      const reach = Math.cos(angle) * distance;
      return { x: base.x + directionX * reach, y: base.y + Math.sin(angle) * distance, z: base.z + directionZ * reach };
    }
    let desired = boom(pitch);
    let hit = clearBoom(world, base, desired);
    const tight = hit * distance < 1.38;
    lift = tight ? 1 : snap ? 0 : lift * Math.exp(-8.2 * dt);
    if (lift > .025) {
      const above = boom(pitch + (1.49 - pitch) * lift);
      const clearance = clearBoom(world, base, above);
      if (clearance >= hit || !tight) {
        desired = above;
        hit = clearance;
      }
    }
    arm = snap || hit < arm ? hit : arm + (hit - arm) * (1 - Math.exp(-5.6 * dt));
    const position = between(base, desired, arm);
    const sight = Math.min((inside ? 1.4 : 3.2 * zoom), Math.hypot(position.x - base.x, position.z - base.z) * .48);
    const target = { x: base.x - directionX * sight, y: base.y - Math.min(7, air * .16) * arm, z: base.z - directionZ * sight };
    camera.fov = inside ? (aspect < 1 ? 68 : 62) : aspect < 1 ? 65 : 55;
    camera.far = inside ? 95 : 340;
    camera.position.set(position.x, position.y, position.z);
    camera.lookAt(target);
    const halfFov = Math.atan(Math.tan(camera.fov * Math.PI / 360) * Math.max(.85, aspect));
    return { position, yaw, halfFov, lookDown: Math.atan2(position.y - target.y, Math.hypot(position.x - target.x, position.z - target.z)) };
  };
}
