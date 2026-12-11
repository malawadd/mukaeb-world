import { districtDesign, districtStart } from '../districts/designs';
import type { DistrictPreview } from '../districts/model';
import { chooseDistrict, newDistrictVisit } from '../districts/simulation';
import { districtClothWeight } from '../districts/travel';
import { advanceCombat, ATTACK_TICKS, createBreakables, createMonsters, MAX_HEALTH } from './combat';
import { advanceField, createField } from './field/field';
import { advanceFrontier, createFrontier, frontierCombat } from './field/frontier';
import { advanceWildlife, createWildlife } from './field/wildlife';
import { dismount, handleInteract, withPrompt } from './interact';
import { POINTS } from './layout';
import { advanceLife, allowDialogue, createLife } from './life';
import { playLink } from './links';
import { attachRider, beginFlight, fly, moveFoot, moveVehicle, ROAM_STEP } from './movement';
import { createSound } from './sound';
import { advanceMagic, expireCast } from './spells/magic';
import { beginCast, clearSpellMotion, createMagic, selectSpell } from './spells/state';
import { heightAt } from './terrain';
import { shuttleAt } from './traffic';
import type { Checkpoint, Player, Point, RoamInput, RoamSnapshot, VehicleState, Zone } from './types';

export { ROAM_STEP };
export const EMPTY_INPUT: RoamInput = {
  x: 0, z: 0, run: false, interact: false, launch: false, ascend: false, descend: false, attack: false,
};

function at(point: Point, yaw: number, zone: Zone): VehicleState {
  return { ...point, y: heightAt(zone, point.x, point.z), yaw, speed: 0 };
}

export function createRoam(checkpoint: Checkpoint = 'settlement',
  { marketGate = false, preview }: { marketGate?: boolean; preview?: DistrictPreview } = {}): RoamSnapshot {
  const zone = checkpoint === 'dungeon' ? 'cistern' : 'basin';
  const starts = {
    dungeon: POINTS.dungeonSpawn,
    settlement: POINTS.spawn,
    ridge: POINTS.ridgeCheckpoint,
    road: POINTS.roadCheckpoint,
  };
  const design = preview ? districtDesign(preview.id === 'joined' ? 'court' : preview.id) : undefined;
  const arrival = preview ? districtStart(preview) : undefined;
  const start = arrival ?? starts[checkpoint];
  const player: Player = {
    ...at(start, arrival?.yaw ?? (checkpoint === 'ridge' ? 0 : Math.PI), zone),
    ...(arrival?.y !== undefined && { y: arrival.y }),
    gait: 'idle', ride: 'foot', health: MAX_HEALTH, swingTick: null, hitTick: null, dismountQueued: false,
  };
  const cart = at(design?.cart ?? (checkpoint === 'road' ? POINTS.roadCheckpoint : POINTS.cart), design?.cart?.yaw ?? Math.PI / 2, 'basin');
  return withPrompt({
    tick: 0,
    zone,
    player: checkpoint === 'road' ? attachRider(player, cart, 'driver') : player,
    vehicles: { horse: at(POINTS.horse, Math.PI / 2, 'basin'), cart, shuttle: shuttleAt(0) },
    dialogue: null,
    prompt: null,
    ...(marketGate && { marketGate: 'open' }),
    ...(preview && { district: newDistrictVisit(preview) }),
    notice: null,
    life: createLife(),
    field: createField(),
    frontier: createFrontier(),
    wildlife: createWildlife(),
    magic: createMagic(),
    sound: createSound(),
    monsters: createMonsters(),
    breakables: createBreakables(),
  });
}

function withMotion(world: RoamSnapshot, input: RoamInput): RoamSnapshot {
  const { ride } = world.player;
  if (world.dialogue || world.magic.cast || world.district?.opened || world.district?.discovery) return world;
  if (ride === 'horse' || ride === 'driver') {
    const key = ride === 'horse' ? 'horse' : 'cart';
    const queued = world.player.dismountQueued;
    const vehicle = moveVehicle(world, queued ? EMPTY_INPUT : input, key);
    const moving = { ...world, player: attachRider(world.player, vehicle, ride), vehicles: { ...world.vehicles, [key]: vehicle } };
    return queued && vehicle.speed <= .42 ? dismount(moving) : moving;
  }
  if (ride === 'passenger') return { ...world, player: attachRider(world.player, world.vehicles.shuttle, 'passenger') };
  if (ride === 'flight') return { ...world, player: fly(world, input) };
  if (input.launch && world.player.swingTick === null) {
    if (world.life.delivery.helpOwner === 'player') return { ...world, notice: 'Set the supply crate down before unfolding the windframe.' };
    if (districtClothWeight(world) === 2) return { ...world, notice: 'The reinforced cloth is too heavy for the windframe. Use the west ramp.' };
    const player = beginFlight(world);
    return player ? { ...world, player, notice: null } : { ...world, notice: 'Deploy the windframe on clear ground outdoors.' };
  }
  const player = moveFoot(world, input);
  const moved = { ...world, player };
  if ((input.attack || input.hand || player.queued) && world.life.delivery.helpOwner !== 'player'
    && (world.zone === 'cistern' || frontierCombat(moved))) {
    return { ...world, player: playLink(player, input, world.tick), notice: null };
  }
  return input.cast ? beginCast(moved) : moved;
}

export function stepRoam(previous: RoamSnapshot, input: RoamInput = EMPTY_INPUT): RoamSnapshot {
  const tick = previous.tick + 1;
  const swingExpired = previous.player.swingTick !== null && tick - previous.player.swingTick >= ATTACK_TICKS;
  const player = swingExpired ? { ...previous.player, swingTick: null }
    : previous.player.swingTick === null && previous.player.queued ? { ...previous.player, queued: undefined } : previous.player;
  const updated = allowDialogue({ ...previous, tick, player, vehicles: { ...previous.vehicles, shuttle: shuttleAt(tick) } });
  const next = selectSpell(expireCast(updated), input.selectSpell);
  const acted = input.districtChoice ? chooseDistrict(next, input.districtChoice)
    : input.interact && !next.magic.cast ? handleInteract(next) : next;
  const moved = acted === next ? withMotion(acted, input) : acted;
  const local = moved.zone === previous.zone ? moved : clearSpellMotion(moved);
  const life = advanceLife(local, previous.vehicles.shuttle.stop);
  const action = advanceFrontier(advanceCombat(life));
  const explored = advanceField(advanceWildlife(action), previous);
  return withPrompt(advanceMagic(explored));
}
