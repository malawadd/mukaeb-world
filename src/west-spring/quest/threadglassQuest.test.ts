import { expect, it } from 'vitest';
import type { RoamInput } from '../../free-roam/sim/types';
import { archiveWorkOrder, instanceWork } from '../instanceWork';
import { chooseSpring, createSpring, resumeSpring, returnFromVault, springPrompt, stepSpring, type SpringWorld } from '../simulation';
import { springHeightAt } from '../terrain';
import { emptyQuestBook, questDecision, questDestination } from './questBook';
import { threadglassKeeper } from './threadglassQuest';

const idle: RoamInput = { x: 0, z: 0, run: false, interact: false, attack: false, launch: false, ascend: false, descend: false };

function approach(initial: SpringWorld, prompt: string, cardinal = false) {
  let world = initial;
  let via = '';
  for (let i = 0; i < 1400 && springPrompt(world) !== prompt; i++) {
    const next = questDestination(world.book, world.player)!;
    via = next.via ?? 'destination';
    const dx = next.x - world.player.x, dz = next.z - world.player.z, across = Math.abs(dx) > Math.abs(dz);
    world = stepSpring(world, { ...idle, x: !cardinal || across ? dx : 0, z: !cardinal || !across ? dz : 0 });
  }
  expect(springPrompt(world), `${world.player.x.toFixed(2)}, ${world.player.z.toFixed(2)} via ${via}`).toBe(prompt);
  return world;
}

it.each([['public', 'hollowGarden', 'threadglassPublic', 49], ['market', 'hollowTrade', 'threadglassMarket', 52]] as const)(
  'reaches the imprint shop from the last expedition, saves the folio, and issues the %s receipt once', (option, source, outcome, reward) => {
    const book = { ...emptyQuestBook(), marks: 482, tracked: 'threadglass-archive', flags: { hollowResolved: true as const,
      hollowAccepted: true as const, hollowCleared: true as const, marshAccepted: true as const, marshCleared: true as const,
      [source]: true as const } };
    const resumed = resumeSpring(book);
    expect(springPrompt(resumed)).toBe('Talk to Suri');
    const priorSpawn = { ...resumed.player, x: threadglassKeeper.x, z: threadglassKeeper.z + .65 };
    expect(springPrompt({ ...resumed, player: { ...priorSpawn, y: springHeightAt(priorSpawn.x, priorSpawn.z) } })).toBe('Talk to Suri');
    const initial = createSpring(false, book), x = 105.32, z = 2.75;
    let world = approach({ ...initial, player: { ...initial.player, x, z, y: springHeightAt(x, z) } }, 'Talk to Suri', true);
    world = chooseSpring(stepSpring(world, { ...idle, interact: true }), 'quest:join');
    expect(world.book.flags.threadglassAccepted).toBe(true);
    expect(springPrompt(resumeSpring(world.book))).toBe('Enter Threadglass Archive');
    world = approach(world, 'Enter Threadglass Archive', true);
    world = stepSpring(world, { ...idle, interact: true });
    expect(world.inVault).toBe('threadglass-archive');
    expect(returnFromVault(world, true).book.flags.threadglassCleared).toBeUndefined();
    const proof = { ...world, book: { ...world.book, threadglassCheckpoint: { phase: 'clear' as const, beat: 3 as const } } };
    world = approach(returnFromVault(proof, true), 'Talk to Suri', true);
    const talking = stepSpring(world, { ...idle, interact: true });
    const stale = { ...talking.book, threadglassCheckpoint: undefined };
    expect(questDecision(stale, talking.questEncounter!, option, talking.tick).book.marks).toBe(482);
    const signed = chooseSpring(talking, `quest:${option}`);
    expect(signed.book).toMatchObject({ marks: 482 + reward, flags: { [outcome]: true }, progress: { 'threadglass-archive': 'done' } });
    expect(signed.book.threadglassCheckpoint).toBeUndefined();
    expect(questDecision(signed.book, talking.questEncounter!, option, talking.tick + 1).book.marks).toBe(482 + reward);
    const worker = option === 'public' ? 'Kamal' : 'Salah';
    const roster = instanceWork(signed.tick + 1800, undefined, undefined, undefined, undefined, archiveWorkOrder(signed.book));
    expect(roster.find(entry => entry.job.name === worker)).toMatchObject({
      job: { output: option === 'public' ? 'public draw plates' : 'verified jar measures' },
    });
  });
