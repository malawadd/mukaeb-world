import { getClip } from '../../character/animations/catalog';
import type { RoamFrame } from '../../free-roam/sceneTypes';
import { defineClip, key, sampleClip, type Joint } from '../../character/animations/model';
import { ridingPlayback } from '../../free-roam/renderers/avatarPose';
import type { SpringAvatar } from '../rendererTypes';

const idle = getClip('idle')!;
const walk = getClip('walk')!;
const run = getClip('run')!;
const glide = getClip('glide')!;
const slash = getClip('sword-slash-out')!;
const flinch = getClip('flinch')!;
const steadyGlide = sampleClip(glide, 0);
const lean = (joint: Joint, pitch: number): Joint => ({ ...joint, rotation: [joint.rotation[0] + pitch, joint.rotation[1], joint.rotation[2]] });
const gorgeGlide = defineClip({ id: 'gorge-glide-trim', label: 'Windframe trim', frames: 20, playback: 'hold',
  keys: [-.29, .07, .40].map((pitch, index) => key(index * 10, { ...steadyGlide, body: lean(steadyGlide.body, pitch),
    leftHand: lean(steadyGlide.leftHand, pitch * .56), rightHand: lean(steadyGlide.rightHand, pitch * .56) })) });
const workshopClips = Object.fromEntries((['carry', 'carry-walk', 'pickup', 'place', 'use'] as const).map(id => {
  const clip = getClip(id)!;
  return [id, { ...clip, keys: clip.keys.map(([frame, pose]) => key(frame, { ...pose, item: 'none' })) }];
}));
const standing = sampleClip(idle, 0);
const marshOar = defineClip({ id: 'marsh-oar', label: 'Punt stroke', frames: 24, playback: 'loop',
  keys: [0, 1, -.62, 0].map((pull, i) => key(i * 8, { ...standing, body: lean(standing.body, .16 + pull * .25),
    leftHand: lean(standing.leftHand, -.96 + pull * .55), rightHand: lean(standing.rightHand, -.67 + pull * .49) })) });

export function springPlayback(player: SpringAvatar, frame: RoamFrame) {
  const time = frame.elapsed * 60;
  if (player.swingTick !== null && time - player.swingTick < 34) {
    const delta = Math.max(0, time - player.swingTick);
    return { clip: slash, at: frame.reducedMotion ? 10 : delta * slash.frames / 34 };
  }
  if (player.hitTick !== null && time - player.hitTick < 22) {
    return { clip: flinch, at: frame.reducedMotion ? 5 : (time - player.hitTick) * .6 };
  }
  if (player.workshopAction && time - player.workshopAction.tick < 28 && player.gait === 'idle') {
    const clip = workshopClips[player.workshopAction.clip];
    return { clip, at: frame.reducedMotion ? 0 : Math.max(0, time - player.workshopAction.tick) * clip.frames / 28 };
  }
  if (player.carryingLoad) {
    const clip = workshopClips[player.gait === 'idle' ? 'carry' : 'carry-walk'];
    return { clip, at: frame.reducedMotion ? 0 : frame.elapsed * (19 + player.speed) % clip.frames };
  }
  if (player.raftStroke !== undefined) return { clip: marshOar, at: frame.reducedMotion ? 0 : player.raftStroke };
  if (player.ride === 'driver') return ridingPlayback(player.speed, frame);
  if (player.ride === 'flight' && player.flightTrim != null) {
    return { clip: gorgeGlide, at: frame.reducedMotion ? 10 : Math.max(0, Math.min(20, (player.flightTrim + .29) / .69 * 20)) };
  }
  const clip = player.ride === 'flight' ? glide : player.gait === 'run' ? run : player.gait === 'walk' ? walk : idle;
  const rate = clip === idle || clip === glide ? 24 : 20 + player.speed * 2.3;
  return { clip, at: frame.reducedMotion ? 0 : frame.elapsed * rate % clip.frames };
}
