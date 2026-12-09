import type { Player, RoamInput } from '../../free-roam/sim/types';
import type { AshglassCheckpoint } from '../quest/ashglassCheckpoint';
import type { SpringScenery } from '../rendererTypes';
import { vaultSpawn, walkVault } from './movement';
import { createKiln, kilnGuide, stepKiln, type KilnActor, type KilnState } from './kilnTrial';
import type { KilnGuide } from './kilnLayout';

export type AshglassState = {
  room: 'kiln'; tick: number; epoch: number; player: Player; kiln: KilnState; cleared: boolean; attempts: number;
};

export function createAshglass(dry: boolean, checkpoint?: AshglassCheckpoint): AshglassState {
  const kiln = createKiln(dry, checkpoint);
  return { room: 'kiln', tick: 0, epoch: 0, player: vaultSpawn(12), kiln, cleared: kiln.phase === 'complete', attempts: 0 };
}

function kilnActor(player: Player, input?: RoamInput): KilnActor {
  return { ...player, id: 'guest', interact: input?.interact ?? false, attack: input?.attack ?? false,
    cast: input?.cast ?? false, run: input?.run ?? false };
}

export function ashglassGuide(world: AshglassState): KilnGuide {
  if (world.player.health > 0) return kilnGuide(world.kiln, kilnActor(world.player));
  return { objective: 'Sami carried you behind the entry shields.', detail: 'Finished coats stay in place.',
    prompt: 'Retry at the entrance', notice: 'A cinderwing sweep knocked you down.', warning: true };
}

export function stepAshglass(previous: AshglassState, input: RoamInput, scene: SpringScenery): AshglassState {
  if (previous.cleared) return previous;
  if (previous.player.health <= 0) {
    if (!input.interact) return previous;
    const recovery = createKiln(previous.kiln.dry);
    return { ...previous, player: vaultSpawn(12), epoch: previous.epoch + 1, attempts: previous.attempts + 1,
      kiln: { ...previous.kiln, cinderwing: { ...recovery.cinderwing, since: previous.tick }, wards: {}, hits: [] } };
  }
  const tick = previous.tick + 1;
  let player = walkVault(previous.player, input, scene);
  const strike = input.attack && (player.swingTick === null || tick - player.swingTick >= 20);
  if (strike) player = { ...player, swingTick: tick };
  const kiln = stepKiln(previous.kiln, [kilnActor(player, { ...input, attack: strike })], tick);
  if (kiln.hits.includes('guest') && (player.hitTick === null || tick - player.hitTick >= 39)) {
    player = { ...player, hitTick: tick, health: player.health - 1 };
  }
  return { ...previous, tick, player, kiln, cleared: kiln.phase === 'complete' };
}
