import { expect, it } from 'vitest';
import type { RoamInput } from '../../free-roam/sim/types';
import { chooseSpring, createSpring, returnFromVault, springPrompt, stepSpring, type SpringWorld } from '../simulation';
import { springHeightAt } from '../terrain';
import { advanceLoomCheckpoint, readLoomCheckpoint } from './loomCheckpoint';
import { loomPortal } from './loomQuest';
import { emptyQuestBook, questDestination } from './questBook';

const idle: RoamInput = { x: 0, z: 0, run: false, interact: false, launch: false, ascend: false, descend: false, attack: false, cast: false };
function walkToPrompt(start: SpringWorld, prompt: string, cardinal = false) {
  let world = start;
  for (let tick = 0; tick < 3200 && springPrompt(world) !== prompt; tick++) {
    const next = questDestination(world.book, world.player)!;
    const dx = next.x - world.player.x, dz = next.z - world.player.z;
    const eastWest = Math.abs(dx) >= Math.abs(dz);
    world = stepSpring(world, { ...idle, x: !cardinal || eastWest ? dx : 0, z: !cardinal || !eastWest ? dz : 0, run: true });
  }
  expect(springPrompt(world), `at ${world.player.x.toFixed(2)}, ${world.player.z.toFixed(2)}`).toBe(prompt);
  return world;
}

it.each([{ x: 0, z: 73.5 }, { x: 17.6, z: 46.75 }])('guides a visitor to and from the kiln start %j on foot', ({ x, z }) => {
  const book = { ...emptyQuestBook(), tracked: 'glass-loom', flags: { lanternResolved: true as const, lanternCrew: true as const } };
  const initial = createSpring(false, book);
  let world = walkToPrompt({ ...initial, player: { ...initial.player, x, y: springHeightAt(x, z), z } }, 'Talk to Razan');
  world = chooseSpring(stepSpring(world, { ...idle, interact: true }), 'quest:join');
  world = walkToPrompt(world, 'Enter The Glass Loom');
  world = stepSpring(world, { ...idle, interact: true });
  expect(world.inVault).toBe('glass-loom');
  const receipt = readLoomCheckpoint({ phase: 'clear', marks: { amber: true, blue: false }, grade: 'repair', fouls: 2 })!;
  world = returnFromVault({ ...world, book: { ...world.book, loomCheckpoint: receipt } }, true);
  expect(world.book.progress['glass-loom']).toBe('repair');
  world = walkToPrompt(world, 'Talk to Razan');
  world = chooseSpring(stepSpring(world, { ...idle, interact: true }), 'quest:repair');
  expect(world.book).toMatchObject({ marks: 21, flags: { loomCleared: true, loomRepair: true, loomResolved: true } });
});

it.each([{ x: 38.1, z: 36.65 }, { x: 39.34, z: 35.94 }, { x: 50.43, z: 26.5 }])('routes cardinal walking past the obstacles from %j', ({ x, z }) => {
  const book = { ...emptyQuestBook(), tracked: 'glass-loom', flags: { lanternResolved: true as const, orchardAccepted: true as const,
    orchardCleared: true as const, orchardResolved: true as const } };
  const initial = createSpring(false, book);
  walkToPrompt({ ...initial, player: { ...initial.player, x, z, y: springHeightAt(x, z) } }, 'Talk to Razan', true);
});

it('only restores producible receipts and keeps the highest completed step', () => {
  const batch = readLoomCheckpoint({ phase: 'batch', marks: { amber: true, blue: false }, fouls: 1, grade: null })!;
  const lift = readLoomCheckpoint({ phase: 'lift', marks: { amber: false, blue: false }, fouls: 0, grade: null })!;
  expect(batch?.phase).toBe('batch');
  expect(readLoomCheckpoint({ ...batch, phase: 'clear', grade: 'paired' })).toBeUndefined();
  expect(advanceLoomCheckpoint(batch, lift)).toBe(batch);
  expect(advanceLoomCheckpoint(lift, batch)).toBe(batch);
});

it('shows the safe turn on the actual landing after sealing the lot', () => {
  const book = { ...emptyQuestBook(), tracked: 'glass-loom', progress: { 'glass-loom': 'export' },
    flags: { lanternResolved: true as const, loomAccepted: true as const, loomCleared: true as const } };
  const initial = createSpring(false, book);
  const world = { ...initial, player: { ...initial.player, ...loomPortal, y: springHeightAt(loomPortal.x, loomPortal.z) } };
  expect(questDestination(book, world.player)?.via).toBe('West along the stair landing');
  walkToPrompt(world, 'Talk to Razan');
});
