import { advanceFoot, distance } from './collision';
import { SHUTTLE_STOPS } from './layout';
import { DRIVER_SEAT, onGround, SUPPLY_POINTS } from './lifeLayout';
import type { DayCycle, DayPhase, LiveNpc, NpcActivity, WorkPoint } from './lifeTypes';
import { shuttleDwell } from './traffic';
import type { Point, RoamSnapshot, VehicleState } from './types';

export const DAY_TICKS = 8 * 60 * 60;

const sunKeys = [
  { at: 0, light: .74 }, { at: .19, light: 1 }, { at: .55, light: .93 },
  { at: .72, light: .28 }, { at: .91, light: .24 }, { at: 1, light: .74 },
] as const;

export function dayAt(tick: number): DayCycle {
  const progress = (tick % DAY_TICKS) / DAY_TICKS;
  const phase: DayPhase = progress < .17 ? 'dawn' : progress < .55 ? 'day' : progress < .72 ? 'dusk' : 'night';
  const index = sunKeys.findIndex(({ at }) => at > progress);
  const a = sunKeys[index - 1], b = sunKeys[index];
  const ratio = (progress - a.at) / (b.at - a.at);
  const smooth = ratio * ratio * (3 - 2 * ratio);
  const daylight = a.light + (b.light - a.light) * smooth;
  return { phase, progress, daylight, lanterns: Math.min(1, Math.max(0, (.72 - daylight) * 2.6)) };
}

export function angleTo(from: Point, to: Point) {
  return Math.atan2(to.x - from.x, to.z - from.z);
}

export function near(a: Point, b: Point) { return distance(a, b) < .14; }

export function anchored(pose: VehicleState, side: number, front: number, height: number) {
  return {
    x: pose.x + Math.cos(pose.yaw) * side + Math.sin(pose.yaw) * front,
    y: pose.y + height,
    z: pose.z - Math.sin(pose.yaw) * side + Math.cos(pose.yaw) * front,
  };
}

export function moveNpc(world: RoamSnapshot, npc: LiveNpc, target: Point, activity: NpcActivity, speed = 2.45): LiveNpc {
  const remaining = distance(npc, target);
  if (remaining < .14) return { ...npc, speed: 0, activity };
  const stride = Math.min(remaining, speed / 60);
  const dx = (target.x - npc.x) * stride / remaining, dz = (target.z - npc.z) * stride / remaining;
  const next = advanceFoot(world, npc, dx, dz, .29, 1.45);
  return { ...npc, ...next, yaw: angleTo(npc, target), activity, speed: distance(npc, next) * 60 };
}

export function workRoute(world: RoamSnapshot, npc: LiveNpc, stops: readonly WorkPoint[]): LiveNpc {
  const current = npc.waypoint % stops.length;
  const target = stops[current];
  if (!near(npc, target)) return moveNpc(world, npc, target, 'walk');
  if (npc.wait > 0) return { ...npc, wait: npc.wait - 1, speed: 0, activity: target.work };
  const next = (current + 1) % stops.length;
  return { ...npc, waypoint: next, wait: stops[next].wait, speed: 0 };
}

export function workDriver(world: RoamSnapshot, driver: LiveNpc, age: number): LiveNpc {
  const shuttle = world.vehicles.shuttle;
  const seat = anchored(shuttle, DRIVER_SEAT.x, DRIVER_SEAT.z, DRIVER_SEAT.y);
  const duration = shuttle.stop === null ? 0 : shuttleDwell(shuttle.stop);
  const firstStop = shuttle.stop === 0 && world.tick < duration;
  if (shuttle.stop === null || age >= duration - 24 || age < 24 && !firstStop) {
    return { ...driver, ...seat, yaw: shuttle.yaw, speed: 0, activity: 'drive' };
  }
  const stop = SHUTTLE_STOPS[shuttle.stop];
  const routeProgress = shuttle.stop === 0 ? Math.min(1, Math.max(0, (age - 120) / 175)) : 0;
  const edge = shuttle.stop === 0 ? {
    x: -12.7 + routeProgress * 4.1, z: 11.1 - Math.sin(routeProgress * Math.PI) * 1.8 + routeProgress * .60,
  } : shuttle.stop === 1 ? SUPPLY_POINTS.crossing : { x: stop.x - 1.9, z: stop.z - 1.5 };
  const descent = firstStop ? 1 : Math.max(0, (age - 24) / 40);
  const step = Math.min(1, descent, Math.max(0, (duration - 24 - age) / 56));
  const foot = onGround(edge);
  if (step >= 1) {
    const walking = routeProgress > 0 && routeProgress < 1;
    return { ...driver, ...foot, yaw: walking ? angleTo(driver, foot) : angleTo(foot, shuttle), speed: walking ? 2.3 : 0, activity: walking ? 'walk' : 'load' };
  }
  return {
    ...driver,
    x: seat.x + (foot.x - seat.x) * step, y: seat.y + (foot.y - seat.y) * step, z: seat.z + (foot.z - seat.z) * step,
    yaw: angleTo(foot, shuttle), speed: 2.3, activity: 'walk',
  };
}
