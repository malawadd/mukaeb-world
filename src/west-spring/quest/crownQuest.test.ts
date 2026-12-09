import { expect, it } from 'vitest';
import type { Point, RoamInput } from '../../free-roam/sim/types';
import { crownAftermath } from '../dungeon/crownHubArt';
import { crownDesk } from './crownQuest';
import { advanceCrownCheckpoint, readCrownCheckpoint } from './crownCheckpoint';
import { emptyQuestBook, questDestination } from './questBook';
import { chooseSpring, createSpring, resumeSpring, returnFromVault, springPrompt, stepSpring, type SpringWorld } from '../simulation';
import { springHeightAt } from '../terrain';

const neutral: RoamInput = { x: 0, z: 0, run: false, interact: false, launch: false, ascend: false, descend: false, attack: false };

function walkTo(world: SpringWorld, prompt: string) {
  for (let tick = 0; tick < 3200 && springPrompt(world) !== prompt; tick++) {
    const goal = questDestination(world.book, world.player)!;
    world = stepSpring(world, { ...neutral, x: goal.x - world.player.x, z: goal.z - world.player.z, run: true });
  }
  expect(springPrompt(world), `near ${world.player.x.toFixed(2)}, ${world.player.z.toFixed(2)}`).toBe(prompt);
  return world;
}

function at(world: SpringWorld, origin: Point) {
  return { ...world, player: { ...world.player, ...origin, y: springHeightAt(origin.x, origin.z) } };
}

const solved = (route: 'public' | 'service') => readCrownCheckpoint({ solved: 3, outcome: route, records: [
  { route, lane: 'low', catches: 1, echo: false, dispatchSupport: true },
  { route, lane: 'middle', catches: 1, echo: true, dispatchSupport: true },
  { route, lane: 'high', catches: 2, echo: false, dispatchSupport: true },
] })!;

it.each([
  { origin: { x: 78, z: 14 }, branch: 'public', pay: 42 },
  { origin: { x: 104, z: 23.5 }, branch: 'service', pay: 46 },
  { origin: { x: 0, z: 73.5 }, branch: 'public', pay: 42 },
] as const)('opens the physical approach and issues one $branch allocation at Salma', ({ origin, branch, pay }) => {
  const book = { ...emptyQuestBook(), tracked: 'silt-crown', flags: { gorgeResolved: true as const } };
  const world = walkTo(at(createSpring(false, book), origin), 'Talk to Salma');
  const local = stepSpring(world, { ...neutral, interact: true });
  const accepted = chooseSpring(local, 'quest:join');
  const entry = walkTo(accepted, 'Enter Silt Crown Spillhouse');
  const indoor = stepSpring(entry, { ...neutral, interact: true });
  expect(indoor.inVault).toBe('silt-crown');
  expect(returnFromVault(indoor, true).book.flags.crownCleared).toBeUndefined();
  const returned = returnFromVault({ ...indoor, book: { ...indoor.book, crownCheckpoint: solved(branch) } }, true);
  expect(returned.book.progress['silt-crown']).toBe(branch);
  const desk = walkTo(returned, 'Talk to Salma');
  const choice = stepSpring(desk, { ...neutral, interact: true });
  const receipt = chooseSpring(choice, 'quest:publish');
  expect(receipt.book).toMatchObject({ marks: pay, flags: { crownResolved: true }, progress: { 'silt-crown': 'done' } });
  expect(chooseSpring(receipt, 'quest:publish').book).toBe(receipt.book);
  expect(crownAftermath(receipt.book, 180, false).map(group => group.id)).toEqual([`crown-live-${branch}-allocation`]);
});

it('locks prior proof records and derives the clear from the final physical outlet', () => {
  const publicProof = solved('public');
  const partial = readCrownCheckpoint({ solved: 1, records: publicProof.records.slice(0, 1), outcome: null })!;
  expect(advanceCrownCheckpoint(partial, publicProof)).toEqual(publicProof);
  expect(advanceCrownCheckpoint(partial, solved('service'))).toBe(partial);
  expect(advanceCrownCheckpoint(publicProof, partial)).toBe(publicProof);
  expect(readCrownCheckpoint({ ...publicProof, outcome: 'service' })).toBeUndefined();
  expect(readCrownCheckpoint({ ...publicProof, records: publicProof.records.slice(0, 2) })).toBeUndefined();
  const locked = at(createSpring(), crownDesk);
  expect(springPrompt(locked)).not.toBe('Talk to Salma');
});

it('stores an immutable cable catch only with a proved reversing sweep', () => {
  const publicProof = solved('public');
  const records = publicProof.records.map((record, index) => index === 1 ? { ...record, cableCatch: true } : record);
  const second = readCrownCheckpoint({ solved: 2, records: records.slice(0, 2), outcome: null })!;
  const final = readCrownCheckpoint({ ...publicProof, records })!;
  expect(second.records[1].cableCatch).toBe(true);
  expect(advanceCrownCheckpoint(second, final)).toEqual(final);
  expect(advanceCrownCheckpoint(second, publicProof)).toBe(second);
  expect(readCrownCheckpoint({ ...publicProof, records: records.map((record, index) => index === 1 ? { ...record, echo: false } : record) })).toBeUndefined();
  expect(readCrownCheckpoint({ ...publicProof, records: records.map((record, index) => index === 0 ? { ...record, cableCatch: true } : record) })).toBeUndefined();
});

it('returns a mid-commission reload to the clear landing outside the expedition', () => {
  const proof = solved('public');
  const checkpoint = readCrownCheckpoint({ solved: 1, records: proof.records.slice(0, 1), outcome: null })!;
  const pending: ReturnType<typeof emptyQuestBook> = { ...emptyQuestBook(), tracked: 'silt-crown',
    flags: { gorgeResolved: true, crownAccepted: true }, progress: { 'silt-crown': 'spillhouse' }, crownCheckpoint: checkpoint };
  expect(springPrompt(resumeSpring(pending))).toBe('Enter Silt Crown Spillhouse');
  expect(springPrompt(resumeSpring({ ...pending, progress: { 'silt-crown': 'public' }, crownCheckpoint: proof,
    flags: { ...pending.flags, crownCleared: true } }))).toBe('Talk to Salma');
});
