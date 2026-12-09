import type { Point, Position } from '../../free-roam/sim/types';
import type { KilnHeat } from './kilnHeat';
import { bounded, kilnDistance, kilnSectors, kilnStations, underKilnEntranceCover, type KilnActor } from './kilnLayout';

export type Cinderwing = Position & {
  yaw: number;
  behavior: 'gliding' | 'warning' | 'sweeping' | 'recovering' | 'riding' | 'gone';
  since: number;
  origin: Point;
  target: Point;
  cycle: number;
  struck: readonly string[];
};
export type KilnWard = Position & { until: number; ready: number; radius: number };
export const sweepRadius = 1.9;
const lookout = { x: 0, y: 5.5, z: -6 };

export function newCinderwing(): Cinderwing {
  return { ...lookout, yaw: 0, behavior: 'gliding', since: 0, origin: lookout, target: lookout, cycle: 0, struck: [] };
}

function hottestTrace(heat: KilnHeat, party: readonly KilnActor[]) {
  let target: Point = kilnStations.prep, score = -Infinity;
  for (const actor of party) {
    const seams = kilnSectors.map(sector => heat.fractures[sector].phase === 'sealed' ? 8 :
      heat.fractures[sector].temperature - kilnDistance(actor, kilnStations.seams[sector]) * 4.6);
    const trace = Math.max(...seams, 10) + (actor.run ? 35 : 0) + (heat.carriers[actor.id] ?? 0) * 4;
    if (trace <= score) continue;
    score = trace;
    target = actor;
  }
  return target;
}

function sweepPerch(cycle: number): Position {
  return { x: cycle % 2 === 0 ? -12 : 12, z: cycle % 4 < 2 ? -8 : 7, y: 3.8 };
}

function swoop(threat: Cinderwing, heat: KilnHeat, party: readonly KilnActor[], tick: number): Cinderwing {
  const { x, z } = threat, origin = { x, z };
  const trace = hottestTrace(heat, party), dx = trace.x - origin.x, dz = trace.z - origin.z;
  const length = Math.hypot(dx, dz) || 1;
  const target = { x: bounded(trace.x + dx / length * 5, -13.5, 13.5), z: bounded(trace.z + dz / length * 5, -12.5, 12.5) };
  return { ...threat, origin, target, yaw: Math.atan2(target.x - origin.x, target.z - origin.z),
    since: tick, behavior: 'warning', struck: [] };
}

export function flyTo(wing: Cinderwing, target: Position, speed: number) {
  const dx = target.x - wing.x, dz = target.z - wing.z, dy = target.y - wing.y;
  const distance = Math.hypot(dx, dy, dz), fraction = Math.min(1, speed / Math.max(distance, .001));
  return { ...wing, x: wing.x + dx * fraction, y: wing.y + dy * fraction, z: wing.z + dz * fraction,
    yaw: Math.hypot(dx, dz) > .001 ? Math.atan2(dx, dz) : wing.yaw };
}

function advanceWing(wing: Cinderwing, heat: KilnHeat, party: readonly KilnActor[], tick: number): Cinderwing {
  const age = tick - wing.since;
  if (party.length && (wing.behavior === 'gliding' || wing.behavior === 'recovering') && age >= (wing.cycle ? 185 : 120)) {
    return swoop(wing, heat, party, tick);
  }
  if (wing.behavior === 'gliding' || wing.behavior === 'recovering') return flyTo(wing, sweepPerch(wing.cycle), .15);
  if (wing.behavior === 'warning') return age >= 92 ? { ...wing, behavior: 'sweeping', since: tick } : wing;
  if (wing.behavior !== 'sweeping') return wing;
  if (Math.hypot(kilnDistance(wing, wing.target), wing.y - 1.27) < .18) {
    return { ...wing, behavior: 'recovering', since: tick, cycle: wing.cycle + 1 };
  }
  const y = Math.max(1.27, wing.y - .19);
  return flyTo({ ...wing, y }, { ...wing.target, y }, .285);
}

export function stepCinderwing(wing: Cinderwing, heat: KilnHeat, party: readonly KilnActor[],
  wards: Readonly<Record<string, KilnWard>>, tick: number) {
  const exposed = party.filter(actor => !underKilnEntranceCover(actor));
  wing = advanceWing(wing, heat, exposed, tick);
  const hits: string[] = [], struck: string[] = [];
  if (wing.behavior === 'sweeping' && wing.y <= 2.7) {
    for (const actor of exposed) {
      if (wing.struck.includes(actor.id) || struck.includes(actor.id) || Math.abs(actor.y) > 1.8 || kilnDistance(wing, actor) > sweepRadius) continue;
      struck.push(actor.id);
      const protectedByShield = kilnStations.shields.some(shield => kilnDistance(actor, shield) < 1.2);
      const warded = Object.entries(wards).some(([owner, ward]) => tick < ward.until &&
        (actor.id === owner || (ward.radius > 0 && kilnDistance(actor, ward) <= ward.radius)));
      if (!protectedByShield && !warded) hits.push(actor.id);
    }
  }
  return { cinderwing: struck.length ? { ...wing, struck: [...wing.struck, ...struck] } : wing, hits };
}

export function stepKilnWards(previous: Readonly<Record<string, KilnWard>>, party: readonly KilnActor[], tick: number) {
  const wards = { ...previous };
  for (const actor of party) {
    if (!(actor.cast || actor.ward) || tick < (wards[actor.id]?.ready ?? 0)) continue;
    const shield = kilnStations.shields.find(shield => kilnDistance(actor, shield) <= 2.2 && Math.abs(actor.y) < 1);
    wards[actor.id] = { x: shield?.x ?? actor.x, z: shield?.z ?? actor.z, y: actor.y,
      until: tick + (shield ? 78 : 45), ready: tick + 190, radius: shield ? 4.1 : 0 };
  }
  return wards;
}
