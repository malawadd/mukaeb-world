import type { Player, RoamInput } from '../../free-roam/sim/types';
import type { SpringScenery } from '../rendererTypes';
import { bossObjective, bossPrompt, createBoss, stepBoss, type BossState } from './boss';
import { vaultSpawn, walkVault } from './movement';
import { animalShelters, createRooms, roomsGuide, stepRooms, type RoomActor, type RoomGuide, type RoomsState } from './rooms';
import type { UndertowCheckpoint } from '../quest/undertowCheckpoint';

export type VaultRoom = 'water' | 'animal' | 'boss';
export type VaultState = {
  tick: number;
  room: VaultRoom;
  roomStarted: number;
  epoch: number;
  player: Player;
  rooms: RoomsState;
  boss: BossState;
  wardUntil: number;
  wardReady: number;
  dressingUsed: boolean;
  attempts: number;
  notice: string;
  cleared: boolean;
  dry: boolean;
};

export const vaultNames: Record<VaultRoom, string> = {
  water: 'The Twin Pumps', animal: 'Brineback Grotto', boss: 'Copperback Court',
};

export const courtDressing = { x: 0, z: 14.4 };
const canDress = (world: VaultState) => !world.dressingUsed && world.player.health < 6
  && Math.hypot(world.player.x - courtDressing.x, world.player.z - courtDressing.z) < 1.6;

export function createVault(dry = false, checkpoint?: UndertowCheckpoint): VaultState {
  dry = checkpoint?.dry ?? dry;
  const room = checkpoint?.room ?? 'water', rooms = createRooms(dry);
  const boss = createBoss({ x: 0, z: 0 }, Number(dry));
  let player = vaultSpawn(room === 'boss' ? 11.55 : 12);
  let notice = '';
  if (checkpoint) {
    if (checkpoint.latch) rooms.water = { ...rooms.water, round: room === 'water' ? 1 : 2, leftFill: 31, rightFill: 31,
      notice: 'The first latch held. Restore the bronze balance in the two drums.' };
    if (room !== 'water') rooms.room = room === 'boss' ? 'complete' : 'animal';
    rooms.animal.stage = checkpoint.cuts;
    if (room === 'boss') {
      rooms.animal.pup.behavior = 'rescued';
      boss.stage = checkpoint.coils;
      boss.conductor = checkpoint.conductor;
      if (checkpoint.coils === 3) boss.phase = 'defeated';
      notice = 'The grounded coils stayed broken. The crew is at the court entrance.';
    }
    if (room === 'animal' && checkpoint.bank) {
      const shelter = animalShelters[(checkpoint.cuts === 2 ? 2 : 0) + Number(checkpoint.bank === 'east')];
      rooms.animal = { ...rooms.animal, pup: { ...rooms.animal.pup, ...shelter, behavior: 'sheltered' }, shelter,
        notice: 'The brineback is resting at its last shelter. Call it there to continue.' };
      player = { ...player, x: shelter.x, z: shelter.z + 2.65 };
    }
  }
  return { room, roomStarted: 0, epoch: 0, tick: 0, player, rooms, boss, wardUntil: 0, wardReady: 0, dressingUsed: false,
    attempts: 0, notice, cleared: boss.phase === 'defeated', dry };
}

function localActor(player: Player, input?: RoamInput): RoomActor {
  return { ...player, id: 'guest', interact: input?.interact ?? false, run: input?.run ?? false, cast: input?.cast };
}

export function vaultGuide(world: VaultState): RoomGuide {
  if (world.cleared) return { objective: 'Take the intake key back to Hafsa.', detail: 'The pup and all three coils are safe.',
    prompt: 'Return to West Spring', notice: world.notice, warning: false };
  if (world.player.health <= 0) return { objective: 'The crew brought you to the room checkpoint.',
    detail: 'The earlier rooms stay clear. Each broken coil stays grounded.', prompt: 'Retry at the entrance', notice: world.notice, warning: true };
  if (world.room === 'boss') return { objective: bossObjective(world.boss),
    detail: 'Tovan primes a conductor. Mira helps break the coil. J strikes and K wards.',
    prompt: canDress(world) ? 'Use the saltleaf dressing' : bossPrompt(world.boss, world.player), notice: world.notice,
    warning: world.boss.phase === 'locked' || world.boss.phase === 'sweep' };
  return roomsGuide(world.rooms, localActor(world.player));
}

function newChamber(world: VaultState, room: VaultRoom): VaultState {
  return { ...world, room, roomStarted: world.tick, epoch: world.epoch + 1, player: vaultSpawn(room === 'boss' ? 11.55 : 12),
    wardUntil: 0, wardReady: 0, dressingUsed: false, notice: '' };
}

export function retryVault(world: VaultState): VaultState {
  const next = newChamber(world, world.room);
  const boss = { ...createBoss({ x: 0, z: 0 }, Number(world.dry)), stage: world.boss.stage, conductor: world.boss.conductor };
  return { ...next, attempts: world.attempts + 1, boss };
}

export function stepVault(previous: VaultState, input: RoamInput, scene: SpringScenery): VaultState {
  if (previous.cleared) return previous;
  if (previous.player.health <= 0) return input.interact ? retryVault(previous) : previous;
  const tick = previous.tick + 1;
  let player = walkVault(previous.player, input, scene);
  if (input.attack && (player.swingTick === null || tick - player.swingTick >= 34)) player = { ...player, swingTick: tick };
  let next = { ...previous, tick, player };
  if (previous.room !== 'boss') {
    const rooms = stepRooms(previous.rooms, [localActor(player, input)], tick);
    next = { ...next, rooms };
    if (rooms.room !== next.room) return newChamber(next, rooms.room === 'animal' ? 'animal' : 'boss');
    return next;
  }
  if (input.cast && tick >= previous.wardReady) next = { ...next, wardUntil: tick + 45, wardReady: tick + 210, notice: 'Ward raised.' };
  if (input.interact && canDress(next)) {
    player = { ...player, health: Math.min(6, player.health + 2) };
    next = { ...next, player, dressingUsed: true, notice: 'Saltleaf dressing restored two health.' };
  }
  const result = stepBoss(previous.boss, player, { attack: player.swingTick !== null && tick - player.swingTick === 10, interact: input.interact });
  const damaged = result.damage && tick >= next.wardUntil && (player.hitTick === null || tick - player.hitTick >= 39);
  if (damaged) player = { ...player, hitTick: tick, health: Math.max(0, player.health - result.damage) };
  return { ...next, player, boss: result.state, cleared: result.completed,
    notice: player.health <= 0 ? 'Mira dragged you clear. Retry from the court entrance.' : result.damage && tick < next.wardUntil
      ? 'The ward held.' : result.notice ?? next.notice };
}
