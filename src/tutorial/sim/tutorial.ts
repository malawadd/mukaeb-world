import { createMagic } from '../../free-roam/sim/spells/state';
import { getSpell } from '../../free-roam/sim/spells/catalog';
import { WORLD_STEP } from '../../playground/world';
import { cue } from './events';
import { clearYardSight, direction, distance, moveActor, tutorialLayout } from './layout';
import { clearCasting, isMagicTarget, refillFocus, stepSpells } from './spells';
import { createCombat, FATHER_HEALTH, MAX_HEALTH, REACTION_TICKS, stepSword } from './sword';
import type { TutorialActor, TutorialInput, TutorialLesson, TutorialStage, TutorialState, TutorialTarget, TutorialTargetId } from './types';

const isSwordStage = (stage: TutorialStage) => stage === 'strike' || stage === 'guard' || stage === 'spar';
const isMagicStage = (stage: TutorialStage) => stage === 'ember' || stage === 'frost' || stage === 'focus' || stage === 'lantern';

function buildTargets(make: (id: TutorialTargetId) => TutorialTarget): TutorialState['targets'] {
  return {
    dummy: make('dummy'), receiver: make('receiver'), runner: make('runner'),
    rest: make('rest'), lantern: make('lantern'), lob: make('lob'),
  };
}

function actor(point: Pick<TutorialActor, 'x' | 'y' | 'z' | 'yaw'>, health = MAX_HEALTH): TutorialActor {
  return { ...point, health, hitTick: null, moving: false, running: false };
}

export function createTutorial(lesson: TutorialLesson): TutorialState {
  const { spawn, father, mother, targets } = tutorialLayout;
  const props = buildTargets((id) => ({
    ...targets[id], active: false, lit: false, slowUntil: 0, hitTick: null,
  }));
  return {
    lesson, stage: 'approach', tick: 0, enteredTick: 0, player: actor(spawn), father: actor(father, FATHER_HEALTH),
    mother: actor(mother), targets: props, magic: createMagic(), combat: createCombat(0),
    defeated: false, progress: 0, blocks: 0, feedback: '', events: [], nextEventId: 1,
  };
}

function targetActive(id: TutorialTargetId, stage: TutorialStage, lesson: TutorialLesson) {
  if (stage === 'practice') return lesson === 'magic' && isMagicTarget(id);
  return (stage === 'strike' && id === 'dummy') || (stage === 'ember' && id === 'receiver')
    || (stage === 'frost' && id === 'runner') || (stage === 'focus' && id === 'rest')
    || (stage === 'lantern' && id === 'lantern');
}

function drill(world: TutorialState, stage: TutorialStage): TutorialState {
  const { lesson, tick, player, targets } = world;
  const { strikeStart, sparStart, sparFather, magicStart, magicMother } = tutorialLayout;
  const sword = isSwordStage(stage) || (stage === 'practice' && lesson === 'sword');
  const duel = sword && stage !== 'strike';
  const magic = isMagicStage(stage) || (stage === 'practice' && lesson === 'magic');
  let start = stage === 'strike' ? strikeStart : duel ? sparStart
    : stage === 'ember' || stage === 'frost' || (stage === 'practice' && magic) ? magicStart : player;
  if (world.stage === 'dialogue' || (world.stage === 'ember' && stage === 'frost')) {
    const target = stage === 'strike' ? targets.dummy : stage === 'frost' ? targets.runner : targets.receiver;
    start = { ...player, yaw: direction(player, target) };
  }
  const practiceTargets = buildTargets((id) => {
    const active = targetActive(id, stage, lesson);
    const target = { ...targets[id], ...tutorialLayout.targets[id], active, hitTick: null, slowUntil: 0 };
    if (id === 'runner' && stage === 'practice') target.x = tutorialLayout.practiceRunnerX;
    return { ...target, lit: active ? false : target.lit };
  });
  const focus = stage === 'practice' ? createMagic() : clearCasting(world);
  return {
    ...world, stage, enteredTick: tick, player: actor(start),
    father: actor(duel ? sparFather : tutorialLayout.father, FATHER_HEALTH),
    mother: actor(magic ? magicMother : tutorialLayout.mother),
    targets: practiceTargets, magic: focus, combat: createCombat(tick),
    defeated: false, progress: 0, blocks: 0, feedback: '',
  };
}

function mentor(world: TutorialState) {
  return world.lesson === 'sword' ? world.father : world.mother;
}

export function canTalk(world: TutorialState) {
  return world.stage === 'approach' && distance(world.player, mentor(world)) <= 1.52
    && clearYardSight(world.player, mentor(world));
}

function atRest(world: TutorialState) {
  return (world.stage === 'focus' || (world.stage === 'practice' && world.lesson === 'magic'))
    && distance(world.player, world.targets.rest) <= .94;
}

export function tutorialPrompt(world: TutorialState) {
  if (atRest(world)) return 'Restore Focus';
  if (canTalk(world)) return world.lesson === 'sword' ? 'Talk to Dad' : 'Talk to Mom';
  return null;
}

export function interactTutorial(world: TutorialState): TutorialState {
  if (atRest(world)) {
    const refilled = refillFocus(world);
    return world.stage === 'focus' ? { ...refilled, progress: 1 } : refilled;
  }
  if (!canTalk(world)) return world;
  const player = { ...world.player, moving: false, running: false, yaw: direction(world.player, mentor(world)) };
  const id = world.lesson === 'sword' ? 'father' : 'mother';
  const speaker = { ...world[id], yaw: direction(world[id], player), moving: false };
  return { ...world, player, [id]: speaker, stage: 'dialogue', enteredTick: world.tick, feedback: '' };
}

