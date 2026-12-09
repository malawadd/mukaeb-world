import type { PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Position } from '../../free-roam/sim/types';
import type { SpringScenery } from '../rendererTypes';
import { bossCompanions, createBoss, type BossState } from './boss';
import { createRooms, type RoomsState } from './rooms';
import { vaultSet } from './vaultDevices';
import { vaultDressing } from './vaultDressing';
import { guardianArt } from './vaultGuardian';
import { allyPoses, brineback, vaultCompanion, type VaultCompanionArt } from './vaultPeople';
import { vaultFloor, vaultWalls, type VaultRoom } from './vaultStone';
import { animalRoomArt, waterworksArt } from './vaultWaterArt';

export type VaultArtFrame = {
  room: VaultRoom;
  tick: number;
  player: Position;
  rooms?: RoomsState;
  boss?: BossState;
  allies?: readonly VaultCompanionArt[];
  reducedMotion?: boolean;
};

const lighting = {
  water: { background: 0x132c37, fill: 0xb3d8de, sun: 0xffcd94, tint: 0xe0caaf },
  animal: { background: 0x24223f, fill: 0xc9b3ec, sun: 0xffd5a9, tint: 0xc7bfdc },
  boss: { background: 0x172936, fill: 0x9bc6cc, sun: 0xffbf83, tint: 0xd0bdac },
} as const;

function makeChamber(room: VaultRoom): SpringScenery {
  const walls = vaultWalls(room);
  const fixtures = vaultSet(room);
  const detail = vaultDressing(room);
  return {
    tiles: vaultFloor(room), art: [...walls.art, ...fixtures.art, ...detail.art], surfaces: fixtures.surfaces, shades: detail.shades,
    heightAt: () => 0, blocked: walls.blocked, interior: lighting[room],
  };
}

const chambers = { water: makeChamber('water'), animal: makeChamber('animal'), boss: makeChamber('boss') };
const initialRooms = createRooms();
const dormant = createBoss();

export function vaultScenery(room: VaultRoom) {
  return chambers[room];
}

export function vaultEffects(frame: VaultArtFrame): PropGroup[] {
  const { tick, room, player, rooms = initialRooms, boss = dormant, reducedMotion = false } = frame;
  const allies = frame.allies ?? (room === 'boss' ? bossCompanions(boss) : allyPoses(room, player));
  const effects = allies.map((ally, index) => vaultCompanion(ally, index, tick, reducedMotion));
  if (room === 'water') effects.push(...waterworksArt(rooms, tick, reducedMotion));
  if (room === 'animal') effects.push(...animalRoomArt(rooms, tick, reducedMotion), brineback(rooms.animal.pup, tick, reducedMotion));
  if (room === 'boss') effects.push(...guardianArt(boss, reducedMotion));
  return effects;
}
