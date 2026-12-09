import type { Point } from '../free-roam/sim/types';
import { lanternDesk } from './quest/lanternQuest';
import { firstDrawBranch, type FirstDrawBranch } from './quest/marshFirstDrawFlow';
import type { QuestBook } from './quest/questTypes';

export type Workshop = 'Caravan Terrace' | 'Freight market' | 'Guest court' | 'Waterworks' | 'Orchards'
  | 'Spillhouse Landing' | 'Reed Reserve Landing' | 'Dusk Garden' | 'Dusk Loading Table' | 'Imprint shop' | 'Weight rack'
  | 'Charter trough' | 'Charter orchard';
export type WorkPhase = 'gathering' | 'outbound' | 'working' | 'returning';
export type WorkLoad = 'basket' | 'roll' | 'jar';
export type OrchardWorkOrder = 'growers' | 'reserve';
export type LanternWorkOrder = 'desk' | 'market' | 'crew';
export type CrownWorkOrder = { kind: 'public' | 'service'; startedAt: number };
export type MarshWorkOrder = { kind: FirstDrawBranch; startedAt: number; setting?: 'testing' | 'commissioned'; ending?: 'garden' | 'trade' };
export type ArchiveWorkOrder = { kind: 'public' | 'market'; startedAt: number };
export type WaterShareWorkOrder = { kind: 'refill' | 'orchard'; startedAt: number };
type Job = {
  name: string;
  site: Workshop;
  work: string;
  output: string;
  color: number;
  cargo: number;
  load: WorkLoad;
  walk: readonly Point[];
};

const point = (x: number, z: number) => ({ x, z });
export const instanceJobs: readonly Job[] = [
  { name: 'Zahra', site: 'Caravan Terrace', work: 'Sort arriving provisions', output: 'provision bundles', color: 0x639884, cargo: 0xac903c, load: 'basket',
    walk: [point(-11.8, 61.7), point(-8.5, 65), point(-9, 68.6), point(-12.4, 69.4)] },
  { name: 'Rafi', site: 'Caravan Terrace', work: 'Fit wagon harnesses', output: 'repaired tack', color: 0x944c4f, cargo: 0xaa7950, load: 'roll',
    walk: [point(-11.3, 75.5), point(-7, 75.5), point(-6.4, 71.2), point(-9.5, 71.2)] },
  { name: 'Maysa', site: 'Caravan Terrace', work: 'Blend the trail kitchen’s herbs', output: 'meals for riders', color: 0x8276ac, cargo: 0x90aa54, load: 'basket',
    walk: [point(7.6, 69.6), point(11.2, 69.6), point(14, 70.5), point(16.3, 73)] },
  { name: 'Kamal', site: 'Caravan Terrace', work: 'Refill and seal water jars', output: 'filled jars', color: 0x5e799d, cargo: 0x599087, load: 'jar',
    walk: [point(21.7, 64.7), point(19.4, 67.7), point(18.5, 69.7), point(20.5, 71.6)] },
  { name: 'Layla', site: 'Guest court', work: 'Bring clean linen to the guesthouse', output: 'prepared guest rooms', color: 0xb77487, cargo: 0xe6ca97, load: 'roll',
    walk: [point(-14.8, 59.2), point(-17.8, 57.2), point(-20.65, 54), point(-20.65, 51.1)] },
  { name: 'Hadi', site: 'Freight market', work: 'Count reed and ceramic orders', output: 'checked orders', color: 0xad9a4c, cargo: 0x4d8f91, load: 'basket',
    walk: [point(17.2, 46.6), point(18.35, 43.0), point(18.35, 40.2), point(18.5, 37.2)] },
  { name: 'Salah', site: 'Freight market', work: 'Move empty baskets back to the hall', output: 'returned baskets', color: 0xd08c54, cargo: 0xad774b, load: 'basket',
    walk: [point(14.5, 42.4), point(13.4, 35.5), point(13.4, 27.5), point(15.6, 23.4), point(15.6, 18.7), point(17.0, 15.7)] },
  { name: 'Wafa', site: 'Waterworks', work: 'Sample the pool at the keeper’s marks', output: 'water readings', color: 0x3c918e, cargo: 0x62b7b1, load: 'jar',
    walk: [point(2.65, 19.2), point(.5, 16.35), point(-6, 16.25), point(-9.4, 15.8)] },
  { name: 'Ilyas', site: 'Orchards', work: 'Pick and hand-sort high orchard fruit', output: 'fruit baskets', color: 0x9f6951, cargo: 0xe3a252, load: 'basket',
    walk: [point(26.2, -13.4), point(26.35, -17.8), point(26.3, -22.7), point(26.3, -25.05)] },
  { name: 'Nahla', site: 'Orchards', work: 'Plant shade-bed cuttings', output: 'seedling trays', color: 0x76994e, cargo: 0x8baf55, load: 'basket',
    walk: [point(38.1, 26.5), point(42.5, 26.5), point(44.9, 25.6), point(45.3, 23.2)] },
  { name: 'Omar', site: 'Orchards', work: 'Pack orchard clippings for the reed loft', output: 'leaf bundles', color: 0x8d6a9d, cargo: 0xa8aa64, load: 'roll',
    walk: [point(50.12, 28.3), point(49, 28.6), point(47.45, 29.2), point(47.45, 31.1)] },
];

