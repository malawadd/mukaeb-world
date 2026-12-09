import { districtPrompt, openDistrict, replacesDistrictResident } from '../districts/simulation';
import { blocked, dismountPoint, distance } from './collision';
import { activeRouteInteraction, fieldInteraction, handleFieldAction } from './field/field';
import { POINTS } from './layout';
import { rackWithinReach } from './life';
import { onGround } from './lifeLayout';
import { marketGate } from './marketGate';
import { attachRider } from './movement';
import { heightAt } from './terrain';
import type { Player, Point, Prompt, RoamSnapshot, Zone } from './types';

function candidateAction(world: RoamSnapshot): Prompt | null {
  const { player, zone, vehicles } = world;
  if (player.swingTick !== null || world.magic.cast || player.ride === 'flight') return null;
  if (world.dialogue) return { kind: 'close', label: 'Close conversation' };
  if (player.dismountQueued) return null;
  const district = districtPrompt(world);

  if (player.ride === 'horse') return { kind: 'dismount', label: 'Dismount horse' };
  if (player.ride === 'driver') return district ?? { kind: 'dismount', label: 'Leave the reins' };
  if (player.ride === 'passenger') {
    return vehicles.shuttle.stop === null ? null : { kind: 'dismount', label: 'Get off the cart' };
  }

  const cargo = world.life.delivery;
  if (zone === 'basin' && cargo.helpOwner === 'player') {
    return { kind: 'cargo-drop', label: rackWithinReach(player) ? 'Load the supply rack' : 'Set down supply crate' };
  }
  if (district) return district;
  const route = activeRouteInteraction(world);
  if (route) return route;

  const options: Array<{ point: Point & { y?: number }; range: number; prompt: Prompt }> = [];
  for (const npc of world.life.npcs) {
    if (replacesDistrictResident(world, npc.name)) continue;
    if (npc.zone !== zone || npc.activity === 'drive' || npc.role === 'driver' && vehicles.shuttle.stop === null) continue;
    options.push({ point: npc, range: 2.25, prompt: { kind: 'talk', label: `Talk to ${npc.name.split(' · ')[0]}`, id: npc.id } });
  }

  if (zone === 'basin') {
    if (world.marketGate === 'open') options.push({
      point: marketGate, range: marketGate.range, prompt: { kind: 'market', label: 'Enter Caravan Exchange' },
    });
    options.push(
      { point: vehicles.horse, range: 2.35, prompt: { kind: 'horse', label: 'Mount horse' } },
      { point: vehicles.cart, range: 2.75, prompt: { kind: 'drive', label: 'Drive cart' } },
      { point: POINTS.portal, range: 2.15, prompt: { kind: 'enter', label: 'Enter Amber Cistern' } },
    );
    if (vehicles.shuttle.stop !== null) options.push({ point: vehicles.shuttle, range: 2.75, prompt: { kind: 'board', label: 'Board shuttle cart' } });
    if (cargo.helpOwner === 'depot') options.push({ point: cargo.helpGround, range: 1.8, prompt: { kind: 'cargo-pickup', label: 'Pick up supply crate' } });
  } else {
    options.push({ point: POINTS.dungeonExit, range: 2.4, prompt: { kind: 'exit', label: 'Return to Windscar Basin' } });
  }

  let closest = Infinity;
  let action: Prompt | null = null;
  for (const { point, range, prompt } of options) {
    const near = distance(player, point);
    if (near > range || near >= closest) continue;
    const floor = point.y ?? heightAt(zone, point.x, point.z);
    if (Math.abs(player.y - floor) > .85) continue;
    if (prompt.kind === 'talk' && blocked(world, { x: (player.x + point.x) / 2, y: (player.y + floor) / 2 + .75, z: (player.z + point.z) / 2 }, .08, .15)) continue;
    action = prompt;
    closest = near;
  }
  return action ?? districtPrompt(world, true) ?? fieldInteraction(world);
}

