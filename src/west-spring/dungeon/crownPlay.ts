import type { Player, RoamInput } from '../../free-roam/sim/types';
import type { SpringAvatar, SpringScenery } from '../rendererTypes';
import { createCrown, crownGuide, crownProgress, stepCrown } from './crown';
import { crownCarried } from './crownBallast';
import { crownHeight, crownLayout } from './crownLayout';
import type { CrownOptions, CrownProgress, CrownState } from './crownState';
import type { ExpeditionSoundEvent } from './expeditionSound';
import { vaultSpawn, walkVault } from './movement';

export type CrownExpedition = {
  player: SpringAvatar; room: 'spillhouse'; epoch: number; tick: number; crown: CrownState;
  cleared: boolean; sound: ExpeditionSoundEvent | null;
};

const spawn = () => vaultSpawn(crownLayout.spawn.z);

function participant(player: Player, input?: RoamInput) {
  return { ...player, id: 'guest', interact: !!input?.interact, attack: !!input?.attack, cast: !!input?.cast, run: !!input?.run };
}

export function createCrownScene(dispatch: CrownOptions['dispatch'], resume?: CrownProgress): CrownExpedition {
  const crown = createCrown({ dispatch }, resume);
  return { player: spawn(), room: 'spillhouse', epoch: 0, tick: 0, crown, cleared: crown.phase === 'clear', sound: null };
}

function shove(player: SpringAvatar, scene: SpringScenery, crown: CrownState, impulse: { x: number; z: number }) {
  let shifted = player;
  for (let i = 0; i < 9; i++) {
    const x = shifted.x + impulse.x / 9, z = shifted.z + impulse.z / 9, y = crownHeight(x, z, crown);
    if (scene.blocked({ x, y, z }, .39, 2.66)) break;
    shifted = { ...shifted, x, y, z };
  }
  return shifted;
}

export function stepCrownScene(world: CrownExpedition, input: RoamInput, scene: SpringScenery): CrownExpedition {
  const tick = world.tick + 1;
  const floor = (x: number, z: number) => crownHeight(x, z, world.crown);
  const startingFeet = { ...world.player, y: floor(world.player.x, world.player.z) };
  const playerInput = world.player.carryingLoad ? { ...input, run: false } : input;
  const walking = walkVault(startingFeet, playerInput, { ...scene, heightAt: floor });
  const actor = participant(walking, playerInput);
  const crown = stepCrown(world.crown, [actor], tick);
  const carryingLoad = !!crownCarried(crown, actor.id), handsChanged = carryingLoad !== !!world.player.carryingLoad;
  const guide = !handsChanged && (input.attack || input.interact) ? crownGuide(world.crown, actor) : null;
  const worked = handsChanged || input.attack && guide?.attack || input.interact && guide?.prompt;
  const clip = handsChanged ? carryingLoad ? 'pickup' : 'place' : 'use';
  let player: SpringAvatar = { ...walking, y: crownHeight(walking.x, walking.z, crown), carryingLoad,
    workshopAction: worked ? { clip, tick } : world.player.workshopAction };
  const impact = crown.impulses[actor.id];
  if (impact) {
    player = { ...shove(player, scene, crown, impact), hitTick: tick, health: Math.max(0, walking.health - 2) };
    if (!player.health) {
      const recovered = createCrown(crown.options, crownProgress(crown));
      return { ...world, player: { ...spawn(), hitTick: tick }, tick,
        crown: { ...recovered, tick, notice: 'Jun hauled you to the dry apron. The locked outlets held. Restage the loose weights.' },
        cleared: recovered.phase === 'clear', sound: { id: `crown-${tick}`, cue: 'recall' } };
    }
  }
  const cleared = crown.phase === 'clear', caught = crown.ballast.some(ballast => ballast.capturedTick === tick);
  const cableReleased = crown.ballast.some(ballast => ballast.cableReleasedTick === tick);
  const cue = cleared && !world.cleared ? 'clear' : crown.phase === 'tell' && world.crown.phase !== 'tell' ? 'crownTail'
    : impact || crown.phase === 'sweep' && (world.crown.phase !== 'sweep' || crown.plan?.echo !== world.crown.plan?.echo) ? 'crownFlood'
      : caught ? 'crownCatch' : handsChanged || cableReleased || crown.gate !== world.crown.gate ? 'latch' : null;
  return { ...world, tick, crown, player, cleared, sound: cue ? { id: `crown-${tick}`, cue } : world.sound };
}

export const crownSceneGuide = (world: CrownExpedition) => crownGuide(world.crown, participant(world.player));