const speed = 4.26 / 60;
function schedule(job: Job, i: number) {
  const legs = job.walk.slice(1).map((to, j) => {
    const from = job.walk[j], dx = to.x - from.x, dz = to.z - from.z;
    return { from, dx, dz, length: Math.hypot(dx, dz), yaw: Math.atan2(dx, dz) };
  });
  const travel = Math.ceil(legs.reduce((sum, leg) => sum + leg.length, 0) / speed);
  const gather = 145 + i * 29 % 119, work = 190 + i * 47 % 143;
  return { job, gather, travel, work, legs, cycle: gather + travel * 2 + work, offset: (i * 137) % (travel + work + gather) };
}

const scheduled = instanceJobs.map(schedule);
const orchards = {
  growers: instanceJobs.map((job, i) => job.name === 'Omar' ? schedule({ ...job, load: 'basket', cargo: 0x88a84b,
    work: 'Carry recovered starts to the growers’ sorting shelter', output: 'starter trays',
    walk: [point(47.9, 26.15), point(47.45, 28.4), point(47.45, 31.1)] }, i) : scheduled[i]),
  reserve: instanceJobs.map((job, i) => job.name === 'Nahla' ? schedule({ ...job, load: 'basket', cargo: 0x9cbb58,
    work: 'Raise new forks from the recovered motherstock', output: 'reserve starts',
    walk: [point(43.44, 26.34), point(44.9, 25.6), point(45.3, 23.2)] }, i) : scheduled[i]),
};
const lanternFreight = {
  desk: instanceJobs.map((job, i) => job.name === 'Hadi' ? schedule({ ...job,
    work: 'Check the Spur shipment and take its receipt', output: 'manifests',
    walk: [lanternDesk, point(18.87, 46.75)] }, i) : undefined),
  market: instanceJobs.map((job, i) => job.name === 'Hadi' ? schedule({ ...job, cargo: 0x7ba6aa,
    work: 'Grade and issue the Lantern Spur freight', output: 'freight checks',
    walk: [point(19.35, 46.83), point(18.35, 43.0), point(18.35, 40.2), point(18.5, 37.2)] }, i) : undefined),
  crew: instanceJobs.map((job, i) => job.name === 'Salah' ? schedule({ ...job, cargo: 0xb56a44,
    work: 'Bring maintenance crates to the Lantern Spur', output: 'crew checks',
    walk: [point(17.55, 46.87), point(15.9, 46.87), point(15.9, 55.7), point(19.28, 55.7)] }, i) : undefined),
};

const crownAllocation = {
  public: instanceJobs.map((job, i) => job.name === 'Wafa' ? schedule({ ...job, site: 'Spillhouse Landing', cargo: 0x55a6a0,
    work: 'Draw water for seedlings at the holding pool', output: 'watered starter trays',
    walk: [point(89.8, 10.6), point(92.1, 9.45), point(92.1, 7.8)] }, i) : undefined),
  service: instanceJobs.map((job, i) => job.name === 'Rafi' ? schedule({ ...job, site: 'Spillhouse Landing', cargo: 0xca9b5e,
    work: 'Rinse and wrap wagon gear at the freight wash rack', output: 'clean harness lots',
    walk: [point(99.5, 12.7), point(98.65, 10.35), point(97.15, 8.55)] }, i) : undefined),
};

