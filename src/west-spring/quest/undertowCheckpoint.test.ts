import { expect, it } from 'vitest';
import { bossActionRead, bossBaitPad, createBoss } from '../dungeon/boss';
import { vaultScenery } from '../dungeon/vaultArt';
import { createVault } from '../dungeon/vaultSimulation';
import { resumeSpring, springPrompt } from '../simulation';
import { emptyQuestBook, questNode } from './questBook';
import { undertow } from './undertowQuest';
import { advanceUndertowCheckpoint, readUndertowCheckpoint, undertowCheckpoint } from './undertowCheckpoint';

it('resumes cleared pumps, the chosen bank and broken coils without restoring a transient charge', () => {
  const roundOne = readUndertowCheckpoint({ room: 'water', latch: true, cuts: 0, bank: null, coils: 0, conductor: 0, dry: false })!;
  const dryBank = readUndertowCheckpoint({ ...roundOne, room: 'animal', cuts: 2, bank: 'east' })!;
  const court = readUndertowCheckpoint({ ...dryBank, room: 'boss', bank: null, coils: 2, conductor: 3 })!;
  expect(createVault(false, roundOne).rooms.water).toMatchObject({ round: 1, leftFill: 31, rightFill: 31, inlet: 0 });
  const revived = createVault(false, dryBank);
  expect(revived.rooms.animal).toMatchObject({ stage: 2, pup: { behavior: 'sheltered', x: 8, z: -5 } });
  expect(vaultScenery('animal').blocked(revived.player, .39, 2.66)).toBe(false);
  const encounter = createVault(true, court);
  expect(encounter).toMatchObject({ dry: false, room: 'boss', boss: { stage: 2, conductor: 3, phase: 'idle' } });
  expect(undertowCheckpoint(encounter)).toEqual(court);
  expect(advanceUndertowCheckpoint(court, roundOne)).toBe(court);
  expect(springPrompt(resumeSpring({ ...emptyQuestBook(), tracked: 'undertow', flags: { vaultAccepted: true },
    progress: { undertow: 'vault' }, undertowCheckpoint: court }))).toBe('Enter Undertow Vault');
  const cleared = { ...emptyQuestBook(), flags: { vaultAccepted: true as const, vaultCleared: true as const }, progress: { undertow: 'vault' } };
  expect(questNode(cleared, undertow).objective).toMatch(/Bring the intake key to Hafsa/);
});

it('gives the east charge a real standing pad and reads facing and reach from the actual coil', () => {
  const state = createBoss({ x: 0, z: 0 }, 3), pad = bossBaitPad(state);
  expect(pad).toMatchObject({ x: 9.35 });
  expect(vaultScenery('boss').blocked({ ...pad, y: 0 }, .39, 2.66)).toBe(false);
  expect(vaultScenery('boss').art.find(item => item.id === 'vault-side-1')?.cutaway?.width).toBeGreaterThan(9);
  expect(bossActionRead({ ...state, phase: 'windup', target: { x: 11.55, z: .3 } }, pad)).toMatch(/Charge lined up/);
  const coil = { ...state, phase: 'exposed' as const, x: 7, z: 0 };
  expect(bossActionRead(coil, { x: 10, z: 0, yaw: -Math.PI / 2 })).toMatch(/In reach/);
  expect(bossActionRead(coil, { x: 10, z: 0, yaw: Math.PI / 2 })).toMatch(/Face the coil/);
  expect(bossActionRead(coil, { x: 10.5, z: 0 })).toMatch(/Step inside/);
});
