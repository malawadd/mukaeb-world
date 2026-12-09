import type { Point, Position } from '../../free-roam/sim/types';
import { animalHome, animalShelters, animalStations, nearestRoomStation, roomDistance, type RoomActor, type RoomGuide } from './roomsLayout';

export type PupBehavior = 'watching' | 'following' | 'retreat' | 'sheltered' | 'rescued';
type Pup = Position & { yaw: number; fear: number; behavior: PupBehavior };
export type AnimalRoom = {
  pup: Pup;
  shelter: Point;
  leader: string | null;
  startedAt: number;
  dry: boolean;
  stage: 0 | 1 | 2;
  spillHeldUntil: number;
  spillReadyAt: number;
  snackReadyAt: number;
  aidReady: boolean;
  retreats: number;
  notice: string;
};

const stand = (point: Point): Pup => ({ ...point, y: 0, yaw: Math.PI, fear: 0, behavior: 'watching' });
const between = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export const newAnimalRoom = (tick: number, dry: boolean): AnimalRoom => ({ pup: stand(animalHome), shelter: animalHome,
  leader: null, startedAt: tick, dry, stage: 0, spillHeldUntil: 0, spillReadyAt: 0, snackReadyAt: 0, aidReady: false, retreats: 0,
  notice: 'Use a low call near the brineback. Walk with it and read the floor before you cross.' });

export function animalTide(state: AnimalRoom, tick: number) {
  if (tick < state.spillHeldUntil) return 'covered' as const;
  const clock = (tick - state.startedAt + (state.dry ? 183 : 0)) % 660;
  return clock < 370 ? 'low' as const : clock < 493 ? 'rising' as const : 'surge' as const;
}

export function inSpillLane(point: Point) {
  return Math.abs(point.x) < 4.85 && point.z > -3.24 && point.z < 5.1;
}

const stations = { ...animalStations, call: animalHome };
type Station = keyof typeof stations;

function stationAt(state: AnimalRoom, actor: RoomActor): Station | null {
  return nearestRoomStation(actor, { ...stations, call: state.pup }, 2.47);
}

function useStation(state: AnimalRoom, actor: RoomActor, site: Station, tick: number, size: number): AnimalRoom {
  const { pup } = state;
  if (site === 'call') {
    if (pup.behavior === 'retreat' || pup.fear > 31) return { ...state, notice: 'The brineback is still rattling. Stand back and let it settle at shelter.' };
    return { ...state, leader: actor.id, pup: { ...pup, behavior: 'following' },
      notice: 'The brineback picked up your trail. Walk two to eight paces ahead and slow at the water cuts.' };
  }
  if (site === 'sluice') {
    if (tick < state.spillReadyAt) return { ...state, notice: 'The diversion spool is winding back. Use a dry side lane if the middle fills.' };
    return { ...state, spillHeldUntil: tick + 350, spillReadyAt: tick + 650,
      notice: 'Spillway diverted. The center is dry for just under six seconds.' };
  }
  if (site === 'keep') {
    if (tick < state.snackReadyAt) return { ...state, notice: 'The keeper is wrapping another saltleaf bundle. Give the pup time under shelter.' };
    if (roomDistance(pup, animalStations.keep) > 7) return { ...state, notice: 'The pup cannot smell the saltleaf yet. Bring it closer to the dry bank.' };
    return { ...state, pup: { ...pup, fear: Math.max(0, pup.fear - 49) }, snackReadyAt: tick + 680,
      notice: 'Saltleaf calmed its shell. The east refuge is a good place to release it again.' };
  }
  if (site === 'bell') {
    if (size > 1) return { ...state, notice: 'One player guides. Send another to the west diversion and the third to east shelter or the hearth.' };
    return { ...state, aidReady: true, notice: 'Your runner will divert the spill once when the pup reaches the lower threshold.' };
  }
  if (state.stage < 2 || roomDistance(pup, animalStations.hearth) > 3.7) {
    return { ...state, notice: 'Bring the brineback close to the hearth. A whistle from here won’t cross the spillway.' };
  }
  if (pup.fear > 24) return { ...state, notice: 'The hearth is safe. Wait for its shell to stop rattling before calling it inside.' };
  return { ...state, leader: null, pup: { ...pup, behavior: 'rescued' }, notice: 'The brineback is home. Its keeper releases the inner gate.' };
}

function towards(pup: Pup, target: Point, distance: number, remaining = 0) {
  const dx = target.x - pup.x, dz = target.z - pup.z, span = Math.hypot(dx, dz);
  if (span <= remaining || span < .001) return pup;
  const stride = Math.min(span - remaining, distance);
  return { ...pup, x: pup.x + dx / span * stride, z: pup.z + dz / span * stride, yaw: Math.atan2(dx, dz) };
}

