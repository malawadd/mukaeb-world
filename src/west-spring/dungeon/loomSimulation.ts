import type { Player, RoamInput } from '../../free-roam/sim/types';
import type { LoomCheckpoint } from '../quest/loomCheckpoint';
import type { SpringAvatar, SpringScenery } from '../rendererTypes';
import type { ExpeditionSoundEvent } from './expeditionSound';
import { createLoom, loomGuide, loomProgress, stepLoom, type LoomState } from './loom';
import { vaultSpawn, walkVault } from './movement';

type LoomSupply = 'market' | 'crew' | undefined;
export type LoomExpedition = {
  player: SpringAvatar; room: 'workshop'; epoch: number; tick: number; loom: LoomState; cleared: boolean; sound: ExpeditionSoundEvent | null;
};

export function createLoomScene(freight: LoomSupply, integrity: number, resume?: LoomCheckpoint): LoomExpedition {
  const loom = createLoom({ freight, integrity }, resume);
  return { player: vaultSpawn(12), room: 'workshop', epoch: 0, tick: 0, loom, cleared: loom.phase === 'clear', sound: null };
}

function participant(player: Player, input?: RoamInput) {
  return { ...player, id: 'guest', interact: !!input?.interact, attack: !!input?.attack, cast: !!input?.cast, run: input?.run ?? false };
}

export function stepLoomScene(world: LoomExpedition, input: RoamInput, scene: SpringScenery): LoomExpedition {
  const tick = world.tick + 1;
  const walking = walkVault(world.player, world.player.carryingLoad ? { ...input, run: false } : input, scene);
  const actor = participant(walking, input), loom = stepLoom(world.loom, [actor], tick);
  const carryingLoad = loom.mirrors.some(mirror => mirror.owner === actor.id);
  const handsChanged = carryingLoad !== !!world.player.carryingLoad;
  const guide = !handsChanged && (input.attack || input.interact) ? loomGuide(world.loom, actor) : null;
  const worked = handsChanged || input.attack && guide?.attack || input.interact && guide?.prompt;
  const clip = handsChanged ? carryingLoad ? 'pickup' : 'place' : 'use';
  const player: SpringAvatar = { ...walking, carryingLoad, workshopAction: worked ? { clip, tick } : world.player.workshopAction };
  const prior = loomProgress(world.loom), current = loomProgress(loom);
  const cue = loom.phase === 'clear' && !world.cleared ? 'clear'
    : current.marks.amber && !prior.marks.amber || current.marks.blue && !prior.marks.blue ? 'loomImprint'
      : current.fouls > prior.fouls ? 'loomDust'
        : loom.moth.mode === 'tell' && world.loom.moth.mode !== 'tell' ? 'loomMoth'
          : (loom.latch && !world.loom.latch) || loom.phase !== world.loom.phase ? 'latch' : null;
  return { ...world, player, tick, loom, cleared: loom.phase === 'clear', sound: cue ? { id: `loom-${tick}`, cue } : world.sound };
}

export function loomSceneGuide(world: LoomExpedition) {
  return loomGuide(world.loom, participant(world.player));
}
