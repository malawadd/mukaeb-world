import type { RoamInput } from '../../free-roam/sim/types';
import type { SpringAvatar, SpringScenery } from '../rendererTypes';
import { commonDrawArrival, commonDrawBlocked, commonDrawGuide, commonDrawProgress, createCommonDraw, stepCommonDraw,
  type CommonDrawActor, type CommonDrawCheckpoint, type CommonDrawState, type CommonDrawSupply } from './commonDraw';
import type { ExpeditionSoundEvent } from './expeditionSound';
import { vaultSpawn, walkVault } from './movement';

export type CommonDrawExpedition = {
  room: 'common-draw'; tick: number; epoch: number; player: SpringAvatar; cleared: boolean;
  weir: CommonDrawState; sound: ExpeditionSoundEvent | null;
};

const guest = 'guest';
const participant = (player: SpringAvatar, input?: RoamInput): CommonDrawActor => ({ ...player, id: guest,
  run: !!input?.run && player.gait === 'run', interact: !!input?.interact, attack: !!input?.attack, cast: !!input?.cast });

export function createCommonDrawScene(supply: CommonDrawSupply, checkpoint?: CommonDrawCheckpoint): CommonDrawExpedition {
  const weir = createCommonDraw(supply, checkpoint), arrival = commonDrawArrival(weir);
  return { room: 'common-draw', tick: 0, epoch: 0, player: { ...vaultSpawn(arrival.z), ...arrival }, weir,
    cleared: weir.phase === 'clear', sound: null };
}

export function stepCommonDrawScene(world: CommonDrawExpedition, input: RoamInput, scenery: SpringScenery): CommonDrawExpedition {
  if (world.cleared) return world;
  const tick = world.tick + 1, previous = world.weir;
  const stage: SpringScenery = { ...scenery, blocked: (point, radius, height) =>
    commonDrawBlocked(previous.phase, point, radius) || scenery.blocked(point, radius, height) };
  const walking = walkVault(world.player, input, stage);
  const actor = participant(walking, input), weir = stepCommonDraw(previous, [actor], tick);
  const carryingLoad = weir.ledger.carrier === guest;
  const loadChanged = carryingLoad !== !!world.player.carryingLoad;
  const used = !loadChanged && (input.interact || input.attack || input.cast) && weir.notice !== previous.notice;
  const player: SpringAvatar = { ...walking, carryingLoad, workshopAction: loadChanged || used
    ? { clip: loadChanged ? carryingLoad ? 'pickup' : 'place' : 'use', tick } : world.player.workshopAction };
  const cleared = weir.phase === 'clear';
  const cue = cleared ? 'clear' : weir.checkpoint !== previous.checkpoint ? 'charterMeasure'
    : weir.faults > previous.faults ? 'charterSpill' : weir.pulse && !previous.pulse ? 'charterRelease'
      : weir.phase === 'weir' && weir.ram.tell === 'crossing' && previous.ram.tell !== 'crossing' ? 'charterRam'
        : used || loadChanged ? 'latch' : null;
  return { ...world, tick, player, weir, cleared, sound: cue ? { id: `charter-${tick}`, cue } : world.sound };
}

export const commonDrawSceneCheckpoint = (world: CommonDrawExpedition) => commonDrawProgress(world.weir);
export const commonDrawSceneGuide = (world: CommonDrawExpedition) => commonDrawGuide(world.weir, participant(world.player));
