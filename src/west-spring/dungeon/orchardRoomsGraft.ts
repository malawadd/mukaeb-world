import type { Point } from '../../free-roam/sim/types';
import { ceramicAt, ceramicOpening, ceramicPrompt, ceramicReadout, forkName as caption, orchardSap, setCeramic,
  type OrchardCeramic } from './orchardCeramic';
import { orchardDistance, orchardForks, orchardGraftStations as stations, orchardNear,
  type ForkId, type OrchardActor, type OrchardRoomGuide } from './orchardRoomsLayout';

type Fork = { salted: boolean; condition: 'intact' | 'cut' | 'grafted' | 'damaged'; bracedUntil: number; scanned: boolean; cutUntil: number };
type Order = { fork: ForkId; at: number };
export type OrchardGraftState = {
  dry: boolean;
  startedAt: number;
  tick: number;
  pulse: ForkId;
  pulseLive: boolean;
  diverted: boolean;
  kiln?: OrchardCeramic;
  fitting: ForkId | null;
  forks: Readonly<Record<ForkId, Fork>>;
  reserves: Readonly<Record<string, boolean>>;
  helperOrder: Order | null;
  reliefUntil: number;
  bypassUntil: number;
  result: 'living' | 'dry' | null;
  delivered: boolean;
  faults: number;
  notice: string;
};

const liveCount = (bed: OrchardGraftState) => orchardForks.filter(id => bed.forks[id].salted && bed.forks[id].condition === 'grafted').length;

export function createOrchardGraft(dry: boolean, tick = 0, kiln?: OrchardCeramic): OrchardGraftState {
  const fork = (salted: boolean): Fork => ({ salted, condition: 'intact', bracedUntil: 0, scanned: false, cutUntil: 0 });
  return { dry, startedAt: tick, tick, pulse: dry ? 'east' : 'west', pulseLive: false, diverted: false, kiln, fitting: null,
    forks: { west: fork(!dry), east: fork(dry), crown: fork(true) }, reserves: {}, helperOrder: null,
    reliefUntil: 0, bypassUntil: 0, result: null, delivered: false, faults: 0,
    notice: 'White scale marks the salted offshoots. Brace and cut their thin shoots, then bind each fork. The bypass can yield one dry tie.' };
}

function patchFork(bed: OrchardGraftState, id: ForkId, patch: Partial<Fork>, notice: string): OrchardGraftState {
  return { ...bed, forks: { ...bed.forks, [id]: { ...bed.forks[id], ...patch } }, notice };
}

function advanceSap(bed: OrchardGraftState, tick: number): OrchardGraftState {
  let next = { ...bed, tick, ...orchardSap({ ...bed, tick }) };
  if (next.helperOrder && tick >= next.helperOrder.at) {
    const fork = next.helperOrder.fork;
    next = patchFork({ ...next, helperOrder: null }, fork, { bracedUntil: tick + 540 }, `The grafter braced the ${fork} fork.`);
  }
  for (const fork of orchardForks) {
    const branch = next.forks[fork];
    if (branch.condition === 'cut' && tick > branch.cutUntil) {
      next = patchFork({ ...next, faults: next.faults + 1 }, fork, { condition: 'damaged' },
        `${caption(fork)} split before it was bound. Bring a living cutting from the reserve rack to splice it.`);
    }
  }
  return next;
}

function nearestBrace(actor: OrchardActor, solo: boolean): ForkId | undefined {
  return orchardForks.find(id => {
    const station = stations.forks[id];
    return orchardNear(actor, station.brace) || (solo && (orchardNear(actor, station.shoot, 2.65) || orchardNear(actor, station.stem, 2.4)));
  });
}

function braceFork(bed: OrchardGraftState, id: ForkId, solo: boolean): OrchardGraftState {
  if (solo) return { ...bed, helperOrder: { fork: id, at: bed.tick + 35 }, notice: `The grafter is walking the brace over to the ${id} fork.` };
  return patchFork(bed, id, { bracedUntil: bed.tick + 540 }, `${caption(id)} braced for a cut.`);
}

function forkAction(bed: OrchardGraftState, id: ForkId, actor: OrchardActor): OrchardGraftState {
  const fork = bed.forks[id];
  if (fork.condition === 'cut') return patchFork(bed, id, { condition: 'grafted', cutUntil: 0 },
    `${caption(id)} bound. The clear vein is carrying sap into a living tie.`);
  if (fork.condition === 'damaged' && bed.reserves[actor.id]) {
    return patchFork({ ...bed, reserves: { ...bed.reserves, [actor.id]: false } }, id,
      { condition: 'intact', cutUntil: 0, scanned: true, bracedUntil: 0 }, `${caption(id)} spliced from the reserve. Follow the outer shoot.`);
  }
  if (fork.condition === 'damaged') return { ...bed, notice: `${caption(id)} needs a reserve cutting. Take one from the southeast rack and splice it here.` };
  return patchFork(bed, id, { scanned: true }, fork.condition === 'grafted' ? 'The new tie is carrying clear sap.'
    : fork.salted ? `${caption(id)} has salt on its thin outer shoot. Save the thick stem.`
      : `${caption(id)} is healthy. Keep its vein in the bed.`);
}

