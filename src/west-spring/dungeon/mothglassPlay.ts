import type { RoamInput } from '../../free-roam/sim/types';
import type { SpringAvatar, SpringScenery } from '../rendererTypes';
import type { ExpeditionSoundEvent } from './expeditionSound';
import { vaultSpawn, walkVault } from './movement';
import { describeMothglassBeam, stepMothglass } from './mothglass';
import { mothglassBlocked, mothglassLayout as at } from './mothglassLayout';
import { createMothglass, mothglassExposed, mothglassLotName, mothglassProgress, readyMothglassLot,
  type MothglassCheckpoint, type MothglassState, type MothglassSupply } from './mothglassState';
import { mothglassWork, type MothglassActor } from './mothglassWork';

export type MothglassExpedition = {
  room: 'mothglass-house'; tick: number; epoch: number; player: SpringAvatar; house: MothglassState; cleared: boolean; sound: ExpeditionSoundEvent | null;
};

const actor = (player: SpringAvatar, input?: RoamInput): MothglassActor => ({ ...player, id: 'guest', interact: !!input?.interact,
  attack: !!input?.attack, cast: !!input?.cast });

export function createMothglassScene(supply: MothglassSupply, checkpoint?: MothglassCheckpoint): MothglassExpedition {
  const house = createMothglass(supply, checkpoint);
  const arrive = house.phase === 'return' && house.tray.site ? at.harvest[house.tray.site] : house.phase === 'gallery' ? { x: 0, y: 0, z: 3.9 } : at.spawn;
  return { room: 'mothglass-house', tick: 0, epoch: 0, player: { ...vaultSpawn(arrive.z), ...arrive }, house, cleared: house.phase === 'clear', sound: null };
}

export function stepMothglassScene(world: MothglassExpedition, input: RoamInput, scenery: SpringScenery): MothglassExpedition {
  if (world.cleared) return world;
  const tick = world.tick + 1, before = world.house;
  const stage: SpringScenery = { ...scenery, blocked: (point, radius, height) =>
    mothglassBlocked(point, radius, before.phase) || scenery.blocked(point, radius, height) };
  const walking = walkVault(world.player, before.tray.owner ? { ...input, run: false } : input, stage);
  const house = stepMothglass(before, [actor(walking, input)], tick);
  const carryingLoad = house.tray.owner === 'guest';
  const loadChanged = carryingLoad !== !!world.player.carryingLoad;
  const used = !loadChanged && (input.interact || input.attack || input.cast) && house.notice !== before.notice;
  const player: SpringAvatar = { ...walking, carryingLoad, workshopAction: loadChanged || used
    ? { clip: loadChanged ? carryingLoad ? 'pickup' : 'place' : 'use', tick } : world.player.workshopAction };
  const cleared = house.phase === 'clear';
  const cue = cleared ? 'clear' : house.bloomed.length > before.bloomed.length ? 'mothglassBloom'
    : house.scatters > before.scatters || house.pulse === 'tell' && before.pulse !== 'tell' ? 'mothglassGust'
      : used || loadChanged ? 'mothglassGlass' : null;
  return { ...world, tick, player, house, cleared, sound: cue ? { id: `mothglass-${tick}`, cue } : world.sound };
}

export const mothglassSceneCheckpoint = (world: MothglassExpedition) => mothglassProgress(world.house);

export function mothglassSceneGuide(world: MothglassExpedition) {
  const { house, player } = world;
  const work = mothglassWork(house, actor(player), 1);
  const west = readyMothglassLot(house.bloomed, 'west'), east = readyMothglassLot(house.bloomed, 'east');
  const objective = house.phase === 'clear' ? 'Take the signed tally to Laleh in West Spring.'
    : house.phase === 'return' ? house.tray.kind === 'ready' ? 'Lift the sealed tray again at the marked harvest basin.'
      : 'Carry the tray back through the center passage and place it on the receiving desk on your left.'
      : house.phase === 'nursery' ? 'Match the nursery flowers to their glass. J changes the lamp by the entrance. E turns the prism ahead.'
        : west || east ? `${west && east ? 'Both lots are ready. Choose either harvest basin.' : west ? 'The west dyers’ lot is ready.' : 'The east orchard lot is ready.'} Continue to the far harvest basin to lift it.`
          : 'Pollinate a blue near bed, then the amber far bed on that same side. Leave the prism pointed at that side as you change glass.';
  const exposed = mothglassExposed(house.supply);
  const breeze = house.phase === 'gallery' ? ` · ${exposed === 'west' ? 'West' : 'East'} far bed: ${house.shaded ? 'sheltered' : house.pulse === 'tell' ? 'flags rising' : house.pulse === 'gust' ? 'gust crossing' : 'still air'}` : '';
  const nurseryBeds = house.bloomed.filter(id => id.startsWith('nursery-')).length;
  const progress = `Nursery ${nurseryBeds}/2 · Gallery ${house.bloomed.length - nurseryBeds}/4`;
  const cargo = house.tray.owner && house.tray.site ? `Carrying the ${mothglassLotName(house.tray.site)}` : '';
  return { objective, detail: `${describeMothglassBeam(house) || cargo}${breeze}`,
    progress,
    prompt: work.use?.label, tool: work.tool?.label, help: work.cast?.label, warning: house.phase === 'gallery' && house.pulse !== 'still' && !house.shaded };
}
