import { describe, expect, it } from 'vitest';
import { advanceTutorial, createTutorial, stepTutorial, tutorialLayout, tutorialPlayback,
  type TutorialInput, type TutorialState } from './index';
import { blocksSpell } from './layout';

function travel(world: TutorialState, input: TutorialInput, steps: number) {
  let state = world;
  for (let index = 0; index < steps; index++) state = stepTutorial(state, input);
  return state;
}

function at(world: TutorialState, x: number, z: number, yaw = 0): TutorialState {
  return { ...world, player: { ...world.player, x, z, yaw } };
}

describe('adult homestead movement', () => {
  it('walks across the open courtyard and runs faster for the same input time', () => {
    const opening = createTutorial('sword');
    const walk = travel(opening, { x: 0, z: 1 }, 180);
    const run = travel(opening, { x: 0, z: 1, run: true }, 180);
    expect(walk.player.x).toBe(opening.player.x);
    expect(walk.player.z - opening.player.z).toBeGreaterThan(10);
    expect(run.player.z - walk.player.z).toBeGreaterThan(5);
    expect(tutorialPlayback(run, 'player').clip.id).toBe('run');
    expect(tutorialPlayback(walk, 'player').clip.id).toBe('walk');
  });

  it('walks through the adult doorway in both directions and collides with visible masonry', () => {
    const opening = createTutorial('sword');
    const enter = travel(opening, { x: 0, z: -1, run: true }, 110);
    expect(enter.player.z).toBeLessThan(-7);
    expect(enter.player.z).toBeGreaterThan(tutorialLayout.house.minZ);
    const exit = travel(enter, { x: 0, z: 1, run: true }, 125);
    expect(exit.player.z).toBeGreaterThan(tutorialLayout.house.maxZ + .5);

    const front = travel(at(opening, 6, 3), { x: 0, z: -1, run: true }, 90);
    expect(front.player.z).toBeGreaterThan(tutorialLayout.house.maxZ);
    expect(front.player.z).toBeLessThan(tutorialLayout.house.maxZ + .50);
    const jamb = travel(at(opening, tutorialLayout.house.door.minX - .23, 3), { x: 0, z: -1 }, 90);
    expect(jamb.player.z).toBeGreaterThan(2.50);
    expect(jamb.player.z).toBeLessThan(2.57);
    expect(blocksSpell({ x: 6, y: 1.12, z: 1.5 })).toBe(true);
    expect(blocksSpell({ x: tutorialLayout.house.door.minX - .23, y: 1.12, z: 2.0 })).toBe(true);
    expect(blocksSpell({ x: 2.4, y: 1.12, z: 1.5 })).toBe(false);
  });

  it('exits through the perimeter gate and keeps the adjacent fence solid', () => {
    const opening = createTutorial('sword');
    const gate = tutorialLayout.gate;
    const inside = at(opening, gate.x, gate.z - 3);
    const through = travel(inside, { x: 0, z: 1, run: true }, 140);
    expect(through.player.z).toBeGreaterThan(28);
    const gatePost = travel(at(opening, gate.maxX + .12, gate.z - 3), { x: 0, z: 1 }, 90);
    expect(gatePost.player.z).toBeLessThan(gate.z - .69);
    expect(gatePost.player.z).toBeGreaterThan(gate.z - .78);
    const fence = travel(at(opening, gate.maxX + 1, gate.z - 3), { x: 0, z: 1, run: true }, 90);
    expect(fence.player.z).toBeLessThan(gate.z - .4);
    expect(fence.player.z).toBeGreaterThan(gate.z - .7);
    expect(blocksSpell({ x: gate.maxX + .33, y: 2.4, z: gate.z - .26 })).toBe(true);
    expect(blocksSpell({ x: gate.x, y: 2.4, z: gate.z - .26 })).toBe(false);
  });
});

describe('short movement commitments during practice', () => {
  it('lets a raised guard sidestep without changing facing or sprinting', () => {
    const { sparStart, sparFather } = tutorialLayout;
    const initial = createTutorial('sword');
    const guard = { ...at(initial, sparStart.x, sparStart.z, sparStart.yaw), stage: 'guard' as const,
      father: { ...initial.father, ...sparFather } };
    const stepped = travel(guard, { x: 0, z: 1, guard: true, run: true }, 30);
    expect(stepped.player.z - guard.player.z).toBeCloseTo(.95);
    expect(stepped.player.yaw).toBe(sparStart.yaw);
    expect(stepped.player.running).toBe(false);
    expect(tutorialPlayback(stepped, 'player').clip.id).toBe('guard-hold');
  });

  it('plants a sword attack briefly and allows movement before the animation ends', () => {
    const { strikeStart } = tutorialLayout;
    const lesson = { ...createTutorial('sword'), stage: 'dialogue' as const };
    const strike = advanceTutorial(at(lesson, strikeStart.x, strikeStart.z));
    const swing = stepTutorial(strike, { x: 0, z: 0, attack: true });
    const planted = travel(swing, { x: 1, z: 0, run: true }, 5);
    expect(planted.player.x).toBe(swing.player.x);
    const moving = travel(planted, { x: 1, z: 0, run: true }, 7);
    expect(moving.player.x).toBeGreaterThan(swing.player.x + .15);
    expect(moving.combat.playerSwing).not.toBeNull();
    expect(moving.progress).toBe(1);
  });

  it('allows an aimed casting sidestep and releases from the updated actor position', () => {
    const { magicStart } = tutorialLayout;
    const lesson = { ...createTutorial('magic'), stage: 'dialogue' as const };
    const ember = advanceTutorial(at(lesson, magicStart.x, magicStart.z));
    const cast = stepTutorial(ember, { x: 0, z: 0, cast: true });
    const braced = travel(cast, { x: 1, z: 0, run: true }, 9);
    expect(braced.player.x).toBe(ember.player.x);
    const release = travel(braced, { x: 1, z: 0, run: true }, 14);
    const shot = release.events.find(({ cue }) => cue === 'ember-bolt-release');
    expect(release.player.x).toBeGreaterThan(ember.player.x + .3);
    expect(shot?.at.x).toBeCloseTo(release.player.x);
    expect(release.magic.cast?.yaw).toBe(ember.player.yaw);
  });
});