function nearestStem(actor: OrchardActor) {
  return orchardForks.find(id => orchardNear(actor, stations.forks[id].stem));
}

function interact(bed: OrchardGraftState, party: readonly OrchardActor[]) {
  const used = new Set<ForkId | 'reserves' | 'bypass' | 'case'>();
  for (const actor of party) {
    if (!actor.interact || ceramicAt(bed, actor)) continue;
    if (bed.result && orchardNear(actor, stations.case, 2.25) && !used.has('case')) {
      used.add('case');
      bed = { ...bed, delivered: true, notice: bed.result === 'living' ? 'Two living ties are packed in the case.' : 'The dry tie is packed. The low engine walk stays clear.' };
    } else if (!bed.result && orchardNear(actor, stations.reserve) && !used.has('reserves')) {
      used.add('reserves');
      bed = { ...bed, reserves: { ...bed.reserves, [actor.id]: true }, notice: 'Reserve cutting taken. Carry it to a damaged fork to splice the vein.' };
    } else if (!bed.result && orchardNear(actor, stations.bypass) && !used.has('bypass')) {
      used.add('bypass');
      bed = { ...bed, bypassUntil: bed.tick + (bed.dry ? 445 : 560), reliefUntil: bed.tick + 95,
        notice: 'Bypass open. Cut the marked center manifold soon for a single dry tie, or leave the manifold intact to save living ties.' };
    } else if (!bed.result) {
      const id = nearestStem(actor);
      if (!id || used.has(id)) continue;
      used.add(id);
      bed = forkAction(bed, id, actor);
    }
  }
  return bed;
}

type Cut = { kind: 'stem' | 'shoot'; id: ForkId; point: Point } | { kind: 'manifold'; point: Point };
const cuts: readonly Cut[] = [
  ...orchardForks.flatMap(id => ([{ kind: 'stem', id, point: stations.forks[id].stem },
    { kind: 'shoot', id, point: stations.forks[id].shoot }] as const)),
  { kind: 'manifold', point: stations.manifold },
];

function cutTarget(actor: OrchardActor): Cut | null {
  const direction = { x: Math.sin(actor.yaw), z: Math.cos(actor.yaw) };
  let selected: Cut | null = null, score = -Infinity;
  for (const target of cuts) {
    const distance = orchardDistance(actor, target.point);
    if (distance > 2.65 || Math.abs(actor.y) > .9) continue;
    const dot = distance < .62 ? 1 : ((target.point.x - actor.x) * direction.x + (target.point.z - actor.z) * direction.z) / distance;
    if (dot < .52 || dot * 3 - distance < score) continue;
    selected = target;
    score = dot * 3 - distance;
  }
  return selected;
}

function strike(bed: OrchardGraftState, target: Cut): OrchardGraftState {
  if (target.kind === 'manifold') {
    if (bed.tick >= bed.bypassUntil) return { ...bed, notice: 'The manifold is under load. Open the brass bypass by the south bank first.' };
    return { ...bed, result: 'dry', notice: 'The isolated manifold dropped one dry tie. Pack it at the north case.' };
  }
  const { id, kind } = target, fork = bed.forks[id];
  if (fork.condition === 'damaged' || fork.condition === 'grafted') return bed;
  if (kind === 'stem' || !fork.salted) {
    return patchFork({ ...bed, faults: bed.faults + 1 }, id, { condition: 'damaged', scanned: true },
      `${caption(id)} darkened after that cut. Splice a reserve cutting into the thick stem.`);
  }
  if (fork.condition === 'cut') return { ...bed, notice: 'The salted shoot is off. Bind the thick stem with E.' };
  const opening = ceramicOpening(bed, id);
  if (!opening.canPrune) return { ...bed, notice: opening.collar ? `The ${id} collar is shut. Wait for the amber surge or release the collar.`
    : bed.diverted ? `${caption(id)} is receiving diverted sap. Let the surge pass or close the sluice that feeds it.`
      : `${caption(id)} is surging. Let the bright pulse move to the next fork, then strike.` };
  if (!opening.collar && bed.tick >= fork.bracedUntil) return { ...bed, notice: `Brace the ${id} fork first. A clean strike can knock the live tie loose.` };
  const cut = patchFork(bed, id, { condition: 'cut', cutUntil: bed.tick + (bed.dry ? 660 : 840), scanned: true },
    opening.collar ? 'The collar opened on the surge and released. Bind the live stem with E.'
      : 'The salted shoot came free. Bind the live stem with E before it loses pressure.');
  return opening.collar ? { ...cut, fitting: null } : cut;
}

