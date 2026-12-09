import type { RoamInput } from '../../free-roam/sim/types';
import type { GorgeCheckpoint } from '../quest/gorgeCheckpoint';
import type { SpringAvatar, SpringScenery } from '../rendererTypes';
import type { ExpeditionSoundEvent } from './expeditionSound';
import { createGorge, gorgeGuide, gorgeProgress, stepGorge } from './gorge';
import type { GorgeOptions, GorgeState } from './gorgeState';

export type GorgeExpedition = {
  room: 'gorge'; tick: number; epoch: number; player: SpringAvatar;
  gorge: GorgeState; cleared: boolean; sound: ExpeditionSoundEvent | null;
};

function pilotPose(gorge: GorgeState): SpringAvatar {
  const pilot = gorge.pilots.guest;
  return { ...pilot, flightTrim: pilot.pitch };
}

export function createGorgeScene(lot: GorgeOptions['lot'], reversed: boolean, resume?: GorgeCheckpoint): GorgeExpedition {
  const gorge = createGorge({ lot, reversed }, resume);
  return { room: 'gorge', tick: 0, epoch: 0, player: pilotPose(gorge), gorge, cleared: gorge.phase === 'clear', sound: null };
}

export function stepGorgeScene(world: GorgeExpedition, input: RoamInput, scene: SpringScenery): GorgeExpedition {
  const tick = world.tick + 1;
  const gorge = stepGorge(world.gorge, [{ id: 'guest', input }], tick, scene);
  const cleared = gorge.phase === 'clear', pilot = gorge.pilots.guest;
  const cue = cleared && !world.cleared ? 'clear' : gorge.skimmer.mode === 'tell' && world.gorge.skimmer.mode !== 'tell' ? 'gorgeWhistle'
    : gorge.rig.mode !== world.gorge.rig.mode && gorge.rig.mode === 'rewind' ? 'gorgeNet'
    : gorge.rig.mode !== world.gorge.rig.mode && gorge.rig.mode === 'return' ? 'latch'
    : (gorge.rider.status !== world.gorge.rider.status || gorge.phase !== world.gorge.phase) ? 'latch'
      : pilot.mode === 'recover' && world.gorge.pilots.guest.mode !== 'recover' ? 'gorgeNet' : null;
  return { ...world, tick, gorge, player: pilotPose(gorge), cleared, sound: cue ? { id: `gorge-${tick}`, cue } : world.sound };
}

export function gorgeSceneGuide(world: GorgeExpedition, cameraYaw?: number) { return gorgeGuide(world.gorge, 'guest', cameraYaw); }
export function gorgeCheckpoint(world: GorgeExpedition): GorgeCheckpoint { return gorgeProgress(world.gorge); }
