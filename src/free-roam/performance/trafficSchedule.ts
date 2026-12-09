import { groundHeight } from '../sim/terrain';
import type { Point, Position } from '../sim/types';
import type { TrafficDistrict, TrafficJob } from './trafficStations';

export type TrafficCargo = 'crate' | 'basket' | 'bundle' | null;
export type TrafficActivity = 'walk' | 'carry' | 'work' | 'rest' | 'queue' | 'load' | 'travel' | 'unload';
type Dwell = { activity: TrafficActivity; seconds: number; cargo: TrafficCargo; after?: TrafficCargo; cut?: number };
export type TrafficStop = Position & { yaw?: number; station?: string; dwell?: Dwell; nextCargo: TrafficCargo };

type Segment = {
  from: Position; to: Position; yaw: number; fromYaw: number; toYaw: number; station?: string;
  activity: TrafficActivity; cargo: TrafficCargo; after?: TrafficCargo; cut?: number;
  until: number; start: number; speed: number; brake: boolean; accelerate: boolean;
};

type Schedule = { period: number; segments: readonly Segment[]; elevated: boolean };
export type Traffic = {
  id: string; color: number; phase: number; kind: 'walker' | 'cart'; district: TrafficDistrict; job: TrafficJob;
  offset: number; schedule: Schedule;
};
export type TrafficPose = Position & {
  yaw: number; speed: number; activity: TrafficActivity; progress: number; cargo: TrafficCargo; job: TrafficJob;
  station: string | null;
};
const settle = .16;

function movingArea(accelerate: boolean, brake: boolean) {
  return 1 - settle / 2 * (Number(accelerate) + Number(brake));
}

export function toward(from: Point, to: Point) {
  return Math.atan2(to.x - from.x, to.z - from.z);
}

function blendYaw(from: number, to: number, progress: number) {
  return from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * progress;
}

export function scheduleTraffic(stops: readonly TrafficStop[], pace: number, elevated: boolean, cart: boolean): Schedule {
  const segments: Segment[] = [];
  let until = 0;
  const turns = stops.map((stop, index) => {
    const back = stops[(index + stops.length - 1) % stops.length], next = stops[(index + 1) % stops.length];
    return stop.yaw ?? blendYaw(toward(back, stop), toward(stop, next), .5);
  });
  function append(seconds: number, segment: Omit<Segment, 'until' | 'start'>) {
    segments.push({ ...segment, start: until, until: until + seconds });
    until += seconds;
  }
  for (const [index, stop] of stops.entries()) {
    const nextIndex = (index + 1) % stops.length;
    const next = stops[nextIndex];
    const fromYaw = turns[index];
    if (stop.dwell) {
      const { seconds, activity, cargo, after, cut } = stop.dwell;
      append(seconds, { from: stop, to: stop, yaw: fromYaw, fromYaw, toYaw: fromYaw,
        activity, cargo, after, cut, station: stop.station, speed: 0, brake: false, accelerate: false });
    }
    const distance = Math.hypot(next.x - stop.x, next.z - stop.z);
    if (distance < .08) continue;
    const carried = stop.nextCargo;
    const accelerate = !!stop.dwell, brake = !!next.dwell;
    append(distance / (pace * movingArea(accelerate, brake)), { from: stop, to: next, yaw: toward(stop, next), fromYaw, toYaw: turns[nextIndex],
      activity: cart ? 'travel' : carried ? 'carry' : 'walk', cargo: carried, station: next.station,
      speed: pace, brake, accelerate });
  }
  return { period: until, segments, elevated };
}

export function sampleTraffic(traffic: Traffic, elapsed: number): TrafficPose {
  const { job, schedule } = traffic;
  const { period, segments, elevated } = schedule;
  let tick = (elapsed + traffic.offset) % period;
  if (tick < 0) tick += period;
  const segment = segments.find(({ until }) => tick < until) ?? segments[0];
  const progress = Math.max(0, Math.min(1, (tick - segment.start) / (segment.until - segment.start)));
  const { from, to, station, activity } = segment;
  const cargo = segment.cut !== undefined && progress >= segment.cut ? segment.after ?? null : segment.cargo;
  if (!segment.speed) {
    return { x: from.x, y: from.y, z: from.z, job, activity, progress, cargo, yaw: segment.yaw, speed: 0, station: station ?? null };
  }
  const area = movingArea(segment.accelerate, segment.brake);
  let distance = progress - (segment.accelerate ? settle * .5 : 0), speed = segment.speed;
  if (segment.accelerate && progress < settle) {
    distance = progress * progress / (2 * settle);
    speed *= progress / settle;
  } else if (segment.brake && progress > 1 - settle) {
    const remaining = 1 - progress;
    distance = area - remaining * remaining / (2 * settle);
    speed *= remaining / settle;
  }
  const ratio = distance / area;
  let yaw = segment.yaw;
  if (progress < .18) yaw = blendYaw(segment.fromYaw, yaw, progress / .18);
  else if (progress > .82) yaw = blendYaw(yaw, segment.toYaw, (progress - .82) / .18);
  const x = from.x + (to.x - from.x) * ratio, z = from.z + (to.z - from.z) * ratio;
  const y = elevated ? from.y + (to.y - from.y) * ratio : groundHeight(x, z);
  return { x, y, z, yaw, speed, job, activity, progress, cargo, station: station ?? null };
}
