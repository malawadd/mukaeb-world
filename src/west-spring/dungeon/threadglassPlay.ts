import type { RoamInput } from '../../free-roam/sim/types';
import type { SpringAvatar, SpringScenery } from '../rendererTypes';
import type { ExpeditionSoundEvent } from './expeditionSound';
import { vaultSpawn, walkVault } from './movement';
import { createThreadglass, stepThreadglass, threadglassArrival, threadglassGuide, threadglassProgress,
  type ThreadglassCheckpoint, type ThreadglassState } from './threadglass';
import { threadglassBlocked, type ThreadglassActor, type ThreadglassSupply } from './threadglassLayout';

export type ThreadglassExpedition = {
  room: 'threadglass'; tick: number; epoch: number; player: SpringAvatar; cleared: boolean;
  archive: ThreadglassState; sound: ExpeditionSoundEvent | null;
};

const guest = 'guest';
const participant = (player: SpringAvatar, input?: RoamInput): ThreadglassActor => ({ ...player, id: guest,
  run: !!input?.run && player.gait === 'run', interact: !!input?.interact, attack: !!input?.attack, cast: !!input?.cast });

export function createThreadglassScene(supply: ThreadglassSupply, checkpoint?: ThreadglassCheckpoint): ThreadglassExpedition {
  const archive = createThreadglass(supply, checkpoint), arrival = threadglassArrival(archive);
  return { room: 'threadglass', tick: 0, epoch: 0, player: { ...vaultSpawn(arrival.z), ...arrival }, archive,
    cleared: archive.phase === 'clear', sound: null };
}

export function stepThreadglassScene(world: ThreadglassExpedition, input: RoamInput, scenery: SpringScenery): ThreadglassExpedition {
  if (world.cleared) return world;
  const tick = world.tick + 1, previous = world.archive;
  const stage = { ...scenery, blocked: (point: Parameters<SpringScenery['blocked']>[0], radius: number, height: number) =>
    threadglassBlocked(previous.phase, point, radius) || scenery.blocked(point, radius, height) };
  const walking = walkVault(world.player, input, stage);
  const actor = participant(walking, input), archive = stepThreadglass(previous, [actor], tick);
  const carryingLoad = archive.folio.carrier === guest;
  const loadChanged = carryingLoad !== !!world.player.carryingLoad;
  const used = !loadChanged && (input.interact || input.attack || input.cast) && archive.notice !== previous.notice;
  const player: SpringAvatar = { ...walking, carryingLoad, workshopAction: loadChanged || used
    ? { clip: loadChanged ? carryingLoad ? 'pickup' : 'place' : 'use', tick } : world.player.workshopAction };
  const cleared = archive.phase === 'clear';
  const status = archive.trace.status;
  const knotCaught = !!archive.trace.latchHold && !previous.trace.latchHold;
  const cue = cleared ? 'clear' : archive.beat > previous.beat ? 'archiveSeal' : archive.faults > previous.faults ? 'recall'
    : status === 'recording' && previous.trace.status !== status ? 'archiveChalk'
      : status === 'playing' && previous.trace.status !== status ? 'archiveWarden'
        : archive.prefix > previous.prefix || knotCaught ? 'archiveStamp' : loadChanged ? 'latch' : null;
  return { ...world, tick, player, archive, cleared, sound: cue ? { id: `archive-${tick}`, cue } : world.sound };
}

export const threadglassSceneCheckpoint = (world: ThreadglassExpedition) => threadglassProgress(world.archive);
export const threadglassSceneGuide = (world: ThreadglassExpedition) => threadglassGuide(world.archive, participant(world.player));
