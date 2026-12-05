import { distance } from './collision';
import { KEEPER_JOBS, KEEPER_NIGHT, onGround, PORTER_PATH, RESIDENT_JOBS, STABLE_JOBS, STABLE_NIGHT, startingNpcs, SUPPLY_POINTS } from './lifeLayout';
import { anchored, angleTo, dayAt, moveNpc, near, workDriver, workRoute } from './npcWork';
import type { CargoOwner, LifeState, LiveNpc, SupplyDelivery } from './lifeTypes';
import type { Point, Position, RoamSnapshot } from './types';
import { saltFreightAt } from './saltFreight';
import { SPINE_WORK_SCHEDULES } from './spineWork';

const STAGING_TICK = 150;
const RESUPPLY_TICKS = 38 * 60;

export function createLife(): LifeState {
  return {
    day: dayAt(0), npcs: startingNpcs(), stopSince: 0, saltFreight: saltFreightAt(0),
    delivery: { owner: 'depot', ownerTick: 0, sequence: 0, helpOwner: 'depot', helpTick: 0, helpGround: onGround(SUPPLY_POINTS.spare), completed: 0, assisted: 0, lastArrival: 0 },
  };
}

function towardsRouteEnd(world: RoamSnapshot, npc: LiveNpc, route: readonly Point[], deliver: boolean): LiveNpc {
  const index = Math.min(route.length - 1, npc.waypoint);
  const desired = route[index];
  if (!near(npc, desired)) return moveNpc(world, npc, desired, deliver ? 'carry' : 'walk', deliver ? 2.4 : 3);
  const next = deliver ? Math.min(route.length - 1, index + 1) : Math.max(0, index - 1);
  return { ...npc, waypoint: next, activity: deliver ? 'carry' : 'rest', speed: 0 };
}

function moveWorker(world: RoamSnapshot, previous: LiveNpc, night: boolean, age: number): LiveNpc {
  const { delivery } = world.life;
  if (world.dialogue?.npcId === previous.id) {
    return { ...previous, activity: 'talk', speed: 0, yaw: angleTo(previous, world.player) };
  }
  switch (previous.role) {
    case 'stablehand':
      if (world.tick < STAGING_TICK) return { ...previous, activity: 'tend' };
      if (delivery.owner === 'depot') return moveNpc(world, previous, SUPPLY_POINTS.depot, 'walk');
      if (delivery.owner === 'nima') return moveNpc(world, previous, SUPPLY_POINTS.rack, 'carry');
      return workRoute(world, previous, night ? STABLE_NIGHT : STABLE_JOBS);
    case 'driver': return workDriver(world, previous, age);
    case 'keeper': return workRoute(world, previous, night ? KEEPER_NIGHT : KEEPER_JOBS);
    case 'porter': return towardsRouteEnd(world, previous, PORTER_PATH, delivery.owner === 'porter' || delivery.helpOwner === 'porter');
    case 'resident':
    case 'district-worker': {
      const schedule = (previous.role === 'resident' ? RESIDENT_JOBS : SPINE_WORK_SCHEDULES).get(previous.id)!;
      return night ? moveNpc(world, previous, schedule.rest, schedule.rest.work) : workRoute(world, previous, schedule.jobs);
    }
  }
}