const marshJobs = {
  nursery: instanceJobs.map((job, i) => job.name === 'Nahla' ? schedule({ ...job, site: 'Reed Reserve Landing', cargo: 0x90aaa1,
    work: 'Tend low-water reed shelters beside the shoal', output: 'new reed shelters',
    walk: [point(88.95, 5.05), point(89.77, 3.7), point(90.58, 3.15)] }, i) : undefined),
  growers: instanceJobs.map((job, i) => job.name === 'Omar' ? schedule({ ...job, site: 'Reed Reserve Landing', load: 'basket', cargo: 0xa6ac57,
    work: 'Load the first feeder-raised trays for the growers', output: 'feeder starter trays',
    walk: [point(100.5, .9), point(98.85, 3.29), point(97.8, 3.29)] }, i) : undefined),
};

const firstDrawJobs = {
  nursery: { testing: ['Check the nursery’s test draw', 'nursery water samples'],
    commissioned: ['Weave and place baffles at the quiet reed edge', 'woven shoal refuges'] },
  growers: { testing: ['Sample the starter-tray feeder at the turnout', 'feeder water samples'],
    commissioned: ['Grade the first clear-fed trays for the growers', 'graded starter lots'] },
} as const;

const hollowJobs = {
  garden: instanceJobs.map((job, i) => job.name === 'Nahla' ? schedule({ ...job, site: 'Dusk Garden', cargo: 0xad92b0,
    work: 'Plant the paired seeds in the public dusk beds', output: 'evening flower beds',
    walk: [point(100.3, 1.15), point(103.4, 1.4), point(103.3, 3.5)] }, i) : undefined),
  trade: instanceJobs.map((job, i) => job.name === 'Omar' ? schedule({ ...job, site: 'Dusk Loading Table', cargo: 0xa98ba1,
    work: 'Pack paired seed in violet market jars', output: 'paired seed jars',
    walk: [point(102.8, 1.25), point(106.8, 1.42), point(108.1, 2.8)] }, i) : undefined),
};

const archiveJobs = {
  public: instanceJobs.map((job, i) => job.name === 'Kamal' ? schedule({ ...job, site: 'Imprint shop', load: 'roll', cargo: 0xe1bb93,
    work: 'Copy the public draw from the certified charter', output: 'public draw plates',
    walk: [point(98.45, 1.04), point(98.45, -.8), point(99, -1.75)] }, i) : undefined),
  market: instanceJobs.map((job, i) => job.name === 'Salah' ? schedule({ ...job, site: 'Weight rack', cargo: 0xcd884a,
    work: 'Use the charter weights to certify the market measures', output: 'verified jar measures',
    walk: [point(104.65, -.68), point(104.15, -1.66), point(103.73, -2.39)] }, i) : undefined),
};

const waterShareJobs = {
  refill: instanceJobs.map((job, i) => job.name === 'Wafa' ? schedule({ ...job, site: 'Charter trough', load: 'jar', cargo: 0x73b9b2,
    work: 'Fill public jars during the first charter shift', output: 'certified public jars',
    walk: [point(90.58, -3.25), point(90.66, -4.05), point(91.0, -5.1)] }, i) : undefined),
  orchard: instanceJobs.map((job, i) => job.name === 'Ilyas' ? schedule({ ...job, site: 'Charter orchard', cargo: 0x8ab46d,
    work: 'Flush the upper runnels and water young stock', output: 'irrigated starter beds',
    walk: [point(87.85, -6.3), point(87.61, -8.06), point(87.58, -9.34)] }, i) : undefined),
};

export function waterShareOrder(book: QuestBook): WaterShareWorkOrder | undefined {
  const kind = book.flags.commonDrawRefill ? 'refill' : book.flags.commonDrawOrchard ? 'orchard' : undefined;
  return kind ? { kind, startedAt: book.commonDrawResolvedAt ?? 0 } : undefined;
}

export function archiveWorkOrder(book: QuestBook): ArchiveWorkOrder | undefined {
  const kind = book.flags.threadglassPublic ? 'public' : book.flags.threadglassMarket ? 'market' : undefined;
  return kind ? { kind, startedAt: book.threadglassResolvedAt ?? 0 } : undefined;
}

