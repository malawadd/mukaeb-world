import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Player, Point, RoamInput } from '../../free-roam/sim/types';
import type { SpringAvatar, SpringScenery } from '../rendererTypes';
import { createMarsh, marshDismount, marshGuide, marshLayout, marshSeat, retryMarsh, stepMarsh,
  type MarshOptions, type MarshProgress, type MarshState } from './marsh';
import { marshTiedAtSlip } from './marshRaft';
import type { ExpeditionSoundEvent } from './expeditionSound';
import { vaultSpawn, walkVault } from './movement';

export type MarshExpedition = {
  player: SpringAvatar; room: 'reserve'; epoch: number; tick: number; marsh: MarshState;
  cleared: boolean; sound: ExpeditionSoundEvent | null;
};

const id = 'guest';
const spawn = (solved: number) => ({ ...vaultSpawn(16), ...(solved >= 2 ? marshLayout.northSpawn : marshLayout.spawn) });

function participant(player: Player, input?: RoamInput) {
  return { ...player, id, interact: !!input?.interact, attack: !!input?.attack, cast: !!input?.cast, run: !!input?.run,
    steer: input?.x ?? 0, paddle: -(input?.z ?? 0) };
}

export function createMarshScene(crown: MarshOptions['crown'], resume?: MarshProgress): MarshExpedition {
  const marsh = createMarsh({ crown }, resume);
  return { room: 'reserve', player: spawn(marsh.solved), tick: 0, epoch: 0, marsh, cleared: marsh.phase === 'clear', sound: null };
}

function shift(player: SpringAvatar, impulse: Point, scene: SpringScenery) {
  const next = { x: player.x + impulse.x, z: player.z + impulse.z, y: player.y };
  return scene.blocked(next, .39, 2.66) ? player : { ...player, ...next, y: scene.heightAt(next.x, next.z) };
}

export function stepMarshScene(world: MarshExpedition, input: RoamInput, scene: SpringScenery): MarshExpedition {
  const tick = world.tick + 1;
  const wasAboard = world.marsh.raft.rider === id;
  const walking = wasAboard ? world.player : walkVault(world.player,
    world.player.carryingLoad ? { ...input, run: false } : input, scene);
  const actor = participant(walking, input);
  const marsh = stepMarsh(world.marsh, [actor], tick);
  const aboard = marsh.raft.rider === id, carryingLoad = !!marsh.held[id];
  const guide = input.interact || input.attack ? marshGuide(world.marsh, actor) : null;
  const used = input.interact && !!guide?.prompt || input.attack && !!guide?.attack;
  const change = carryingLoad !== !!world.player.carryingLoad;
  const player: SpringAvatar = { ...walking, carryingLoad, raftStroke: undefined,
    workshopAction: !aboard && used ? { clip: change ? carryingLoad ? 'pickup' : 'place' : 'use', tick } : world.player.workshopAction };
  if (aboard) {
    const paddling = marsh.raft.status === 'afloat' && !marshTiedAtSlip(marsh.raft) && (input.x || input.z);
    Object.assign(player, marshSeat(marsh), { ride: 'driver', gait: 'idle', speed: Math.hypot(marsh.raft.vx, marsh.raft.vz), workshopAction: undefined,
      raftStroke: paddling ? ((world.player.raftStroke ?? 0) + .68) % 24 : 0 });
  } else if (wasAboard) Object.assign(player, marshDismount(marsh), { ride: 'foot', speed: 0, yaw: marsh.raft.yaw });
  const impact = marsh.impulses[id];
  let posed = impact && !aboard ? shift(player, impact, scene) : player;
  if (impact) {
    posed = { ...posed, hitTick: tick, health: Math.max(0, posed.health - 2) };
    if (!posed.health) {
      const reset = retryMarsh(marsh);
      return { ...world, tick, marsh: reset, player: { ...spawn(reset.solved), hitTick: tick }, sound: { id: `marsh-${tick}`, cue: 'recall' } };
    }
  }
  const cleared = marsh.phase === 'clear';
  const cue = cleared ? 'clear' : marsh.heron.mode === 'striking' && world.marsh.heron.mode !== 'striking' ? 'marshStrike'
    : marsh.shell && !world.marsh.shell ? 'marshShell' : marsh.solved !== world.marsh.solved ? 'marshShoal'
      : marsh.gate !== world.marsh.gate || marsh.raft.rider !== world.marsh.raft.rider || marsh.raft.brake !== world.marsh.raft.brake ? 'latch' : null;
  return { ...world, tick, player: posed, marsh, cleared, sound: cue ? { id: `marsh-${tick}`, cue } : world.sound };
}

export const marshSceneGuide = (world: MarshExpedition) => marshGuide(world.marsh, participant(world.player));

export function marshPlayerProps({ player, marsh }: MarshExpedition): PropGroup[] {
  const { x, y, z, yaw } = player, weight = marsh.held[id];
  if (!weight) return [];
  const at = { x: x + Math.sin(yaw) * .73, z: z + Math.cos(yaw) * .73, y: y + .86 };
  const color = weight === 'cork' ? 0xd4ae7d : weight === 'clay' ? 0xb96948 : 0x39776a;
  return [{ id: 'first-light-held-clacker', ...at, boxes: [
    craft(at.x, at.y, at.z, .51, .33, .49, color, weight === 'cork' ? 'timber' : 'tile', 'outcrop', yaw),
    craft(at.x, at.y + .329, at.z, .19, .12, .17, 0xd5b882, 'tile', 'dressed', yaw),
  ] }];
}
