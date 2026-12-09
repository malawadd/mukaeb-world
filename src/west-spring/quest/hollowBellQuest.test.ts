import { expect, it } from 'vitest';
import type { RoamInput } from '../../free-roam/sim/types';
import { instanceWork, marshWorkOrder } from '../instanceWork';
import { chooseSpring, createSpring, resumeSpring, returnFromVault, springPrompt, stepSpring, type SpringWorld } from '../simulation';
import { springHeightAt } from '../terrain';
import { emptyQuestBook, questDecision, questDestination } from './questBook';

const idle: RoamInput = { x: 0, z: 0, run: false, interact: false, attack: false, launch: false, ascend: false, descend: false };
function approach(world: SpringWorld, prompt: string) {
  for (let i = 0; i < 1100 && springPrompt(world) !== prompt; i++) {
    const aim = questDestination(world.book, world.player);
    expect(aim).toBeDefined();
    world = stepSpring(world, { ...idle, x: aim!.x - world.player.x, z: aim!.z - world.player.z });
  }
  expect(springPrompt(world), `${world.player.x.toFixed(2)}, ${world.player.z.toFixed(2)}`).toBe(prompt);
  return world;
}

it.each([['nursery', 'public', 'Nahla', 'evening flower beds', 41], ['growers', 'trade', 'Omar', 'paired seed jars', 46]] as const)(
  'walks from the First Draw to the violet gate, then pays the %s proof once', (supply, decision, worker, output, marks) => {
    const book = { ...emptyQuestBook(), tracked: 'hollow-bell', flags: { firstDrawCommissioned: true as const, marshResolved: true as const,
      [supply === 'nursery' ? 'marshNursery' : 'marshGrowers']: true as const } };
    const initial = createSpring(false, book), x = 96.48, z = .55;
    let world = approach({ ...initial, player: { ...initial.player, x, z, y: springHeightAt(x, z) } }, 'Talk to Talya');
    world = chooseSpring(stepSpring(world, { ...idle, interact: true }), 'quest:join');
    world = approach(world, 'Enter Hollow Bell Grotto');
    world = stepSpring(world, { ...idle, interact: true });
    expect(world.inVault).toBe('hollow-bell');
    expect(returnFromVault(world, true).book.flags.hollowCleared).toBeUndefined();
    const waiting = { ...world.book, hollowCheckpoint: { phase: 'pair' as const, route: 'west' as const } };
    expect(springPrompt(resumeSpring(waiting))).toBe('Enter Hollow Bell Grotto');
    const proved = { ...world, book: { ...world.book, hollowCheckpoint: { phase: 'clear' as const, route: 'west' as const, pair: 'east' as const,
      outcome: supply } } };
    world = approach(returnFromVault(proved, true), 'Talk to Talya');
    const talking = stepSpring(world, { ...idle, interact: true });
    const unproved = { ...talking.book, hollowCheckpoint: undefined };
    expect(questDecision(unproved, talking.questEncounter!, decision, talking.tick).book.marks).toBe(0);
    const finished = chooseSpring(talking, `quest:${decision}`);
    const context = talking.questEncounter!;
    expect(finished.book).toMatchObject({ marks, flags: { hollowResolved: true }, progress: { 'hollow-bell': 'done' } });
    expect(questDecision(finished.book, context, decision, finished.tick + 1).book).toBe(finished.book);
    expect(instanceWork(finished.tick, undefined, undefined, undefined, marshWorkOrder(finished.book))
      .find(item => item.job.name === worker)?.job.output).toBe(output);
  });
