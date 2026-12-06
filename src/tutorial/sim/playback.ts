import { getClip } from '../../character/animations/catalog';
import { FPS, type Clip } from '../../character/animations/model';
import { spellPlayback } from '../../free-roam/sim/spells/playback';
import { GUARD_READY_TICKS, REACTION_TICKS } from './sword';
import type { TutorialActorId, TutorialState, TutorialSwing } from './types';

const clips = {
  idle: getClip('idle')!,
  walk: getClip('walk')!,
  run: getClip('run')!,
  ready: getClip('sword-ready')!,
  swing: getClip('sword-slash-out')!,
  father: getClip('sword-heavy-overhead')!,
  raise: getClip('guard-raise')!,
  hold: getClip('guard-hold')!,
  blocked: getClip('guard-block-recoil')!,
  hit: getClip('flinch')!,
  defeated: getClip('defeat')!,
};

function swingPose(clip: Clip, tick: number, action: TutorialSwing, reducedMotion: boolean) {
  const contactFrame = clip.cues.find(({ name }) => name === 'blade-contact')?.frame ?? clip.frames / 2;
  const before = tick <= action.contactTick;
  const start = before ? action.startedTick : action.contactTick;
  const end = before ? action.contactTick : action.endTick;
  const ratio = (tick - start) / Math.max(1, end - start);
  const at = before ? contactFrame * ratio : contactFrame + (clip.frames - contactFrame) * ratio;
  return { clip, at: reducedMotion ? (tick < action.contactTick ? contactFrame * .66 : contactFrame) : at };
}

export function tutorialPlayback(world: TutorialState, actorId: TutorialActorId, reducedMotion = false) {
  const { tick, stage, combat, defeated, lesson } = world;
  const actor = world[actorId];
  const isPlayer = actorId === 'player';
  const authored = (clip: Clip, since: number, stillFrame = 0) =>
    ({ clip, at: reducedMotion ? stillFrame : (tick - since) * FPS / 60 });
  if (isPlayer && defeated) return { clip: clips.defeated, at: clips.defeated.frames };
  if (actor.hitTick !== null && tick - actor.hitTick < REACTION_TICKS && !actor.moving) return authored(clips.hit, actor.hitTick, 5);

  const swing = isPlayer ? combat.playerSwing : actorId === 'father' ? combat.fatherSwing : null;
  if (swing) return swingPose(isPlayer ? clips.swing : clips.father, tick, swing, reducedMotion);
  if (isPlayer) {
    const cast = spellPlayback(world, reducedMotion);
    if (cast) return cast;
    if (combat.blockedTick !== null && tick - combat.blockedTick < 25) {
      return { clip: clips.blocked, at: reducedMotion ? 5 : 5 + (tick - combat.blockedTick) * FPS / 60 };
    }
    if (combat.guardSince !== null) {
      const age = tick - combat.guardSince;
      if (age < GUARD_READY_TICKS) return { clip: clips.raise, at: reducedMotion ? 11 : age * 11 / GUARD_READY_TICKS };
      return authored(clips.hold, combat.guardSince + GUARD_READY_TICKS, 0);
    }
  }

  if (actor.moving) return authored(actor.running ? clips.run : clips.walk, 0, 6);
  const swordReady = lesson === 'sword' && actorId !== 'mother'
    && (stage === 'guard' || stage === 'spar' || stage === 'practice' || (stage === 'strike' && isPlayer));
  return authored(swordReady ? clips.ready : clips.idle, 0);
}
