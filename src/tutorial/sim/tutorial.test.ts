import { describe, expect, it } from 'vitest';
import { MAX_FOCUS, SPELLS } from '../../free-roam/sim/spells/catalog';
import {
  advanceTutorial, canTalk, createTutorial, interactTutorial, leaveTutorial, MAX_HEALTH, practiceTutorial, retryTutorial,
  stepTutorial, tutorialLayout, tutorialPlayback, tutorialPrompt,
  type TutorialInput, type TutorialLesson, type TutorialState,
} from './index';

const idle: TutorialInput = { x: 0, z: 0 };

function ticks(state: TutorialState, count: number, input: TutorialInput = idle) {
  let next = state;
  for (let index = 0; index < count; index++) next = stepTutorial(next, input);
  return next;
}

function until(state: TutorialState, ready: (state: TutorialState) => boolean, input: TutorialInput = idle, limit = 600) {
  let next = state;
  for (let index = 0; index < limit && !ready(next); index++) next = stepTutorial(next, input);
  expect(ready(next), `waiting for a state while in ${next.stage} (${next.feedback})`).toBe(true);
  return next;
}

function approach(lesson: TutorialLesson) {
  const world = createTutorial(lesson);
  if (lesson === 'sword') return until(world, canTalk, { x: 0, z: 1 });
  const porch = until(world, ({ player }) => player.z >= 5, { x: 0, z: 1 });
  const gardenPath = until(porch, ({ player }) => player.x <= -8.7, { x: -1, z: 0 });
  return until(gardenPath, canTalk, { x: 0, z: 1 });
}

function start(lesson: TutorialLesson) {
  const world = advanceTutorial(interactTutorial(approach(lesson)));
  const mark = lesson === 'sword' ? tutorialLayout.strikeStart : tutorialLayout.magicStart;
  return { ...world, player: { ...world.player, ...mark } };
}

function cleanStrike(state: TutorialState) {
  return ticks(stepTutorial(state, { ...idle, attack: true }), 25);
}

function firstGuard() {
  return until(cleanStrike(cleanStrike(start('sword'))), ({ stage }) => stage === 'guard');
}

