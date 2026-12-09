import type { RoamInput } from '../../free-roam/sim/types';
import type { SpringAvatar, SpringScenery } from '../rendererTypes';
import type { ExpeditionSoundEvent } from './expeditionSound';
import { createHollowBell, hollowArrival, hollowBellGuide, hollowGateBlocked, hollowProgress, stepHollowBell,
  type HollowActor, type HollowBellState, type HollowCheckpoint, type HollowSupply } from './hollowBell';
import { hollowBellAt } from './hollowBellWork';
import { vaultSpawn, walkVault } from './movement';

export type HollowExpedition = {
  room: 'grotto'; tick: number; epoch: number; player: SpringAvatar; cleared: boolean;
  hollow: HollowBellState; sound: ExpeditionSoundEvent | null;
};

const guest = 'guest';
const participant = (player: SpringAvatar, input?: RoamInput): HollowActor => ({ ...player, id: guest,
  interact: !!input?.interact, attack: !!input?.attack, cast: !!input?.cast, run: !!input?.run && player.gait === 'run' });

export function createHollowScene(supply: HollowSupply, resume?: HollowCheckpoint): HollowExpedition {
  const hollow = createHollowBell(supply, resume), { x, z } = hollowArrival(hollow);
  return { room: 'grotto', tick: 0, epoch: 0, player: { ...vaultSpawn(z), x }, hollow,
    cleared: hollow.phase === 'clear', sound: null };
}

export function stepHollowScene(world: HollowExpedition, input: RoamInput, scenery: SpringScenery): HollowExpedition {
  if (world.cleared) return world;
  const tick = world.tick + 1;
  const stage: SpringScenery = { ...scenery, blocked: (point, radius, height) =>
    hollowGateBlocked(world.hollow.phase, point, radius) || scenery.blocked(point, radius, height) };
  const walking = walkVault(world.player, input, stage);
  const actor = participant(walking, input), previous = world.hollow;
  const hollow = stepHollowBell(previous, [actor], tick);
  const carryingLoad = hollow.stock.carrier === guest;
  const loadChanged = carryingLoad !== !!world.player.carryingLoad;
  const used = (input.attack && !!hollowBellAt(previous, actor)) || (input.interact && !!hollowBellGuide(previous, actor).prompt);
  const player: SpringAvatar = { ...walking, carryingLoad, workshopAction: loadChanged || used
    ? { clip: loadChanged ? carryingLoad ? 'pickup' : 'place' : 'use', tick } : world.player.workshopAction };
  const cleared = hollow.phase === 'clear';
  const cue = cleared ? 'clear' : hollow.bell?.at !== previous.bell?.at && hollow.bell ? 'hollowBell'
    : hollow.drops > previous.drops ? 'recall' : hollow.kite.phase === 'listening' && previous.kite.phase !== 'listening' ? 'hollowKite'
      : hollow.phase !== previous.phase ? 'glaze' : loadChanged ? 'latch' : null;
  return { ...world, tick, player, hollow, cleared, sound: cue ? { id: `hollow-${tick}`, cue } : world.sound };
}

export const hollowSceneCheckpoint = (world: HollowExpedition) => hollowProgress(world.hollow);
export function hollowSceneGuide(world: HollowExpedition) {
  const actor = participant(world.player), bell = hollowBellAt(world.hollow, actor);
  return { ...hollowBellGuide(world.hollow, actor), attack: bell ? `Ring the ${bell} bell` : undefined };
}
