import { SPINE_ACTIVITIES, SPINE_SITES } from '../sim/field/spineActivities';
import type { FieldPlace } from '../sim/field/types';
import { SPINE_SURFACES } from '../sim/spineSurfaces';
import { FLIGHT_CEILING } from '../sim/terrain';
import type { Position, RoamInput, RoamSnapshot } from '../sim/types';
import { EMPTY_INPUT } from '../sim/world';

export const verticalActivityIds = ['court-roof-dispatch', 'canyon-spillway-check', 'ridge-sky-beacon'] as const;
const bridge = SPINE_SURFACES.find(({ id }) => id === 'canyon-skybridge')!;
const bridgeDeparture = bridge.z + bridge.d / 2 + 2.2;

function approach(world: RoamSnapshot, target: Position, radius = .28) {
  const x = target.x - world.player.x, z = target.z - world.player.z;
  const distance = Math.hypot(x, z);
  return { distance, move: distance > radius ? { x, z } : { x: 0, z: 0 } };
}

function flyToLanding(world: RoamSnapshot, target: Position, clearance: number): RoamInput {
  if (world.player.ride === 'foot') return { ...EMPTY_INPUT, launch: true };
  const { y } = world.player;
  const { distance, move } = approach(world, target);
  if (distance <= .28) return { ...EMPTY_INPUT, descend: true };
  if (y < clearance - .13) return { ...EMPTY_INPUT, ascend: true };
  return { ...EMPTY_INPUT, ...move };
}

function visit(world: RoamSnapshot, target: FieldPlace, id: string, clearance: number, walk = true): RoamInput {
  if (world.prompt?.id === id) return { ...EMPTY_INPUT, interact: true };
  if (world.player.ride === 'foot' && walk && Math.abs(world.player.y - target.y) <= .85) {
    return { ...EMPTY_INPUT, ...approach(world, target).move, run: true };
  }
  return flyToLanding(world, target, clearance);
}

export function verticalTimes(world: RoamSnapshot) {
  return verticalActivityIds.map((id) => world.field.bestTimes[id] ?? null);
}

export function verticalComplete(world: RoamSnapshot) {
  return verticalActivityIds.every((id) => world.field.bestTimes[id] !== undefined);
}

export function verticalTraceInput(world: RoamSnapshot): RoamInput {
  if (world.dialogue) return { ...EMPTY_INPUT, interact: true };
  const id = verticalActivityIds.find((candidate) => world.field.bestTimes[candidate] === undefined);
  if (!id) return EMPTY_INPUT;
  const activity = SPINE_ACTIVITIES.find((item) => item.id === id);
  const board = SPINE_SITES.find((site) => site.id === activity?.siteId);
  if (!activity || !board) return EMPTY_INPUT;
  const active = world.field.activeTrial;
  if (active?.id !== id) {
    const walk = id === 'court-roof-dispatch';
    return visit(world, board, `start-${id}`, FLIGHT_CEILING - 8, walk);
  }
  if (activity.mode === 'route') {
    const station = activity.stations[active.nextGate];
    if (!station) return EMPTY_INPUT;
    if (id === 'canyon-spillway-check' && active.nextGate === 1
      && world.player.y < station.y - .5 && world.player.z < bridgeDeparture) {
      const target = { ...world.player, z: bridgeDeparture + .15 };
      return { ...EMPTY_INPUT, ...approach(world, target, .10).move, run: true };
    }
    return visit(world, station, `${id}:${active.nextGate + 1}`, station.y + 4);
  }
  if (activity.mode !== 'flight') return EMPTY_INPUT;
  const gate = activity.gates[active.nextGate];
  if (!gate) return EMPTY_INPUT;
  if (gate.landing) return flyToLanding(world, gate, gate.y + 4);
  if (world.player.ride === 'foot') return { ...EMPTY_INPUT, launch: true };
  const { move } = approach(world, gate);
  return { ...EMPTY_INPUT, ...move, ascend: world.player.y < gate.y - .2, descend: world.player.y > gate.y + .2 };
}