export function orchardWorkOrder(flags: Readonly<Record<string, true>>): OrchardWorkOrder | undefined {
  return flags.orchardGrowers ? 'growers' : flags.orchardReserve ? 'reserve' : undefined;
}

export function lanternWorkOrder(flags: Readonly<Record<string, true>>): LanternWorkOrder | undefined {
  return flags.lanternMarket ? 'market' : flags.lanternCrew ? 'crew' : flags.orchardResolved ? 'desk' : undefined;
}

export function crownWorkOrder(book: QuestBook): CrownWorkOrder | undefined {
  const kind = book.flags.crownPublic ? 'public' : book.flags.crownService ? 'service' : undefined;
  return kind ? { kind, startedAt: book.crownAllocatedAt ?? 0 } : undefined;
}

export function marshWorkOrder(book: QuestBook): MarshWorkOrder | undefined {
  const kind = firstDrawBranch(book);
  if (!kind) return;
  if (book.flags.hollowGarden || book.flags.hollowTrade) {
    return { kind, startedAt: book.hollowResolvedAt ?? 0, ending: book.flags.hollowGarden ? 'garden' : 'trade' };
  }
  if (book.flags.firstDrawCommissioned) return { kind, startedAt: book.firstDrawCommissionedAt ?? 0, setting: 'commissioned' };
  return { kind, startedAt: book.marshReleasedAt ?? 0, setting: book.progress['first-draw'] === 'bench' ? 'testing' : undefined };
}

export const instanceMukaebs = 1 + instanceJobs.length;

function onRoute(job: typeof scheduled[number], progress: number, returning: boolean) {
  const span = job.legs.reduce((total, { length }) => total + length, 0);
  let traveled = Math.max(0, Math.min(span, progress * speed));
  for (const [i, leg] of job.legs.entries()) {
    if (traveled <= leg.length || i === job.legs.length - 1) {
      const t = Math.min(1, traveled / leg.length);
      return { x: leg.from.x + t * leg.dx, z: leg.from.z + t * leg.dz, yaw: leg.yaw + (returning ? Math.PI : 0) };
    }
    traveled -= leg.length;
  }
  throw new Error('A workshop route needs two endpoints');
}

export function instanceWork(tick: number, orchard?: OrchardWorkOrder, freight?: LanternWorkOrder,
  allocation?: CrownWorkOrder, reserve?: MarshWorkOrder, archive?: ArchiveWorkOrder, waterShare?: WaterShareWorkOrder) {
  return (orchard ? orchards[orchard] : scheduled).map((baseline, i) => {
    const share = waterShare && waterShareJobs[waterShare.kind][i];
    const copy = archive && archiveJobs[archive.kind][i];
    const release = reserve && (reserve.ending ? hollowJobs[reserve.ending][i] : marshJobs[reserve.kind][i]);
    const branch = allocation && crownAllocation[allocation.kind][i];
    const entry = share || copy || release || branch || (freight && lanternFreight[freight][i]) || baseline;
    const { job, gather, travel, work, cycle, offset } = entry;
    const setting = release && reserve.setting;
    const drawJob = setting && firstDrawJobs[reserve.kind][setting];
    const startedAt = share ? waterShare.startedAt : copy ? archive.startedAt : release ? reserve.startedAt : branch ? allocation.startedAt : undefined;
    const clock = startedAt === undefined ? tick + offset : Math.max(0, tick - startedAt);
    const cursor = clock % cycle;
    const outbound = cursor - gather, working = outbound - travel, returning = working - work;
    const phase: WorkPhase = outbound < 0 ? 'gathering' : working < 0 ? 'outbound' : returning < 0 ? 'working' : 'returning';
    const progress = phase === 'returning' ? travel - returning : outbound;
    const completed = Math.max(0, Math.floor((clock + travel) / cycle));
    return { job: drawJob ? { ...job, work: drawJob[0], output: drawJob[1],
      cargo: setting === 'testing' ? 0x8fb9b3 : job.cargo, load: setting === 'testing' ? 'jar' as const : job.load } : job,
    phase, completed, ...onRoute(entry, progress, phase === 'returning') };
  });
}
