import { describe, expect, it, vi } from 'vitest';
import type { RoamInput } from '../../free-roam/sim/types';
import { withMothglassCheckpoint } from '../lateExpeditionCheckpoints';
import { chooseSpring, createSpring, resumeSpring, returnFromVault, springPrompt, stepSpring, type SpringWorld } from '../simulation';
import { springHeightAt } from '../terrain';
import { commonDrawKeeper } from './commonDrawQuest';
import { mothglassKeeper, mothglassMouth, mothglassPortal } from './mothglassQuest';
import { mothglassProduction } from './mothglassProduction';
import { emptyQuestBook, questDestination } from './questBook';
import { restoreQuestBook } from './questSave';

const idle: RoamInput = { x: 0, z: 0, run: false, interact: false, attack: false, cast: false, launch: false, ascend: false, descend: false };
const starter = { ...emptyQuestBook(), flags: { commonDrawResolved: true as const, commonDrawRefill: true as const },
  progress: { 'common-draw': 'done' }, tracked: 'mothglass-house', marks: 404 };

function follow(world: SpringWorld, label: string) {
  for (let frame = 0; frame < 1200 && springPrompt(world) !== label; frame++) {
    const to = questDestination(world.book, world.player)!;
    world = stepSpring(world, { ...idle, x: to.x - world.player.x, z: to.z - world.player.z, run: true });
  }
  expect(springPrompt(world), `${world.player.x}, ${world.player.z}`).toBe(label);
  return world;
}

describe('The Night Harvest in West Spring', () => {
  it('advances a charter completion save to a real garden and resumes an accepted order near its walkable mouth', () => {
    const raw = JSON.stringify({ ...starter, tracked: 'common-draw' });
    vi.stubGlobal('localStorage', { getItem: () => raw });
    try {
      const migrated = restoreQuestBook('test');
      expect(migrated).toMatchObject({ tracked: 'mothglass-house', marks: 404, progress: { 'common-draw': 'done' } });
      const atKeeper = resumeSpring(migrated);
      expect(springPrompt(atKeeper)).toBe('Talk to Laleh');
      expect(Math.hypot(atKeeper.player.x - mothglassKeeper.x, atKeeper.player.z - mothglassKeeper.z)).toBeLessThan(2);
      const ordered = chooseSpring(stepSpring(atKeeper, { ...idle, interact: true }), 'quest:join');
      expect(ordered.book.flags.mothglassAccepted).toBe(true);
      const resumed = resumeSpring(ordered.book);
      expect(resumed.player).toMatchObject(mothglassMouth);
      expect(springPrompt(resumed)).toBe('Enter Mothglass House');
    } finally { vi.unstubAllGlobals(); }
  });

  it.each([['west', 'dye', 'mothglassDyed', 460], ['east', 'orchard', 'mothglassOrchard', 468]] as const)(
    'reaches Laleh and files only the actual %s tray receipt once', (site, action, flag, marks) => {
      const start = createSpring(false, starter);
      const nadira = { x: commonDrawKeeper.x, z: commonDrawKeeper.z + .98 };
      let world = follow({ ...start, player: { ...start.player, ...nadira, y: springHeightAt(nadira.x, nadira.z) } }, 'Talk to Laleh');
      world = chooseSpring(stepSpring(world, { ...idle, interact: true }), 'quest:join');
      world = follow(world, 'Enter Mothglass House');
      expect(Math.hypot(world.player.x - mothglassPortal.x, world.player.z - mothglassPortal.z)).toBeLessThan(2.71);
      world = stepSpring(world, { ...idle, interact: true });
      expect(world.inVault).toBe('mothglass-house');
      expect(returnFromVault(world, true).book.flags.mothglassCleared).toBeUndefined();
      const bloomed = site === 'west' ? ['nursery-west', 'nursery-east', 'west-near', 'west-far'] as const :
        ['nursery-west', 'nursery-east', 'west-near', 'east-near', 'west-far', 'east-far'] as const;
      world = returnFromVault(withMothglassCheckpoint(world, { phase: 'clear', bloomed, site }), true);
      expect(world.book.progress['mothglass-house']).toBe(action);
      world = follow(world, 'Talk to Laleh');
      world = stepSpring(world, { ...idle, interact: true });
      const signed = chooseSpring(world, `quest:${action}`);
      expect(signed.book).toMatchObject({ marks, flags: { [flag]: true }, progress: { 'mothglass-house': 'done' } });
      expect(mothglassProduction(signed.book, signed.tick)).toMatchObject({ dyers: site === 'west', completed: 0 });
      expect(mothglassProduction(signed.book, signed.tick + 270)).toMatchObject({ completed: 1 });
      expect(mothglassProduction(signed.book, signed.tick + 1600)).toMatchObject({ completed: 3 });
      expect(chooseSpring(signed, `quest:${action}`).book).toBe(signed.book);
    });
});