function advanceAnimal(state: AnimalRoom, party: readonly RoomActor[], tick: number): AnimalRoom {
  let { pup, shelter } = state;
  if (pup.behavior === 'rescued' || pup.behavior === 'watching') return state;
  if (pup.behavior === 'retreat') {
    pup = towards(pup, shelter, .124);
    if (roomDistance(pup, shelter) < .35) pup = { ...pup, behavior: 'sheltered' };
    return { ...state, pup };
  }
  if (pup.behavior === 'sheltered') return pup.fear <= 0 ? state : { ...state, pup: { ...pup, fear: Math.max(0, pup.fear - .7) } };
  const leader = party.find(actor => actor.id === state.leader && Math.abs(actor.y) < 1.05);
  if (!leader) return { ...state, leader: null, pup: { ...pup, behavior: 'sheltered' }, notice: 'The brineback paused. Let another player call it.' };
  if (state.aidReady && state.stage < 2 && tick >= state.spillReadyAt && pup.z > -3.24 && pup.z < 6.72 && Math.abs(pup.x) < 5.5) {
    state = { ...state, aidReady: false, spillHeldUntil: tick + 315, spillReadyAt: tick + 650,
      notice: 'The runner pulled the diversion. Keep walking through the middle while the floor is dry.' };
  }
  const span = roomDistance(pup, leader), spill = animalTide(state, tick) === 'surge';
  const watery = spill && inSpillLane(pup), blocked = spill && inSpillLane(leader) && !inSpillLane(pup);
  const delta = watery ? 2.4 : leader.run && span < 5.7 ? .61 : span > 9 ? .12 : -.42;
  const fear = between(pup.fear + delta, 0, 100);
  if (fear >= 66) {
    return { ...state, leader: null, retreats: state.retreats + 1, pup: { ...pup, fear, behavior: 'retreat' },
      notice: watery ? 'The surge startled it. It ran back to its last shelter. Wait for the shell rattle to stop.'
        : 'The brineback lost its nerve. Return to its last shelter and call gently.' };
  }
  if (!blocked && !watery && span < 10.6) pup = towards(pup, leader, .0665, 1.74);
  pup = { ...pup, fear };
  const reached = animalShelters.find(site => roomDistance(pup, site) < 2.0);
  if (reached) shelter = reached;
  const stage = pup.z <= -4.2 ? 2 : pup.z <= 4.9 && state.stage === 0 ? 1 : state.stage;
  const changed = stage > state.stage;
  return { ...state, pup, shelter, stage, notice: changed ? stage === 2 ? 'Both cuts are clear. Lead it to the warm hearth.'
    : 'The first cut is clear. Keep your pace through the next sill.' : state.notice };
}

export function stepAnimalRoom(state: AnimalRoom, party: readonly RoomActor[], tick: number) {
  const used = new Set<Station>();
  for (const actor of party) {
    if (!actor.interact || state.pup.behavior === 'rescued') continue;
    const site = stationAt(state, actor);
    if (!site || used.has(site)) continue;
    used.add(site);
    state = useStation(state, actor, site, tick, party.length);
  }
  return advanceAnimal(state, party, tick);
}

export function animalGuide(state: AnimalRoom, actor: RoomActor, tick: number): RoomGuide {
  const site = stationAt(state, actor), tide = animalTide(state, tick);
  const retreating = state.pup.behavior === 'retreat' || state.pup.behavior === 'sheltered' && state.pup.fear > 31;
  const prompts: Record<Station, string> = {
    call: retreating ? 'Wait for the shell rattle' : 'Give the brineback a low call', bell: 'Signal the spillway runner',
    sluice: tick < state.spillReadyAt ? 'Inspect the diversion spool' : 'Divert the spillway',
    keep: 'Crush a calming saltleaf', hearth: 'Call the brineback into the hearth',
  };
  return {
    objective: retreating ? 'Find the brineback’s last shelter and let it settle.' : state.stage === 2
      ? 'Walk it to the north hearth and call it home.' : state.leader
        ? 'Guide it through the cuts or take the dry side banks.' : 'Approach the brineback and give a low call.',
    detail: `Cuts ${state.stage}/2 · Spillway ${tide} · Shell ${state.pup.fear < 24 ? 'quiet' : state.pup.fear < 48 ? 'rattling' : 'shaking'}`,
    notice: tide === 'rising' && state.pup.behavior === 'following' ? 'Water gathering at the center cut. Move it onto a dry bank or pull the diversion.' : state.notice,
    prompt: site ? prompts[site] : null,
    warning: tide === 'rising' || tide === 'surge',
  };
}
