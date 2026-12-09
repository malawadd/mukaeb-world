import { expect, it } from 'vitest';
import type { Point } from '../../free-roam/sim/types';
import { createSpring, springPrompt, stepSpring } from '../simulation';
import { springHeightAt } from '../terrain';
import { emptyQuestBook, questDestination } from './questBook';
import type { QuestBook } from './questTypes';

function follow(book: QuestBook, start: Point, prompt: string, cardinal = false) {
  const initial = createSpring(false, book);
  let world = { ...initial, player: { ...initial.player, ...start, y: springHeightAt(start.x, start.z) } };
  let district = '';
  for (let tick = 0; tick < 2500 && springPrompt(world) !== prompt; tick++) {
    const destination = questDestination(book, world.player)!;
    district = destination.via ?? 'Goal';
    const x = destination.x - world.player.x, z = destination.z - world.player.z;
    world = stepSpring(world, { x: cardinal && Math.abs(x) < Math.abs(z) ? 0 : x,
      z: cardinal && Math.abs(x) >= Math.abs(z) ? 0 : z,
      run: true, interact: false, attack: false, launch: false, ascend: false, descend: false });
  }
  expect(springPrompt(world), `${world.player.x.toFixed(2)},${world.player.z.toFixed(2)} via ${district}`).toBe(prompt);
  expect(world.player.ride).toBe('foot');
}

it('walks past the west planter to the freight claim and from the claim to Kamal', () => {
  const base: QuestBook = { ...emptyQuestBook(), tracked: 'manifest', progress: { manifest: 'claims' }, flags: { houseClaim: true } };
  for (const start of [{ x: -15.9, z: 43.08 }, { x: 4.4, z: 43.16 }]) follow(base, start, 'Caravan contract');
  const completed = { ...base, flags: { ...base.flags, buyerClaim: true as const } };
  follow(completed, { x: 18, z: 46 }, 'Talk to Kamal');
  follow(completed, { x: 18, z: 46 }, 'Talk to Kamal', true);
});

it('uses the opening in the terrace wall for the manifest return and Undertow entrance', () => {
  const manifest: QuestBook = { ...emptyQuestBook(), tracked: 'manifest', progress: { manifest: 'priority' },
    flags: { firstWelcome: true, houseClaim: true, buyerClaim: true } };
  expect(questDestination(manifest, { x: 5.38, z: 66.5 })?.via).toBe('Open lane beside the terrace posts');
  for (const start of [{ x: 5.38, z: 66.5 }, { x: 20.65, z: 69 }]) follow(manifest, start, 'Talk to Zahra', true);

  const undertow: QuestBook = { ...emptyQuestBook(), tracked: 'undertow', progress: { undertow: 'vault' }, flags: { vaultAccepted: true } };
  expect(questDestination(undertow, { x: 3.72, z: 67.18 })?.via).toBe('South around the stone post');
  follow(undertow, { x: 3.72, z: 67.18 }, 'Enter Undertow Vault', true);
});

it('routes both directions around the intact north rim between Safir and the gauge', () => {
  const base: QuestBook = { ...emptyQuestBook(), tracked: 'intake', progress: { intake: 'survey' },
    flags: { manifestSigned: true, intakeFlood: true } };
  follow({ ...base, flags: { ...base.flags, intakeMeasured: true } }, { x: -49.7, z: -19.7 }, 'Talk to Safir');
  follow({ ...base, flags: { ...base.flags, intakeWitness: true } }, { x: -66.6, z: -15.6 }, 'Header gauge');
});
