import { getClip } from '../../character/animations/catalog';
import { conversationListenClip } from '../../character/animations/conversation';
import { defineClip, FPS, joint, key, sampleClip, type Clip, type Pose } from '../../character/animations/model';
import type { RoamFrame } from '../sceneTypes';
import { ATTACK_CONTACT_TICK, ATTACK_TICKS } from '../sim/combat';
import { spellPlayback } from '../sim/spells/playback';
import type { RoamSnapshot } from '../sim/types';
import { roamLineSeconds } from './conversation';
import { handClip } from './travelerGear';

export const avatarScale = .89;

function seated(bounce: number): Pose {
  return {
    body: joint(0, -.25 + bounce, -.08, .11), leftHand: joint(.53, .19 + bounce, .55, -.28, 0, -.17),
    rightHand: joint(-.53, .19 + bounce, .55, -.28, 0, .17), leftFoot: joint(-.33, -.07, .57, -.42),
    rightFoot: joint(.33, -.07, .57, -.42), leftCoat: joint(0, 0, 0, -.23), rightCoat: joint(0, 0, 0, -.23),
  };
}

const saddle = defineClip({ id: 'roam-saddle', label: 'Ride', playback: 'loop', frames: 20,
  keys: [key(0, seated(0)), key(5, seated(.11)), key(10, seated(.014)), key(15, seated(.085)), key(20, seated(0))] });

const sequences = [saddle, ...['idle', 'walk', 'run', 'glide', 'flinch', 'sword-slash-out'].map((id) => getClip(id)!)] as const;
const [ride, idle, walk, run, glide, flinch, slash] = sequences;

const [carry, carryWalk] = ['carry', 'carry-walk'].map((id) => {
  const clip = getClip(id)!;
  return defineClip({ ...clip, id: `roam-${id}`, keys: clip.keys.map(([at, pose]) => key(at, { ...pose, item: 'none' })) });
});

export function avatarPlayback(world: RoamSnapshot, frame: RoamFrame): { clip: Clip; at: number } {
  const { player, tick } = world;
  if (player.swingTick !== null) {
    const attack = tick - player.swingTick;
    const clip = player.strike === 'gear' ? handClip : player.strike === 'return' ? getClip('sword-slash-return')!
      : player.strike === 'finish' ? getClip('sword-combo-finisher')! : slash;
    const peak = clip.cues.find(c => c.name.endsWith('-contact'))!.frame;
    const at = attack <= ATTACK_CONTACT_TICK ? peak * attack / ATTACK_CONTACT_TICK
      : peak + (clip.frames - peak) * (attack - ATTACK_CONTACT_TICK) / (ATTACK_TICKS - ATTACK_CONTACT_TICK);
    return { clip, at: frame.reducedMotion ? peak : at };
  }
  const spell = spellPlayback(world, frame.reducedMotion);
  if (spell) return spell;
  if (player.hitTick !== null && tick - player.hitTick < 22) {
    return { clip: flinch, at: frame.reducedMotion ? 5 : (tick - player.hitTick) * .6 };
  }
  if (world.dialogue) {
    const clip = conversationListenClip;
    return { clip, at: frame.reducedMotion ? 0 : roamLineSeconds(world.dialogue, frame.elapsed) * FPS % clip.frames };
  }
  if (player.ride === 'flight') return { clip: glide, at: frame.reducedMotion ? 0 : frame.elapsed * 24 % glide.frames };
  if (player.ride !== 'foot') return ridingPlayback(player.speed, frame);
  if (world.life.delivery.helpOwner === 'player') {
    const clip = player.gait === 'idle' ? carry : carryWalk;
    return { clip, at: frame.reducedMotion ? 0 : frame.elapsed * (clip === carry ? 18 : 15 + player.speed * 2.1) % clip.frames };
  }
  const clip = player.gait === 'run' ? run : player.gait === 'walk' ? walk : idle;
  return { clip, at: frame.reducedMotion ? 0 : frame.elapsed * (clip === idle ? 24 : 20 + player.speed * 2.3) % clip.frames };
}

export function ridingPlayback(speed: number, frame: RoamFrame) {
  return { clip: ride, at: frame.reducedMotion || speed < .25 ? 0 : frame.elapsed * (speed > 9 ? 28 : 17) % ride.frames };
}

export function avatarPose(world: RoamSnapshot, frame: RoamFrame) {
  const { clip, at } = avatarPlayback(world, frame);
  return sampleClip(clip, at);
}