describe('courtyard sword training', () => {
  it('opens the mentor conversation only from nearby and pauses action until explicitly started', () => {
    const spawn = createTutorial('sword');
    expect(interactTutorial(spawn)).toBe(spawn);
    expect(advanceTutorial(spawn)).toBe(spawn);
    const near = approach('sword');
    expect(tutorialPrompt(near)).toBe('Talk to Dad');
    const dialogue = stepTutorial(near, { ...idle, interact: true });
    expect(dialogue.stage).toBe('dialogue');
    expect(canTalk(dialogue)).toBe(false);
    expect(ticks(dialogue, 100, { x: 1, z: 1, cast: true, attack: true, guard: true })).toBe(dialogue);
    expect(leaveTutorial(dialogue).player).toEqual(dialogue.player);
    const strike = advanceTutorial(dialogue);
    expect(strike.stage).toBe('strike');
    expect(strike.player.x).toBe(dialogue.player.x);
    expect(strike.player.z).toBe(dialogue.player.z);
  });

  it('requires a clear path for conversations and sword contact', () => {
    const world = createTutorial('sword');
    const player = { ...world.player, x: 6, z: 2.2, yaw: Math.PI };
    const father = { ...world.father, x: 6, z: .85, yaw: 0 };
    const blocked = { ...world, player, father };
    expect(canTalk(blocked)).toBe(false);
    const spar = { ...start('sword'), ...blocked, stage: 'spar' as const };
    const struck = cleanStrike(spar);
    expect(struck.progress).toBe(0);
    expect(struck.feedback).toMatch(/obstacle/i);
  });

  it('applies one confirmed hit at the authored contact and leaves misses out of progress', () => {
    const stage = start('sword');
    const miss = ticks(stepTutorial(stage, { x: -1, z: 0, attack: true }), 12);
    expect(miss.progress).toBe(0);
    expect(miss.feedback).toMatch(/face/i);
    const far = ticks(ticks(stage, 18, { x: 1, z: 0 }), 33, { x: 0, z: -1 });
    const tooFar = ticks(stepTutorial(far, { x: -1, z: 1, attack: true }), 12);
    expect(tooFar.progress).toBe(0);
    expect(tooFar.feedback).toMatch(/closer/i);

    const swing = stepTutorial(stage, { ...idle, attack: true });
    const contactTick = swing.combat.playerSwing!.contactTick;
    const almost = ticks(swing, contactTick - swing.tick - 1);
    expect(almost.progress).toBe(0);
    const contact = stepTutorial(almost, idle);
    expect(contact.events.filter(({ cue }) => cue === 'sword-hit')).toHaveLength(1);
    expect(contact.targets.dummy.hitTick).toBe(contactTick);
    expect(tutorialPlayback(contact, 'player').at).toBe(10);
    expect(ticks(contact, 42).progress).toBe(1);
  });

  it('teaches two held frontal blocks then completes a spar with a block and three hits', () => {
    const guard = firstGuard();
    expect(guard.stage).toBe('guard');
    const spar = until(guard, (world) => world.stage === 'spar', { ...idle, guard: true });
    expect(spar.player.health).toBe(MAX_HEALTH);
    expect(spar.events.filter(({ cue }) => cue === 'shield-block')).toHaveLength(2);
    const defended = until(spar, ({ blocks }) => blocks === 1, { ...idle, guard: true });
    const debrief = until(cleanStrike(cleanStrike(cleanStrike(defended))), ({ stage }) => stage === 'debrief');
    expect(debrief.player.health).toBe(MAX_HEALTH);
    expect(debrief.father.health).toBe(0);
    expect(advanceTutorial(debrief).stage).toBe('complete');
    expect(practiceTutorial(debrief).stage).toBe('practice');
    expect(advanceTutorial(practiceTutorial(debrief)).stage).toBe('complete');
  });

  it('damages an exposed player once per strike and retries from the failed drill', () => {
    const guard = firstGuard();
    const turned = stepTutorial(guard, { x: -1, z: 0 });
    const exposed = until(turned, ({ player }) => player.health < MAX_HEALTH, { ...idle, guard: true });
    expect(exposed.blocks).toBe(0);
    expect(exposed.player.health).toBe(MAX_HEALTH - 1);
    expect(ticks(exposed, 20).player.health).toBe(exposed.player.health);
    const defeated = until(exposed, ({ defeated }) => defeated);
    expect(defeated.player.health).toBe(0);
    expect(defeated.events.filter(({ cue }) => cue === 'player-hit')).toHaveLength(MAX_HEALTH);
    const retry = retryTutorial(defeated);
    expect(retry.stage).toBe('guard');
    expect(retry.tick).toBe(defeated.tick);
    expect(retry.nextEventId).toBe(defeated.nextEventId);
    expect(retry.player.health).toBe(MAX_HEALTH);
  });
});