function transfer(world: RoamSnapshot, npcs: readonly LiveNpc[], age: number): SupplyDelivery {
  const { tick, vehicles } = world;
  const previous = world.life.delivery;
  let { owner, helpOwner, sequence, completed, assisted, lastArrival } = previous;
  const nima = npcs[0], porter = npcs[3];
  if (owner === 'stockpile' && tick - lastArrival >= RESUPPLY_TICKS) { owner = 'depot'; sequence++; }
  if (nima.activity !== 'talk') {
    if (owner === 'depot' && tick >= STAGING_TICK && near(nima, SUPPLY_POINTS.depot)) owner = 'nima';
    else if (owner === 'nima' && near(nima, SUPPLY_POINTS.rack)) owner = 'rack';
  }

  if (vehicles.shuttle.stop === 0 && age >= 65) {
    if (previous.owner === 'rack' && tick - previous.ownerTick >= 30) owner = 'shuttle';
    if (previous.helpOwner === 'rack' && tick - previous.helpTick >= 30) helpOwner = 'shuttle';
  }
  if (vehicles.shuttle.stop === 1 && age >= 38) {
    if (owner === 'shuttle') owner = 'crossing';
    if (helpOwner === 'shuttle') helpOwner = 'crossing';
  }

  if (porter.activity !== 'talk') {
    if (owner === 'porter' && near(porter, SUPPLY_POINTS.stockpile)) { owner = 'stockpile'; completed++; lastArrival = tick; }
    if (helpOwner === 'porter' && near(porter, SUPPLY_POINTS.stockpile)) { helpOwner = 'stockpile'; completed++; assisted++; lastArrival = tick; }
    if (owner !== 'porter' && helpOwner !== 'porter' && near(porter, SUPPLY_POINTS.crossing)) {
      if (previous.owner === 'crossing' && tick - previous.ownerTick >= 34) owner = 'porter';
      else if (previous.helpOwner === 'crossing' && tick - previous.helpTick >= 34) helpOwner = 'porter';
    }
  }
  return {
    ...previous, owner, helpOwner, sequence, completed, assisted, lastArrival,
    ownerTick: owner === previous.owner ? previous.ownerTick : tick,
    helpTick: helpOwner === previous.helpOwner ? previous.helpTick : tick,
  };
}

export function advanceLife(world: RoamSnapshot, previousStop: number | null) {
  const day = dayAt(world.tick);
  const stopSince = previousStop === world.vehicles.shuttle.stop ? world.life.stopSince : world.tick;
  const age = world.tick - stopSince;
  const outdoor = world.zone === 'basin' ? world : { ...world, zone: 'basin' as const };
  const restTime = day.phase === 'dusk' || day.phase === 'night';
  const npcs = world.life.npcs.map((npc) => moveWorker(outdoor, npc, restTime, age));
  return { ...world, life: { day, stopSince, npcs, delivery: transfer(outdoor, npcs, age), saltFreight: saltFreightAt(world.tick) } };
}

export function allowDialogue(world: RoamSnapshot) {
  if (world.dialogue?.npcId !== 'driver' || world.vehicles.shuttle.stop !== null) return world;
  return { ...world, dialogue: null, notice: 'Bram calls out that the shuttle is leaving.' };
}

export function rackWithinReach(point: Position) {
  const rack = onGround(SUPPLY_POINTS.rack);
  return distance(point, rack) <= 1.85 && Math.abs(point.y - rack.y) < .9;
}

export function cargoPosition(world: RoamSnapshot, owner: CargoOwner, help: boolean): Position {
  switch (owner) {
    case 'depot': return help ? world.life.delivery.helpGround : onGround(SUPPLY_POINTS.depot);
    case 'nima': return anchored(world.life.npcs[0], .02, .81, .69);
    case 'player': return anchored(world.player, 0, 1.19, .77);
    case 'rack': return onGround({ ...SUPPLY_POINTS.rack, x: SUPPLY_POINTS.rack.x + (help ? .62 : -.38) });
    case 'shuttle': return anchored(world.vehicles.shuttle, help ? .37 : -.36, -1.46, 1.04);
    case 'crossing': return onGround({ ...SUPPLY_POINTS.crossing, z: SUPPLY_POINTS.crossing.z + (help ? .60 : -.42) });
    case 'porter': return anchored(world.life.npcs[3], .02, .85, .71);
    case 'stockpile': return onGround(SUPPLY_POINTS.stockpile);
  }
}

const serviceWinch = { x: 37.9, z: -40.15 };
const serviceRack = { x: 36.85, y: 10.8, z: -38 };

export function cisternServiceSupply(world: Pick<RoamSnapshot, 'tick' | 'life'>, stationary = false): Position | null {
  const { completed, lastArrival } = world.life.delivery;
  if (!completed) return null;
  const age = world.tick - lastArrival;
  if (stationary || age >= 270) return serviceRack;
  const stockpile = onGround(SUPPLY_POINTS.stockpile);
  const bottom = onGround(serviceWinch);
  const top = { ...serviceWinch, y: serviceRack.y };
  const [from, to, amount]: [Position, Position, number] = age < 86 ? [stockpile, bottom, age / 86] : age < 216
    ? [bottom, top, (age - 86) / 130] : [top, serviceRack, (age - 216) / 54];
  return { x: from.x + (to.x - from.x) * amount, y: from.y + (to.y - from.y) * amount, z: from.z + (to.z - from.z) * amount };
}