export function stepOrchardGraft(previous: OrchardGraftState, party: readonly OrchardActor[], tick: number): OrchardGraftState {
  let bed = advanceSap(previous, tick);
  for (const actor of party) {
    if (!actor.interact) continue;
    const id = ceramicAt(bed, actor);
    if (!id) continue;
    bed = setCeramic(bed, id);
    break;
  }
  const solo = party.length === 1;
  const touched = new Set<ForkId>();
  for (const actor of party) {
    if (!actor.cast || bed.result) continue;
    const id = nearestBrace(actor, solo);
    if (!id || touched.has(id)) continue;
    touched.add(id);
    bed = braceFork(bed, id, solo);
  }
  const struck = new Set<string>();
  for (const actor of party) {
    if (!actor.attack || bed.result) continue;
    const target = cutTarget(actor);
    if (!target) continue;
    const key = target.kind === 'manifold' ? target.kind : target.id;
    if (struck.has(key)) continue;
    struck.add(key);
    bed = strike(bed, target);
  }
  bed = interact(bed, party);
  if (!bed.result && liveCount(bed) === 2 && orchardForks.every(id => bed.forks[id].condition !== 'damaged')) {
    return { ...bed, result: 'living', notice: 'Two live ties are ready. Pack them in the north case.' };
  }
  return bed;
}

function graftPrompt(bed: OrchardGraftState, actor: OrchardActor) {
  if (bed.result) return orchardNear(actor, stations.case, 2.25) ? 'Pack the root ties' : null;
  const nearby = ceramicAt(bed, actor);
  if (nearby) return ceramicPrompt(bed, nearby);
  if (orchardNear(actor, stations.reserve)) return 'Take a reserve cutting';
  if (orchardNear(actor, stations.bypass)) return 'Open the bypass for a dry tie';
  const id = nearestStem(actor);
  if (!id) return null;
  const condition = bed.forks[id].condition;
  if (condition === 'cut') return `Bind the ${id} stem`;
  if (condition === 'damaged' && bed.reserves[actor.id]) return `Splice the ${id} stem`;
  return `Examine the ${id} fork`;
}

export function orchardGraftGuide(bed: OrchardGraftState, actor: OrchardActor, partySize: number): OrchardRoomGuide {
  const target = cutTarget(actor), brace = nearestBrace(actor, partySize === 1);
  const fault = orchardForks.find(id => bed.forks[id].condition === 'damaged');
  const open = orchardForks.find(id => bed.forks[id].condition === 'cut');
  const opening = target?.kind === 'shoot' && bed.forks[target.id].salted && bed.forks[target.id].condition === 'intact'
    ? ceramicOpening(bed, target.id) : undefined;
  return { objective: bed.result ? 'Walk around the crown root to the north packing case.' : open
    ? `Bind the thick ${open} stem marked by the green ring.` : fault
    ? `Use a reserve cutting to recover the ${fault} fork.` : bed.tick < bed.bypassUntil
      ? 'Cut the center manifold while its bypass is open.' : 'Save two living ties or isolate the manifold for one dry tie.',
  detail: `${liveCount(bed)}/2 living ties · ${caption(bed.pulse)} ${bed.pulseLive ? 'surging' : 'at rest'}`
    + (open ? ` · ${Math.ceil((bed.forks[open].cutUntil - bed.tick) / 60)}s to bind`
      : target && target.kind !== 'manifold' ? ` · Facing ${target.id} ${target.kind}` : '')
    + (opening ? ` · ${opening.canPrune ? 'Sap window open' : opening.collar ? 'Collar shut' : 'Wait for sap'}` : ''),
  tool: brace && !bed.result ? bed.helperOrder?.fork === brace ? 'Grafter on the way'
    : bed.forks[brace].bracedUntil > bed.tick ? `Refresh brace (${Math.ceil((bed.forks[brace].bracedUntil - bed.tick) / 60)}s)` : `Brace ${brace} fork` : undefined,
  notice: bed.notice, prompt: graftPrompt(bed, actor), warning: opening?.canPrune === false || !!fault,
  supply: ceramicReadout(bed, ceramicAt(bed, actor)) };
}