function changeZone(world: RoamSnapshot, zone: Zone, spawn: Point, yaw: number): RoamSnapshot {
  return {
    ...world,
    zone,
    player: { ...world.player, ...spawn, y: heightAt(zone, spawn.x, spawn.z), yaw, speed: 0, gait: 'idle' },
    dialogue: null,
    notice: null,
  };
}

export function dismount(world: RoamSnapshot): RoamSnapshot {
  const { player, vehicles } = world;
  const vehicle = player.ride === 'horse' ? vehicles.horse : player.ride === 'driver' ? vehicles.cart : vehicles.shuttle;
  if (vehicle.speed > .42) return { ...world, player: { ...player, dismountQueued: true }, notice: 'Braking to dismount.' };
  const spot = dismountPoint(world, vehicle);
  if (!spot) return { ...world, player: { ...player, dismountQueued: false }, notice: 'There is no clear space to dismount here.' };
  return {
    ...world,
    player: { ...player, ...spot, ride: 'foot', speed: 0, gait: 'idle', dismountQueued: false },
    vehicles: {
      ...vehicles,
      horse: player.ride === 'horse' ? { ...vehicles.horse, speed: 0 } : vehicles.horse,
      cart: player.ride === 'driver' ? { ...vehicles.cart, speed: 0 } : vehicles.cart,
    },
    notice: null,
  };
}

export function handleInteract(world: RoamSnapshot): RoamSnapshot {
  const action = candidateAction(world);
  const { player, vehicles } = world;
  if (!action) {
    const notice = player.ride === 'passenger' ? 'You can get off at the next stop.' : world.notice;
    return notice === world.notice ? world : { ...world, notice };
  }
  switch (action.kind) {
    case 'district': return openDistrict(world, action.id);
    case 'field': return handleFieldAction(world, action.id);
    case 'close': return { ...world, dialogue: null };
    case 'talk': {
      const npc = world.life.npcs.find(({ id }) => id === action.id)!;
      const stationary: Player = { ...player, yaw: Math.atan2(npc.x - player.x, npc.z - player.z), speed: 0, gait: 'idle' };
      const dialogue = { speaker: npc.name, text: npc.lines, npcId: npc.id, startedTick: world.tick };
      return { ...world, player: stationary, dialogue, notice: null };
    }
    case 'horse': return { ...world, player: attachRider(player, vehicles.horse, 'horse'), notice: null };
    case 'drive': return { ...world, player: attachRider(player, vehicles.cart, 'driver'), notice: null };
    case 'board': return { ...world, player: attachRider(player, vehicles.shuttle, 'passenger'), notice: null };
    case 'dismount': return dismount(world);
    case 'enter': return changeZone(world, 'cistern', POINTS.dungeonSpawn, Math.PI);
    case 'exit': return changeZone(world, 'basin', POINTS.portalReturn, 0);
    case 'market': return { ...world, marketGate: 'requested', notice: null };
    case 'cargo-pickup': return {
      ...world, life: { ...world.life, delivery: { ...world.life.delivery, helpOwner: 'player', helpTick: world.tick } },
      notice: 'Carry the crate to the loading rack beside the shuttle.',
    };
    case 'cargo-drop': {
      const staged = rackWithinReach(player);
      const helpGround = onGround({ x: player.x + Math.sin(player.yaw) * .78, z: player.z + Math.cos(player.yaw) * .78 });
      if (!staged && blocked(world, helpGround, .35, .6)) return { ...world, notice: 'Move to clear ground before setting down the crate.' };
      const delivery = { ...world.life.delivery, helpOwner: staged ? 'rack' as const : 'depot' as const, helpGround, helpTick: world.tick };
      return { ...world, life: { ...world.life, delivery }, notice: staged ? 'Bram will take the crate on the next shuttle.' : null };
    }
  }
}

export function withPrompt(world: RoamSnapshot): RoamSnapshot {
  return { ...world, prompt: candidateAction(world) };
}