describe('courtyard magic training', () => {
  it('turns toward the practice target without spending Focus or advancing the drill', () => {
    const ember = start('magic');
    const misaligned = { ...ember, player: { ...ember.player, yaw: -Math.PI / 4 } };
    const aimed = stepTutorial(misaligned, { ...idle, aim: true });
    expect(aimed.player.yaw).toBeCloseTo(0);
    expect(aimed.magic.focus).toBe(ember.magic.focus);
    expect(aimed.magic.cast).toBeNull();
    expect(aimed.progress).toBe(0);
  });

  it('teaches true projectile contact, a moving Frost target, the rest stone and a second angle', () => {
    const ember = start('magic');
    const shot = stepTutorial(ember, { ...idle, cast: true });
    expect(shot.magic.focus).toBe(MAX_FOCUS - 1);
    expect(shot.progress).toBe(0);
    const ignited = until(shot, ({ targets }) => targets.receiver.lit);
    expect(ignited.events.map(({ cue }) => cue)).toContain('ember-bolt-impact');
    const frost = until(ignited, ({ stage }) => stage === 'frost');
    expect(frost.player.x).toBe(ember.player.x);
    expect(frost.player.z).toBe(ember.player.z);
    const frosted = until(stepTutorial(frost, { ...idle, cast: true, spell: 'frost-shard' }),
      ({ targets }) => targets.runner.slowUntil > 0);
    expect(frosted.targets.runner.x).not.toBe(frost.targets.runner.x);
    expect(frosted.targets.runner.slowUntil).toBeGreaterThan(frosted.tick);
    const focus = until(frosted, ({ stage }) => stage === 'focus');
    expect(focus.magic.focus).toBeLessThan(MAX_FOCUS);
    expect(interactTutorial(focus)).toBe(focus);
    const rest = until(focus, (world) => tutorialPrompt(world) === 'Restore Focus', { x: .78, z: 1 });
    const lantern = stepTutorial(rest, { ...idle, interact: true });
    expect(lantern.magic.focus).toBe(MAX_FOCUS);
    expect(lantern.stage).toBe('lantern');
    expect(lantern.events.at(-1)?.cue).toBe('restore-focus');

    const { lanternStart } = tutorialLayout;
    const aligned = { ...lantern, player: { ...lantern.player, ...lanternStart } };
    const lit = until(stepTutorial(aligned, { ...idle, spell: 'ember-bolt', cast: true }), ({ targets }) => targets.lantern.lit);
    expect(lit.targets.receiver.lit).toBe(true);
    expect(until(lit, ({ stage }) => stage === 'debrief').progress).toBe(1);
  });

  it('keeps incorrect spells and terrain-blocked casts from completing the objective', () => {
    const ember = start('magic');
    const locked = stepTutorial(ember, { ...idle, spell: 'frost-shard' });
    expect(locked.magic.selected).toBe('ember-bolt');
    const frost = until(stepTutorial(ember, { ...idle, cast: true }), ({ stage }) => stage === 'frost');
    const wrong = stepTutorial(frost, { ...idle, spell: 'ember-bolt', cast: true });
    const hit = until(wrong, ({ targets }) => targets.runner.hitTick !== null);
    expect(hit.stage).toBe('frost');
    expect(hit.targets.runner.slowUntil).toBe(0);
    expect(hit.progress).toBe(0);
    const facingWall = { ...ember, player: { ...ember.player, x: -1.5, z: 4.8, yaw: Math.PI } };
    const stopped = until(stepTutorial(facingWall, { ...idle, cast: true }), ({ feedback }) => /obstacle/.test(feedback));
    expect(stopped.targets.receiver.lit).toBe(false);
    expect(stopped.magic.projectiles).toHaveLength(0);
  });

  it.each(SPELLS.map(({ id, cost }) => [id, cost] as const))('uses the real %s cost and release in free practice', (id, cost) => {
    const world = practiceTutorial({ ...createTutorial('magic'), stage: 'complete' });
    const cast = stepTutorial(world, { ...idle, spell: id, cast: true });
    expect(cast.magic.focus).toBe(MAX_FOCUS - cost);
    const released = until(cast, ({ events }) => events.some(({ cue }) => cue === `${id}-release`), idle, 120);
    expect(released.magic.effects.length).toBeGreaterThan(0);
  });

  it('lobs Clay Orb over the sandbags to the far target', () => {
    const world = practiceTutorial({ ...createTutorial('magic'), stage: 'complete' });
    const player = { ...world.player, ...tutorialLayout.lobStart };
    const cast = stepTutorial({ ...world, player }, { ...idle, spell: 'clay-orb', cast: true });
    const contact = until(cast, ({ targets }) => targets.lob.hitTick !== null, idle, 100);
    const impact = contact.magic.effects.find(({ kind }) => kind === 'impact');
    expect(impact?.id).toBe('clay-orb');
    expect(impact?.at.x).toBeGreaterThan(-3.75);
  });
});
