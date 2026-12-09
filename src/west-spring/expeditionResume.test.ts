import { expect, it } from 'vitest';
import { emptyQuestBook } from './quest/questBook';
import type { QuestBook } from './quest/questTypes';
import { canLandAt, resumeSpring, springPrompt, springSpawn } from './simulation';

const cases = [
  ['ashglass', { kilnAccepted: true }, { ashglassCheckpoint: { west: 1, east: 0, north: 0, pockets: 0 } }, 'Enter Ashglass Kiln'],
  ['orchard-below', { orchardAccepted: true }, { orchardCheckpoint: { room: 'graft', dry: false, route: 'span' } }, 'Enter The Orchard Below'],
  ['lantern-spur', { lanternAccepted: true }, { lanternCheckpoint: { room: 'gallery', dry: false,
    cargo: { shipment: 'light', yard: 'bank', integrity: 100, sealSlot: 'right', strap: 80 } } }, 'Enter The Lantern Spur'],
  ['glass-loom', { loomAccepted: true }, { loomCheckpoint: { phase: 'batch', marks: { amber: true, blue: false },
    grade: null, fouls: 0, spareUsed: false } }, 'Enter The Glass Loom'],
  ['wicker-gorge', { gorgeAccepted: true }, { gorgeCheckpoint: { phase: 'crossing', surveyed: true, route: 'windward',
    rider: 'waiting', record: true, drops: 0, outcome: null } }, 'Enter Wicker Gorge'],
] as const satisfies ReadonlyArray<readonly [string, QuestBook['flags'], Partial<QuestBook>, string]>;

it.each(cases)('resumes %s on walkable ground at its existing entrance', (tracked, flags, checkpoint, prompt) => {
  const book = { ...emptyQuestBook(), ...checkpoint, tracked, flags };
  const world = resumeSpring(book);
  expect(canLandAt(world.player)).toBe(true);
  expect(world.player).not.toMatchObject(springSpawn);
  expect(springPrompt(world)).toBe(prompt);
  expect(world.book.marks).toBe(0);
});

it('keeps first-time arrivals on the public approach', () => {
  const world = resumeSpring({ ...emptyQuestBook(), tracked: 'lantern-spur', flags: { lanternAccepted: true } });
  expect(world.player).toMatchObject(springSpawn);
});
