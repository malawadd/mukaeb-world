import type { LiveNpc, WorkPoint } from './lifeTypes';
import { surfaceHeight } from './spineSurfaces';
import { groundHeight } from './terrain';

function job(x: number, z: number, work: WorkPoint['work'], seconds: number): WorkPoint {
  return { x, z, work, wait: seconds * 60 };
}

const workers = [
  { id: 'roof-tender', name: 'Layla · Roof tender', support: 'court-roof-west',
    lines: 'Dyers send orders by ribbon spool. Check the windsock across the bridge before you open the west banner.',
    jobs: [job(-42.3, 5.7, 'market', 4), job(-38.3, 5.7, 'tend', 5), job(-37.2, 5.7, 'market', 2)],
    rest: job(-42.2, 5.6, 'lantern', 8) },
  { id: 'channel-tender', name: 'Hasan · Channel tender', support: 'canyon-west-terrace',
    lines: 'The seal hanging at the lower gauge matches the turnout above. If the wheel points to the wrong bank, Amber Cistern waits dry.',
    jobs: [job(10.3, -36.1, 'well', 4), job(12.9, -37.5, 'tend', 5), job(10.5, -33.6, 'well', 3)],
    rest: job(10.3, -36.1, 'lantern', 8) },
  { id: 'ridge-mechanic', name: 'Mina · Ridge mechanic', support: 'ridge-lookout',
    lines: 'The next shelf is high enough to catch your wing, but low enough to launch again. Go through the rings and touch both roosts.',
    jobs: [job(113.25, -130.8, 'tend', 5), job(112, -131.7, 'market', 3), job(110.1, -131.8, 'tend', 4)],
    rest: job(113.25, -130.8, 'lantern', 8) },
  { id: 'northwatch-keeper', name: 'Tariq · Watchkeeper', support: 'northwatch-shelf',
    lines: 'Hares favor the lee side. Their tracks point out our safer path to the old flag. Raise the shelf lamp before night falls.',
    jobs: [job(-125, -99, 'tend', 3), job(-125.6, -99.35, 'market', 4), job(-127.25, -99.5, 'tend', 5)],
    rest: job(-125.1, -99, 'lantern', 8) },
  { id: 'hoist-loader', name: 'Rima · Freight loader', support: undefined,
    lines: 'The salt wagon stops here for its scale check and takes the sealed crate on to Caravan Court. Bring your own cart for the manifest round.',
    jobs: [job(79.5, 35.8, 'load', 4), job(81.4, 34.6, 'market', 5), job(80.8, 32.5, 'tend', 3)],
    rest: job(81.4, 34.6, 'lantern', 8) },
  { id: 'spring-keeper', name: 'Nada · Spring gardener', support: 'west-spring-deck',
    lines: 'Start down at the reeds. Clear the intake before opening the top gate, then let the water reach the beds a little at a time.',
    jobs: [job(-125.15, 89.1, 'well', 4), job(-125.05, 91.5, 'tend', 6), job(-125.15, 92.7, 'well', 3)],
    rest: job(-125.1, 89.1, 'lantern', 8) },
] as const;

export const SPINE_WORK_SCHEDULES = new Map(workers.map(({ id, jobs, rest }) => [id as string, { jobs, rest }]));

export function startingSpineNpcs(): readonly LiveNpc[] {
  return workers.map(({ id, name, lines, jobs, support }) => {
    const { x, z, work, wait } = jobs[0];
    const y = support ? surfaceHeight(support, x, z) : groundHeight(x, z);
    if (y === undefined) throw new Error(`Worker placement lies outside its support: ${id}`);
    return { id, name, lines, x, y, z, zone: 'basin', yaw: .45, role: 'district-worker', activity: work, speed: 0, waypoint: 0, wait };
  });
}
