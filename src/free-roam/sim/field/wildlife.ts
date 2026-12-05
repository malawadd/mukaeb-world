import { blocked, distance } from '../collision';
import { emitSound } from '../sound';
import { groundHeight } from '../terrain';
import type { Point, Position, RoamSnapshot, VehicleState } from '../types';

export type WildlifeSpecies = 'salt-skitter' | 'glass-lizard' | 'dune-hare' | 'lantern-moth' | 'ridge-kite';
export type WildlifeActor = VehicleState & {
  id: string; species: WildlifeSpecies; activity: 'gather' | 'bask' | 'forage' | 'roost' | 'circle' | 'scatter' | 'perch';
  previous?: Position;
};
type Retreat = Point & { since: number };
export type WildlifeState = { actors: WildlifeActor[]; sightings: WildlifeSpecies[]; retreats: Record<string, Retreat> };
type Habitat = { species: WildlifeSpecies; x: number; z: number; radius: number; count: number; season: RoamSnapshot['life']['day']['phase'] };

export const WILDLIFE_NAMES: Record<WildlifeSpecies, string> = {
  'salt-skitter': 'Salt skitter', 'glass-lizard': 'Glass lizard', 'dune-hare': 'Dune hare',
  'lantern-moth': 'Lantern moth', 'ridge-kite': 'Ridge kite',
};
const habitats: readonly Habitat[] = [
  { species: 'salt-skitter', x: -26, z: 13, radius: 4, count: 2, season: 'dawn' },
  { species: 'salt-skitter', x: 62, z: 123, radius: 7, count: 3, season: 'dawn' },
  { species: 'salt-skitter', x: -103, z: 102, radius: 4, count: 2, season: 'dawn' },
  { species: 'glass-lizard', x: -78, z: 30, radius: 8, count: 2, season: 'day' },
  { species: 'glass-lizard', x: 20, z: -34, radius: 5, count: 2, season: 'day' },
  { species: 'glass-lizard', x: 95, z: 37, radius: 7, count: 2, season: 'day' },
  { species: 'dune-hare', x: 26, z: 42, radius: 7, count: 2, season: 'dusk' },
  { species: 'dune-hare', x: -60, z: 137, radius: 10, count: 3, season: 'dusk' },
  { species: 'dune-hare', x: -41, z: -37, radius: 10, count: 2, season: 'dusk' },
  { species: 'lantern-moth', x: -22, z: 17, radius: 4, count: 3, season: 'night' },
  { species: 'lantern-moth', x: 34, z: -45, radius: 4, count: 3, season: 'night' },
  { species: 'lantern-moth', x: 66, z: 33, radius: 4, count: 3, season: 'night' },
  { species: 'ridge-kite', x: 98, z: -112, radius: 10, count: 2, season: 'day' },
  { species: 'ridge-kite', x: 131, z: 108, radius: 12, count: 2, season: 'day' },
  { species: 'ridge-kite', x: -104, z: -55, radius: 13, count: 2, season: 'day' },
];

export function createWildlife(): WildlifeState {
  return { actors: [], sightings: [], retreats: {} };
}

function habitatPose(world: RoamSnapshot, habitat: Habitat, index: number, id: string, retreat?: Retreat): WildlifeActor {
  const { species, radius } = habitat;
  const active = world.life.day.phase === habitat.season;
  const kite = species === 'ridge-kite';
  const moth = species === 'lantern-moth';
  const perched = kite && (!active || Math.floor(world.tick / 370 + index) % 5 === 0);
  const rate = (kite ? .46 : moth ? 1.37 : species === 'glass-lizard' ? .31 : .67) * (active ? 1 : .22);
  const angle = world.tick / 60 * rate + index * 2.399;
  const spread = radius * (active && !perched ? .7 : .23);
  const start = retreat ? Math.max(0, 1 - (world.tick - retreat.since) / 144) : 0;
  const scatter = Math.sin(start * Math.PI / 2) * Math.min(1, (1 - start) * 7);
  let x = habitat.x + Math.cos(angle) * spread + (retreat?.x ?? 0) * scatter;
  let z = habitat.z + Math.sin(angle) * spread + (retreat?.z ?? 0) * scatter;
  let y = groundHeight(x, z);
  if (!kite && !moth && blocked(world, { x, y, z }, .24, .42)) {
    x = habitat.x; z = habitat.z; y = groundHeight(x, z);
  }
  if (moth) y += 1.45 + Math.sin(angle * 1.8) * .65;
  if (kite) y += perched ? .38 : 9 + Math.sin(angle * .82) * 3 + scatter * 3;
  const activity = scatter > .04 ? 'scatter' : perched ? 'perch' : kite ? 'circle'
    : active ? (moth || species === 'salt-skitter' ? 'gather' : species === 'glass-lizard' ? 'bask' : 'forage') : 'roost';
  return { id, species, x, y, z, yaw: -angle, speed: rate * spread + scatter * 4, activity };
}

export function advanceWildlife(world: RoamSnapshot): RoamSnapshot {
  if (world.zone !== 'basin') {
    return world.wildlife.actors.length ? { ...world, wildlife: { ...world.wildlife, actors: [] } } : world;
  }
  if (world.tick % 8 !== 1) return world;
  const { player, tick } = world;
  const reach = player.ride === 'flight' ? 98 : 70;
  const actors: WildlifeActor[] = [];
  const previousPoses = new Map(world.wildlife.actors.map((actor) => [actor.id, actor]));
  const retreats: WildlifeState['retreats'] = {};
  let next = world;
  let sightings = world.wildlife.sightings;
  for (const [habitatIndex, habitat] of habitats.entries()) {
    if (distance(player, habitat) > reach || (habitat.species === 'lantern-moth' && world.life.day.phase !== 'night')) continue;
    for (let index = 0; index < habitat.count; index++) {
      const id = habitat.species + '-' + habitatIndex + '-' + index;
      const oldRetreat = world.wildlife.retreats[id];
      const past = oldRetreat && tick - oldRetreat.since < 144 ? oldRetreat : undefined;
      const actor = habitatPose(world, habitat, index, id, past);
      const nearby = distance(player, actor);
      if (nearby < 3.8 && Math.abs(player.y - actor.y) < 2.7 && !past) {
        const scale = 7 / Math.max(.5, nearby);
        retreats[id] = { x: (actor.x - player.x) * scale, z: (actor.z - player.z) * scale, since: tick };
      } else if (past) retreats[id] = past;
      if (nearby < 10 && Math.abs(player.y - actor.y) < 8 && !sightings.includes(habitat.species)) {
        sightings = [...sightings, habitat.species];
        next = emitSound(next, habitat.species, actor);
      }
      else if (nearby < 16 && Math.abs(player.y - actor.y) < 8 && (tick + habitatIndex * 56 + index * 88) % 480 === 1) {
        next = emitSound(next, habitat.species, actor);
      }
      const previous = previousPoses.get(id);
      if (previous) actor.previous = { x: previous.x, y: previous.y, z: previous.z };
      actors.push(actor);
    }
  }
  return { ...next, wildlife: { actors, sightings, retreats } };
}
