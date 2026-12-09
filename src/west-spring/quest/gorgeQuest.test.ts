import { expect, it } from 'vitest';
import type { RoamInput } from '../../free-roam/sim/types';
import { gorgeDispatchArt } from '../dungeon/gorgeHubArt';
import { chooseSpring, createSpring, returnFromVault, springPrompt, stepSpring, type SpringWorld } from '../simulation';
import { springHeightAt } from '../terrain';
import { advanceGorgeCheckpoint, readGorgeCheckpoint } from './gorgeCheckpoint';
import { emptyQuestBook, questDestination } from './questBook';

const neutral: RoamInput = { x: 0, z: 0, run: false, interact: false, launch: false, ascend: false, descend: false, attack: false, cast: false };

function guideTo(start: SpringWorld, prompt: string) {
  let world = start;
  for (let tick = 0; tick < 2900 && springPrompt(world) !== prompt; tick++) {
    const goal = questDestination(world.book, world.player)!;
    world = stepSpring(world, { ...neutral, x: goal.x - world.player.x, z: goal.z - world.player.z, run: true });
  }
  expect(springPrompt(world), `${world.player.x.toFixed(2)}, ${world.player.z.toFixed(2)}`).toBe(prompt);
  return world;
}

it.each([
  { origin: { x: 0, z: 73.5 }, route: 'windward', outcome: 'refuge', choice: 'supply', kit: 'loomRepair', marks: 32 },
  { origin: { x: 97, z: 42 }, route: 'saddle', outcome: 'express', choice: 'dispatch', kit: 'loomPaired', marks: 38 },
  { origin: { x: 38.45, z: 35.4 }, route: 'saddle', outcome: 'express', choice: 'dispatch', kit: 'loomPaired', marks: 38 },
  { origin: { x: 97, z: 42 }, route: 'saddle', outcome: 'cable', choice: 'haul', kit: 'loomRepair', marks: 35 },
] as const)('follows the public approach and issues only the proved $outcome service', ({ origin, route, outcome, choice, kit, marks }) => {
  const book = { ...emptyQuestBook(), flags: { loomResolved: true as const, [kit]: true as const }, tracked: 'wicker-gorge' };
  const world = createSpring(false, book);
  let outing = guideTo({ ...world, player: { ...world.player, ...origin, y: springHeightAt(origin.x, origin.z) } }, 'Talk to Suhail');
  outing = chooseSpring(stepSpring(outing, { ...neutral, interact: true }), 'quest:join');
  outing = guideTo(outing, 'Enter Wicker Gorge');
  outing = stepSpring(outing, { ...neutral, interact: true });
  expect(outing.inVault).toBe('wicker-gorge');
  expect(returnFromVault(outing, true).book.flags.gorgeCleared).toBeUndefined();
  const issued = readGorgeCheckpoint({ surveyed: true, phase: 'clear', rider: 'home', route, record: true, drops: 0, outcome,
    ...(outcome === 'cable' ? { rigProved: true, recordAtDesk: true } : {}) })!;
  const returned = returnFromVault({ ...outing, book: { ...outing.book, gorgeCheckpoint: issued } }, true);
  expect(returned.book.progress['wicker-gorge']).toBe(outcome);
  const su = guideTo(returned, 'Talk to Suhail');
  const talking = stepSpring(su, { ...neutral, interact: true });
  const paid = chooseSpring(talking, `quest:${choice}`);
  expect(paid.book).toMatchObject({ marks, flags: { gorgeResolved: true }, progress: { 'wicker-gorge': 'done' } });
  if (outcome === 'cable') expect(paid.book.flags).toMatchObject({ gorgeCable: true, gorgeRefuge: true });
  expect(chooseSpring(paid, `quest:${choice}`).book).toBe(paid.book);
  expect(gorgeDispatchArt(paid.book, paid.tick + 180, false).map(group => group.id)).toContain('gorge-live-dispatch');
});

it('requires real cable proof and cannot duplicate staged and received freight in the same save', () => {
  const returning = { surveyed: true, phase: 'return', rider: 'secured', route: 'saddle', record: true, drops: 0, outcome: null };
  expect(readGorgeCheckpoint({ ...returning, rigFreight: 'both', riderReceived: true, rigProved: true })).toBeUndefined();
  expect(readGorgeCheckpoint({ ...returning, rigFreight: 'record', recordAtDesk: true })).toBeUndefined();
  expect(readGorgeCheckpoint({ ...returning, phase: 'clear', rider: 'home', outcome: 'cable' })).toBeUndefined();
});

it('preserves the secured courier checkpoint and rejects any delivery while the rider is out', () => {
  const outward = { surveyed: true, phase: 'rescue', rider: 'waiting', route: 'saddle', record: false, drops: 0, outcome: null };
  const early = readGorgeCheckpoint(outward)!;
  const secured = readGorgeCheckpoint({ ...outward, phase: 'return', rider: 'secured', record: true })!;
  expect(advanceGorgeCheckpoint(early, secured)).toBe(secured);
  expect(advanceGorgeCheckpoint(secured, early)).toBe(secured);
  expect(readGorgeCheckpoint({ ...outward, phase: 'clear', outcome: 'express' })).toBeUndefined();
});
