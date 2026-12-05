import { SHUTTLE_ROUTE } from './layout';
import { groundHeight } from './terrain';
import type { ShuttleState } from './types';

const MOVE_SPEED = 8.7;
const TICKS_PER_SECOND = 60;
export const shuttleDwell = (stop: number) => stop === 0 ? 480 : 300;

const yawOf = (x: number, z: number) => Math.atan2(x, z);

function lerpAngle(from: number, to: number, progress: number) {
  const delta = Math.atan2(Math.sin(to - from), Math.cos(to - from));
  return from + delta * progress;
}

const schedule = SHUTTLE_ROUTE.flatMap((point, index) => {
  const next = SHUTTLE_ROUTE[(index + 1) % SHUTTLE_ROUTE.length];
  const previous = SHUTTLE_ROUTE[(index + SHUTTLE_ROUTE.length - 1) % SHUTTLE_ROUTE.length];
  const dx = next.x - point.x;
  const dz = next.z - point.z;
  const dist = Math.hypot(dx, dz);
  const yaw = yawOf(dx, dz);
  const arrivalYaw = yawOf(point.x - previous.x, point.z - previous.z);
  const exit = SHUTTLE_ROUTE[(index + 2) % SHUTTLE_ROUTE.length];
  const departureYaw = yawOf(exit.x - next.x, exit.z - next.z);
  const entryYaw = point.stop === null ? lerpAngle(arrivalYaw, yaw, .5) : yaw;
  const exitYaw = next.stop === null ? lerpAngle(yaw, departureYaw, .5) : yaw;
  const travel = { point, next, ticks: Math.ceil(dist * TICKS_PER_SECOND / MOVE_SPEED), yaw, entryYaw, exitYaw, stop: null };
  if (point.stop === null) return [travel];
  const wait = shuttleDwell(point.stop);
  return [{ point, next: point, ticks: wait, yaw: arrivalYaw, entryYaw: arrivalYaw, exitYaw: yaw, stop: point.stop }, travel];
});

export const SHUTTLE_CYCLE_TICKS = schedule.reduce((time, leg) => time + leg.ticks, 0);

export function shuttleAt(tick: number): ShuttleState {
  let elapsed = tick % SHUTTLE_CYCLE_TICKS;
  for (const leg of schedule) {
    if (elapsed >= leg.ticks) {
      elapsed -= leg.ticks;
      continue;
    }
    const progress = elapsed / leg.ticks;
    const x = leg.point.x + (leg.next.x - leg.point.x) * progress;
    const z = leg.point.z + (leg.next.z - leg.point.z) * progress;
    let yaw = leg.yaw;
    if (leg.stop !== null) yaw = lerpAngle(leg.yaw, leg.exitYaw, progress);
    else if (progress < .14) yaw = lerpAngle(leg.entryYaw, leg.yaw, progress / .14);
    else if (progress > .86) yaw = lerpAngle(leg.yaw, leg.exitYaw, (progress - .86) / .14);
    return { x, y: groundHeight(x, z), z, yaw, stop: leg.stop, speed: leg.stop === null ? MOVE_SPEED : 0 };
  }
  throw new Error('Shuttle route does not cover its cycle');
}
