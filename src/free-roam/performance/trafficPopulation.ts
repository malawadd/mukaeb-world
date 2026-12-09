import type { Point, Position } from '../sim/types';
import { clearTrafficRoute, trafficFloor } from './trafficClearance';
import { scheduleTraffic, toward, type Traffic, type TrafficCargo, type TrafficStop } from './trafficSchedule';
import { freightLanes, workerCrews, type TrafficStation, type WorkerJob } from './trafficStations';

const workerColors = [0x42796e, 0xa17849, 0xbb945b, 0x557e95, 0x9b5964, 0x78734f];
const cartColors = [0x64866e, 0xa17a4d, 0xa6614c, 0x5f7c90];
const stagger = [0, 8, 4, 12, 2, 10, 6, 14, 1, 9, 5, 13, 3, 11, 7, 15];
export const maxTrafficCarts = 40;
const carry: Record<WorkerJob, TrafficCargo> = { cargo: 'crate', market: 'bundle', maintenance: 'bundle', gathering: 'basket' };
const workerSamples: Traffic[] = [];
const cartSamples: Traffic[] = [];

function roll(index: number, salt: number) {
  const hash = Math.imul(index + 1, 0x9e3779b1) + Math.imul(salt + 1, 0x85ebca6b);
  const mixed = Math.imul(hash ^ (hash >>> 16), 0x7feb352d);
  return ((mixed ^ (mixed >>> 15)) >>> 0) / 4_294_967_296;
}

function stepAround(station: TrafficStation, side: number, forward: number): Point {
  const sin = Math.sin(station.yaw), cos = Math.cos(station.yaw);
  return { x: station.x + side * cos + forward * sin, z: station.z - side * sin + forward * cos };
}

function workerPositions(crew: typeof workerCrews[number], slot: number) {
  const { surface } = crew.pickup;
  const side = (surface ? [0, -.74, .74, -1.42, 1.42] : [0, -1.09, 1.09, -2.06, 2.06])[slot % 5];
  const row = 1.2 + Math.floor(slot / 5) * (surface ? .62 : .93);
  const restGap = surface ? .78 : 1.15;
  for (const [s, first, pause] of [[side, row, restGap], [side * .55, row, .66], [0, row, .72], [0, 1.55, .65]]) {
    const pickup = stepAround(crew.pickup, s, first);
    const handoff = stepAround(crew.handoff, s, first + .16);
    const rest = stepAround({ ...crew.pickup, x: (pickup.x + handoff.x) / 2, z: (pickup.z + handoff.z) / 2 }, 0, pause);
    const points = [pickup, handoff, rest];
    if (clearTrafficRoute(points, .41, 1.5, .82, surface)) {
      return points.map((point) => trafficFloor(point, surface)!) as [Position, Position, Position];
    }
  }
  throw new Error(`No route for traffic worker near ${crew.pickup.id}`);
}

function createWorker(index: number): Traffic {
  const crew = workerCrews[index % workerCrews.length];
  const slot = Math.floor(index / workerCrews.length);
  const [pickup, handoff, rest] = workerPositions(crew, slot);
  const { job, district, surface } = crew.pickup;
  const cargo = carry[job];
  const stops: readonly TrafficStop[] = [{
    ...pickup, station: crew.pickup.id, yaw: toward(pickup, crew.pickup), nextCargo: cargo,
    dwell: { seconds: 3.25 + roll(index, 12) * 2.0, activity: 'work', cargo: null, after: cargo, cut: .65 },
  }, {
    ...handoff, station: crew.handoff.id, yaw: toward(handoff, crew.handoff), nextCargo: null,
    dwell: { seconds: 3.8 + roll(index, 22) * 2.6, activity: 'work', cargo, after: null, cut: .47 },
  }, {
    ...rest, yaw: toward(rest, crew.pickup), nextCargo: null, dwell: { seconds: 1.8 + roll(index, 4) * 2.0, activity: 'rest', cargo: null },
  }];
  const schedule = scheduleTraffic(stops, 1.36 + roll(index, 20) * .8, !!surface, false);
  const phaseOffset = (stagger[slot % stagger.length] + roll(index, 9) * .8) / stagger.length;
  return { id: `walker:${index}`, kind: 'walker', job, district, schedule, offset: phaseOffset * schedule.period,
    phase: roll(index, 10) * Math.PI * 2, color: workerColors[Math.floor(roll(index, 11) * workerColors.length)] };
}

const cartSchedules = new Map<number, ReturnType<typeof scheduleTraffic>>();
function cartSchedule(laneIndex: number) {
  const known = cartSchedules.get(laneIndex);
  if (known) return known;
  const lane = freightLanes[laneIndex];
  const positions = lane.route.map((point) => trafficFloor(point)!);
  if (!clearTrafficRoute(positions, 2.15, 2.7, .39)) throw new Error(`Freight lane clips world geometry: ${lane.source.id}`);
  const stops = positions.map((position, index): TrafficStop => {
    const common: TrafficStop = { ...position, nextCargo: index > 0 && index < lane.unload ? 'crate' : null };
    const yaw = toward(position, positions[(index + 1) % positions.length]);
    if (index === 0) return { ...common, yaw, station: lane.source.id,
      dwell: { seconds: 2.0, activity: 'queue', cargo: null } };
    if (index === 1) return { ...common, yaw, station: lane.source.id,
      dwell: { seconds: 3.15, activity: 'load', cargo: null, after: 'crate', cut: .58 } };
    if (index === lane.unload) return { ...common, yaw: toward(positions[index - 1], position), station: lane.destination.id,
      dwell: { seconds: 3.35, activity: 'unload', cargo: 'crate', after: null, cut: .46 } };
    return common;
  });
  const schedule = scheduleTraffic(stops, 4.1 + laneIndex * .13, false, true);
  cartSchedules.set(laneIndex, schedule);
  return schedule;
}

function createCart(index: number): Traffic {
  const laneIndex = index % freightLanes.length;
  const lane = freightLanes[laneIndex];
  const slot = Math.floor(index / freightLanes.length);
  const slots = Math.floor((maxTrafficCarts - 1 - laneIndex) / freightLanes.length) + 1;
  const schedule = cartSchedule(laneIndex);
  return { id: `cart:${index}`, kind: 'cart', job: 'freight', district: lane.district, schedule,
    offset: .75 + laneIndex * .83 + slot * schedule.period / slots, phase: roll(index, 6) * Math.PI * 2,
    color: cartColors[Math.floor(roll(index, 12) * cartColors.length)] };
}

export function trafficPopulation(count: number, kind: 'walker' | 'cart'): readonly Traffic[] {
  const cache = kind === 'walker' ? workerSamples : cartSamples;
  const create = kind === 'walker' ? createWorker : createCart;
  while (cache.length < count) cache.push(create(cache.length));
  return cache.slice(0, count);
}
