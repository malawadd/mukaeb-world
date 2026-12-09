import { surfaceHeight } from '../sim/spineSurfaces';
import { groundHeight } from '../sim/terrain';
import type { Point, Position } from '../sim/types';

export type WorkerJob = 'market' | 'cargo' | 'maintenance' | 'gathering';
export type TrafficJob = WorkerJob | 'freight';
export type TrafficDistrict = 'court' | 'canyon' | 'ridge' | 'northwatch' | 'east' | 'flats' | 'spring';
export type TrafficStation = Position & { id: string; job: TrafficJob; district: TrafficDistrict; yaw: number; surface?: string };
type WorkerStation = TrafficStation & { job: WorkerJob };
type Crew = { pickup: WorkerStation; handoff: WorkerStation };
type FreightLane = { district: TrafficDistrict; source: TrafficStation; destination: TrafficStation; route: readonly Point[]; unload: number };

const point = (x: number, z: number): Point => ({ x, z });

function place(id: string, district: TrafficDistrict, job: WorkerJob, x: number, z: number, yaw: number, surface?: string): WorkerStation;
function place(id: string, district: TrafficDistrict, job: 'freight', x: number, z: number, yaw: number): TrafficStation;
function place(id: string, district: TrafficDistrict, job: TrafficJob, x: number, z: number, yaw: number, surface?: string): TrafficStation {
  const y = surface ? surfaceHeight(surface, x, z) : groundHeight(x, z);
  if (y === undefined) throw new Error(`Traffic station is outside its deck: ${id}`);
  return { id, district, job, x, y, z, yaw, surface };
}

function crew(id: string, district: TrafficDistrict, job: WorkerJob, a: Point, b: Point, yaw = 0, surface?: string): Crew {
  return {
    pickup: place(`${id}-pickup`, district, job, a.x, a.z, yaw, surface),
    handoff: place(`${id}-handoff`, district, job, b.x, b.z, yaw, surface),
  };
}

export const workerCrews = [
  crew('court-cloth', 'court', 'market', point(-13.2, 7.1), point(-7.1, 7.4)),
  crew('court-supplies', 'court', 'cargo', point(4.4, 19.2), point(12.6, 18.9)),
  crew('court-rooftop', 'court', 'maintenance', point(-43, .25), point(-37, .25), 0, 'court-roof-west'),
  crew('canyon-gates', 'canyon', 'maintenance', point(34.0, -25.5), point(37.8, -29.5), 0),
  crew('east-receiving', 'east', 'cargo', point(59.4, 35.5), point(68.9, 36.1)),
  crew('glasswind-pans', 'flats', 'gathering', point(58.4, 113.7), point(67.3, 113.9), Math.PI),
  crew('canyon-terrace', 'canyon', 'cargo', point(32.6, -38), point(36.4, -38), 0, 'canyon-upper'),
  crew('ridge-tools', 'ridge', 'maintenance', point(108.1, -132.0), point(113.9, -132.0), 0, 'ridge-lookout'),
  crew('northwatch-stores', 'northwatch', 'maintenance', point(-91.8, -24), point(-101, -23.5)),
  crew('west-seedbeds', 'spring', 'gathering', point(-131, 88.4), point(-125.3, 88.4), 0, 'west-spring-deck'),
  crew('east-market', 'east', 'market', point(93, 36.9), point(101.7, 35.3)),
  crew('court-market-east', 'court', 'market', point(15.0, 6.6), point(20.8, 7.4)),
] as const;

function freight(id: string, district: TrafficDistrict, route: readonly Point[], unload: number, side: number): FreightLane {
  const loading = route[1], receiving = route[unload];
  return { district, route, unload,
    source: place(`${id}-loading`, district, 'freight', loading.x, loading.z + side, side > 0 ? Math.PI : 0),
    destination: place(`${id}-unloading`, district, 'freight', receiving.x, receiving.z + side, side > 0 ? Math.PI : 0),
  };
}

export const freightLanes = [
  freight('court-south', 'court', [point(16, 35), point(25, 35), point(53, 35), point(66, 35),
    point(71, 40), point(65, 45), point(20, 45), point(13, 41)], 3, -3.2),
  freight('east-fork', 'east', [point(91, 34.1), point(101, 34.1), point(117, 39.2), point(137, 52),
    point(142, 59), point(134, 60), point(111, 47), point(91, 43.1)], 3, -3.15),
  freight('south-pans', 'flats', [point(38, 148), point(51, 148), point(80, 149.4), point(103, 146.4),
    point(110, 152), point(105, 158), point(45, 158), point(34, 154)], 3, -3.2),
  freight('watch-stores', 'northwatch', [point(-52, -31), point(-61, -31), point(-83, -31), point(-103, -31),
    point(-107, -35.5), point(-104, -40), point(-54, -40), point(-49, -35.5)], 3, 3.2),
  freight('canyon-outer', 'canyon', [point(54, -19.5), point(63.3, -19.0), point(76, -16.5), point(91, -13.5),
    point(95, -9.5), point(90, -4.5), point(61, -8.8), point(52, -12.8)], 3, 3.2),
  freight('court-west', 'court', [point(-16, 35), point(-26, 35), point(-46, 36), point(-66, 37),
    point(-73, 43), point(-68, 48), point(-26, 46), point(-13, 41)], 3, -3.2),
] as const;

export const TRAFFIC_STATIONS: readonly TrafficStation[] = [
  ...workerCrews.flatMap(({ pickup, handoff }) => [pickup, handoff]),
  ...freightLanes.flatMap(({ source, destination }) => [source, destination]),
];
