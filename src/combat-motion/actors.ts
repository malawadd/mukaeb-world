import { defaultAppearance, type PaletteId } from '../character/appearance';
import { getClip } from '../character/animations/catalog';
import { jointChannels, type ResolvedPose } from '../character/animations/model';
import { resolveActorClip, type StageActor } from '../creatures/encounterModel';
import { mix, offset } from '../vfx/art';
import { relative, sized } from './contactGeometry';
import type { StrikeResult } from './contacts';
import { sampleCombatPose, type CombatStyle } from './poses';
import type { CombatRole } from './sceneModel';

function bandit(paletteId: PaletteId) {
  return { ...defaultAppearance, outfitId: 'traveler' as const, paletteId };
}

const wardrobes = { 'ochre-bandit': bandit('ochre'), 'indigo-bandit': bandit('indigo') };

export function combatActor(actor: StageActor, style: CombatStyle, role: CombatRole, curveWeight = 1): StageActor {
  if (actor.species !== 'traveler') return actor;
  const clip = getClip(actor.clip);
  if (!clip) throw new Error(`Missing combat pose ${actor.clip}`);
  return {
    ...actor, pose: sampleCombatPose(clip, actor.frame, style, curveWeight), poseKey: `${clip.id}:${style}:${actor.frame}:${curveWeight}`,
    scale: role === 'father' ? .76 : .89,
    wardrobe: role === 'father' ? 'father' : undefined,
    appearance: role === 'ochre-bandit' || role === 'indigo-bandit' ? wardrobes[role] : undefined,
  };
}

function addReaction(base: ResolvedPose, motion: ResolvedPose, neutral: ResolvedPose, weight: number) {
  const next = { ...base, face: weight > .3 ? motion.face : base.face };
  for (const channel of jointChannels) {
    const joint = base[channel];
    next[channel] = { ...joint,
      position: offset(joint.position, ...sized(relative(motion[channel].position, neutral[channel].position), weight)),
      rotation: offset(joint.rotation, ...sized(relative(motion[channel].rotation, neutral[channel].rotation), weight)) };
  }
  return next;
}

export function reactToStrike(actor: StageActor, result: StrikeResult, frame: number, style: CombatStyle): StageActor {
  if (result.outcome === 'parry' || result.outcome === 'whiff' || result.outcome === 'cover') return actor;
  const reaction = result.outcome === 'block' ? 'guard-block-recoil' : result.beat.reaction ?? 'flinch';
  if (!actor.pose && !result.beat.reaction) return actor;
  return react(actor, reaction, frame - result.frame, style);
}

export function react(actor: StageActor, reaction: string, age: number, style: CombatStyle): StageActor {
  if (age <= 0) return actor;
  if (!actor.pose) {
    const clip = resolveActorClip(actor.species, reaction);
    return age < clip.frames ? { ...actor, clip: reaction, frame: age } : actor;
  }
  const clip = getClip(reaction);
  if (!clip || age >= clip.frames) return actor;
  const motion = sampleCombatPose(clip, age, style);
  const weight = Math.min(1, age / 2, (clip.frames - age) / 4);
  const source = sampleCombatPose(clip, 0, style);
  const pose = addReaction(actor.pose, motion, source, weight);
  if (reaction === 'cast-interrupt') {
    pose.rightHand.position = mix(pose.rightHand.position, motion.rightHand.position, weight);
    pose.leftHand.position = mix(pose.leftHand.position, motion.leftHand.position, weight);
  }
  return { ...actor, pose, poseKey: `${actor.poseKey}:${reaction}:${age}` };
}
