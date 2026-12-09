import { NPCS } from './layout';
import { groundHeight } from './terrain';
import type { LiveNpc, WorkPoint } from './lifeTypes';
import type { Npc, Point, Position } from './types';
import { startingSpineNpcs } from './spineWork';

export const SUPPLY_POINTS = {
  depot: { x: -2.5, z: 10.9 },
  spare: { x: -5.0, z: 9.8 },
  rack: { x: -8.0, z: 12.0 },
  crossing: { x: 35.7, z: -30 },
  stockpile: { x: 38.2, z: -46.6 },
} as const satisfies Record<string, Point>;

export const PORTER_PATH: readonly Point[] = [
  SUPPLY_POINTS.crossing, { x: 35.9, z: -37.4 }, { x: 37.1, z: -45 }, SUPPLY_POINTS.stockpile,
];

export const DRIVER_SEAT = { x: .20, y: 1.15, z: 1.07 } as const;

function work(x: number, z: number, activity: WorkPoint['work'], seconds: number): WorkPoint {
  return { x, z, work: activity, wait: seconds * 60 };
}

export const STABLE_JOBS = [work(-1.5, 12, 'tend', 3), work(.6, 11.25, 'tend', 5), work(-3.2, 7.4, 'market', 2)];
export const STABLE_NIGHT = [work(-1.5, 12, 'tend', 6), work(-4.9, 14.7, 'rest', 7)];
export const KEEPER_JOBS = [work(39.5, -48, 'lantern', 2), work(39.15, -45.2, 'tend', 4), work(42.8, -46.5, 'rest', 3)];
export const KEEPER_NIGHT = [work(39.5, -48, 'lantern', 4), work(42.8, -46.5, 'lantern', 3), work(46.3, -46.5, 'lantern', 4)];

const residentDefinitions = [
  { id: 'cloth-merchant', name: 'Hala · Dyer', lines: 'The canyon wind tests every knot. I tighten the shade cloth before the afternoon gusts.',
    jobs: [work(-12.35, 4.6, 'market', 4), work(-9.8, 5.1, 'market', 3), work(-12.5, 7.4, 'rest', 3)], rest: work(-12.5, 7.4, 'lantern', 8) },
  { id: 'water-carrier', name: 'Sami · Water carrier', lines: 'The well supplies the market until the water cart comes around again.',
    jobs: [work(-21.55, 13.3, 'well', 5), work(-20.5, 11.7, 'walk', 0), work(-13.5, 8.0, 'market', 3), work(-20.5, 11.7, 'walk', 0)], rest: work(-21.55, 13.3, 'well', 7) },
  { id: 'road-surveyor', name: 'Leen · Road surveyor', lines: 'Follow the salt-white stones uphill. The ridge is visible from the road marker.',
    jobs: [work(30.9, -24.2, 'rest', 5), work(30, -28.6, 'market', 4), work(32.4, -34, 'rest', 4)], rest: work(30, -28.6, 'lantern', 8) },
  { id: 'waystation-mender', name: 'Omar · Harness mender', lines: 'A loose harness will rattle all the way back to Caravan Court. I check the knots at every stop.',
    jobs: [work(66.5, 32.0, 'tend', 5), work(68.5, 26.3, 'market', 5), work(65.5, 24.7, 'rest', 4)], rest: work(68.5, 26.3, 'lantern', 8) },
  { id: 'salt-gatherer', name: 'Deema · Salt gatherer', lines: 'The pale patches dry first. Those are the seams I scrape after dawn.',
    jobs: [work(56.5, 122.1, 'tend', 6), work(54.3, 117.0, 'well', 4), work(50.4, 120.2, 'rest', 5)], rest: work(50.4, 120.2, 'lantern', 8) },
  { id: 'road-guide', name: 'Rafi · Trail guide', lines: 'Loaded wagons stay on the wide road. The cut through the canyon is better on foot.',
    jobs: [work(0.2, -2.3, 'rest', 4), work(3.3, -7.7, 'market', 4), work(5, -10.7, 'rest', 3)], rest: work(0.2, -2.3, 'lantern', 8) },
  { id: 'spring-basin-keeper', name: 'Bisan · Basin keeper', lines: 'The high spring feeds this basin through the flume over the wagon road. The spillway steps wind back up to the growers’ yard.',
    jobs: [work(-102.4, 93.48, 'well', 8), work(-101.8, 94.5, 'tend', 6), work(-102.15, 95.02, 'rest', 5)],
    rest: work(-102.15, 95.02, 'lantern', 9) },
  { id: 'spring-reed-weaver', name: 'Zeina · Reed weaver', lines: 'I lay clean screens here before taking them uphill. Take the southern path if you’re looking for Skitterbank.',
    jobs: [work(-101.8, 98.95, 'tend', 7), work(-101.04, 99.1, 'market', 6), work(-101.68, 96.9, 'rest', 4)],
    rest: work(-101.68, 96.9, 'lantern', 8) },
] as const;

export const RESIDENT_JOBS = new Map(residentDefinitions.map(({ id, jobs, rest }) => [id as string, { jobs, rest }]));

export function onGround(point: Point): Position {
  return { ...point, y: groundHeight(point.x, point.z) };
}

export function startingNpcs(): LiveNpc[] {
  const named = NPCS.map((npc): LiveNpc => ({
    ...npc, role: npc.id as LiveNpc['role'], activity: npc.id === 'keeper' ? 'lantern' : 'tend', speed: 0, waypoint: 0, wait: 0,
  }));
  const porter: Npc = {
    ...onGround(SUPPLY_POINTS.crossing), id: 'porter', name: 'Saif · Cistern porter', zone: 'basin', yaw: Math.PI,
    lines: 'I meet Bram here and carry lamp supplies the last stretch to the cistern.',
  };
  const residents = residentDefinitions.map(({ id, name, lines, jobs }): LiveNpc => ({
    ...onGround(jobs[0]), id, name, lines, zone: 'basin', yaw: .55, role: 'resident',
    activity: jobs[0].work, speed: 0, waypoint: 0, wait: jobs[0].wait,
  }));
  return [...named, { ...porter, role: 'porter', activity: 'rest', speed: 0, waypoint: 0, wait: 0 }, ...residents, ...startingSpineNpcs()];
}