export function leaveTutorial(world: TutorialState): TutorialState {
  return world.stage === 'dialogue' ? { ...world, stage: 'approach', enteredTick: world.tick } : world;
}

export function advanceTutorial(world: TutorialState): TutorialState {
  if (world.stage === 'dialogue') return drill(world, world.lesson === 'sword' ? 'strike' : 'ember');
  if (world.stage === 'debrief' || world.stage === 'practice') {
    return { ...world, stage: 'complete', enteredTick: world.tick, player: { ...world.player, moving: false, running: false },
      father: { ...world.father, moving: false }, combat: createCombat(world.tick), magic: clearCasting(world) };
  }
  return world;
}

export function resetTutorial(world: TutorialState): TutorialState {
  return { ...createTutorial(world.lesson), tick: world.tick, enteredTick: world.tick, nextEventId: world.nextEventId };
}

export function retryTutorial(world: TutorialState): TutorialState {
  const { stage, lesson } = world;
  const final = lesson === 'sword' ? 'spar' : 'lantern';
  if (stage === 'debrief' || stage === 'complete') return drill(world, final);
  if (stage === 'practice' || isSwordStage(stage) || isMagicStage(stage)) return drill(world, stage);
  return resetTutorial(world);
}

export function practiceTutorial(world: TutorialState): TutorialState {
  return world.stage === 'complete' || world.stage === 'debrief' ? drill(world, 'practice') : world;
}

function debrief(world: TutorialState): TutorialState {
  const { player, father, mother, lesson, tick } = world;
  return cue({
    ...world, stage: 'debrief', enteredTick: tick, feedback: '',
    player: { ...player, yaw: direction(player, mentor(world)), moving: false, running: false },
    father: { ...father, yaw: lesson === 'sword' ? direction(father, player) : father.yaw, moving: false },
    mother: { ...mother, yaw: lesson === 'magic' ? direction(mother, player) : mother.yaw, moving: false },
    combat: createCombat(tick), magic: clearCasting(world),
  }, 'practice-success');
}

function canFinish(world: TutorialState, hitTick: number | null, delay = REACTION_TICKS) {
  return hitTick !== null && world.tick - hitTick >= delay;
}

function finishDrill(world: TutorialState): TutorialState {
  if (world.defeated) return world;
  const { stage, targets, progress, blocks, combat } = world;
  if (stage === 'strike' && progress >= 2 && canFinish(world, targets.dummy.hitTick, 18)) {
    return cue(drill(world, 'guard'), 'practice-success');
  }
  if (stage === 'guard' && blocks >= 2 && canFinish(world, combat.blockedTick, 18)) {
    return cue(drill(world, 'spar'), 'practice-success');
  }
  if (stage === 'spar' && progress >= FATHER_HEALTH && blocks > 0
    && canFinish(world, Math.max(world.father.hitTick ?? 0, combat.blockedTick ?? 0))) return debrief(world);
  if (stage === 'ember' && progress && canFinish(world, targets.receiver.hitTick, 33)) return drill(world, 'frost');
  if (stage === 'frost' && progress && canFinish(world, targets.runner.hitTick, 43)) return drill(world, 'focus');
  if (stage === 'focus' && progress) return { ...drill(world, 'lantern'), feedback: world.feedback };
  if (stage === 'lantern' && progress && canFinish(world, targets.lantern.hitTick, 35)) return debrief(world);
  return world;
}

function movePlayer(world: TutorialState, input: TutorialInput) {
  const { player, magic, combat, tick } = world;
  const hitAge = player.hitTick === null ? Infinity : tick - player.hitTick;
  const swing = combat.playerSwing;
  const swingAge = swing ? tick - swing.startedTick : Infinity;
  const cast = magic.cast;
  const castAge = cast ? tick - cast.startedTick : Infinity;
  const swinging = !!swing && tick < swing.endTick;
  const aiming = !!cast && (castAge <= getSpell(cast.id).release || cast.id === 'sunthread-beam');
  const planted = swingAge < 6 || (aiming && castAge < 10) || hitAge < 8;
  if (planted || (!input.x && !input.z)) {
    return player.moving || player.running ? { ...player, moving: false, running: false } : player;
  }
  const guarding = !!input.guard && !swinging && hitAge >= REACTION_TICKS
    && (world.stage === 'guard' || world.stage === 'spar' || (world.stage === 'practice' && world.lesson === 'sword'));
  const committed = aiming || (!!swing && tick <= swing.contactTick + 2);
  const running = !!input.run && !guarding && !committed;
  const speed = guarding || committed ? 1.9 : running ? 5.35 : 3.5;
  const stride = speed * WORLD_STEP / Math.max(1, Math.hypot(input.x, input.z));
  const moved = moveActor(world, 'player', input.x * stride, input.z * stride);
  return {
    ...moved, running: running && moved.moving,
    yaw: guarding || committed ? player.yaw : Math.atan2(input.x, input.z),
  };
}

export function stepTutorial(world: TutorialState, input: TutorialInput): TutorialState {
  if (world.stage === 'dialogue' || world.stage === 'debrief' || world.stage === 'complete') return world;
  const clocked = { ...world, tick: world.tick + 1 };
  if (world.defeated) return clocked;
  const moved = { ...clocked, player: movePlayer(clocked, input) };
  const next = input.interact ? interactTutorial(moved) : moved;
  if (isSwordStage(next.stage) || (next.stage === 'practice' && next.lesson === 'sword')) {
    return finishDrill(stepSword(next, input));
  }
  if (isMagicStage(next.stage) || (next.stage === 'practice' && next.lesson === 'magic')) {
    return finishDrill(stepSpells(next, input));
  }
  return next;
}
