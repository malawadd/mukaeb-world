import { expect, it } from 'vitest';
import type { RoamInput } from '../../free-roam/sim/types';
import { instanceWork, waterShareOrder } from '../instanceWork';
import { springBlocked } from '../scenery';
import { chooseSpring, createSpring, resumeSpring, returnFromVault, springPrompt, stepSpring, type SpringWorld } from '../simulation';
import { springHeightAt } from '../terrain';
import { emptyQuestBook, questDecision, questDestination } from './questBook';
import { threadglassKeeper } from './threadglassQuest';

const idle: RoamInput = { x: 0, z: 0, run: false, interact: false, attack: false, launch: false, ascend: false, descend: false };

function follow(start: SpringWorld, prompt: string) {
  let world = start, via = '';
  for (let frame = 0; frame < 1600 && springPrompt(world) !== prompt; frame++) {
    const goal = questDestination(world.book, world.player)!;
    via = goal.via ?? 'destination';
    const dx = goal.x - world.player.x, dz = goal.z - world.player.z;
    const across = Math.abs(dx) >= Math.abs(dz);
    world = stepSpring(world, { ...idle, x: across ? dx : 0, z: across ? 0 : dz, run: true });
  }
  expect(springPrompt(world), `${world.player.x.toFixed(2)}, ${world.player.z.toFixed(2)} via ${via}`).toBe(prompt);
  return world;
}

it.each([['refill', 'threadglassPublic', 'commonDrawRefill', 'Wafa', 'certified public jars'],
  ['orchard', 'threadglassMarket', 'commonDrawOrchard', 'Ilyas', 'irrigated starter beds']] as const)(
  'walks from the imprint shop, validates the ledger and starts the %s shift once', (option, charter, outcome, worker, output) => {
    const book = { ...emptyQuestBook(), marks: 342, tracked: 'common-draw', flags: { threadglassResolved: true as const,
      threadglassAccepted: true as const, threadglassCleared: true as const, [charter]: true as const } };
    expect(springPrompt(resumeSpring(book))).toBe('Talk to Nadira');
    const initial = createSpring(false, book), { x, z } = threadglassKeeper;
    const arrived = follow({ ...initial, player: { ...initial.player, x, z, y: springHeightAt(x, z) } }, 'Talk to Nadira');
    const accepted = chooseSpring(stepSpring(arrived, { ...idle, interact: true }), 'quest:join');
    expect(springPrompt(resumeSpring(accepted.book))).toBe('Enter Charter Weir');
    const atWeir = follow(accepted, 'Enter Charter Weir');
    const inside = stepSpring(atWeir, { ...idle, interact: true });
    expect(inside.inVault).toBe('common-draw');
    expect(returnFromVault(inside, true).book.flags.commonDrawCleared).toBeUndefined();
    const commonDrawCheckpoint = { phase: 'clear' as const, delivered: { cistern: 5, trough: 5, beds: 5, proof: 8 } };
    const withProof = { ...inside, book: { ...inside.book, commonDrawCheckpoint } };
    const led = follow(returnFromVault(withProof, true), 'Talk to Nadira');
    const contacted = stepSpring(led, { ...idle, interact: true });
    const stale = { ...contacted.book, commonDrawCheckpoint: undefined };
    expect(questDecision(stale, contacted.questEncounter!, option, contacted.tick).book.marks).toBe(342);
    const clean = { ...contacted.book, commonDrawCheckpoint: { ...commonDrawCheckpoint,
      delivered: { ...commonDrawCheckpoint.delivered, proof: 10 } } };
    expect(questDecision(clean, contacted.questEncounter!, option, contacted.tick).book.marks).toBe(411);
    const signed = chooseSpring(contacted, `quest:${option}`);
    expect(signed.book).toMatchObject({ marks: 404, flags: { [outcome]: true }, progress: { 'common-draw': 'done' }, commonDrawCheckpoint });
    expect(questDecision(signed.book, contacted.questEncounter!, option, signed.tick + 1).book.marks).toBe(404);
    const shift = waterShareOrder(signed.book);
    for (let elapsed = 0; elapsed < 1200; elapsed += 16) {
      const at = instanceWork(signed.tick + elapsed, undefined, undefined, undefined, undefined, undefined, shift)
        .find(entry => entry.job.name === worker)!;
      expect(at.job.output).toBe(output);
      const y = springHeightAt(at.x, at.z);
      expect(springBlocked({ x: at.x, y, z: at.z }, .37, 2.66), `${worker} at ${at.x},${at.z}`).toBe(false);
    }
  });
