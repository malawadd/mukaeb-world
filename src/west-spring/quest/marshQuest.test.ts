import { expect, it } from 'vitest';
import type { Point, RoamInput } from '../../free-roam/sim/types';
import { marshAftermath } from '../dungeon/marshHubArt';
import { instanceWork, marshWorkOrder } from '../instanceWork';
import { springBlocked } from '../scenery';
import { chooseSpring, createSpring, resumeSpring, returnFromVault, springPrompt, stepSpring, type SpringWorld } from '../simulation';
import { springHeightAt } from '../terrain';
import { advanceMarshCheckpoint, readMarshCheckpoint } from './marshCheckpoint';
import { emptyQuestBook, questDestination } from './questBook';

const idle: RoamInput = { x: 0, z: 0, run: false, interact: false, attack: false, launch: false, ascend: false, descend: false };

function follow(world: SpringWorld, prompt: string) {
  for (let elapsed = 0; elapsed < 3500 && springPrompt(world) !== prompt; elapsed++) {
    const target = questDestination(world.book, world.player)!;
    world = stepSpring(world, { ...idle, x: target.x - world.player.x, z: target.z - world.player.z, run: true });
  }
  expect(springPrompt(world), `${world.player.x.toFixed(2)}, ${world.player.z.toFixed(2)}`).toBe(prompt);
  return world;
}

function at(world: SpringWorld, origin: Point) {
  return { ...world, player: { ...world.player, ...origin, y: springHeightAt(origin.x, origin.z) } };
}

it.each([
  { branch: 'nursery', worker: 'Nahla', output: 'new reed shelters', reward: 54, origin: { x: 95.6, z: 10.9 } },
  { branch: 'growers', worker: 'Omar', output: 'feeder starter trays', reward: 58, origin: { x: 0, z: 73.5 } },
] as const)('changes the reserve and resident’s real work once after the $branch proof', ({ branch, worker, output, reward, origin }) => {
  const book = { ...emptyQuestBook(), tracked: 'first-light', flags: { crownResolved: true as const } };
  const contact = follow(at(createSpring(false, book), origin), 'Talk to Yasra');
  const accepted = chooseSpring(stepSpring(contact, { ...idle, interact: true }), 'quest:join');
  const atGate = follow(accepted, 'Enter First Light Reserve');
  const indoor = stepSpring(atGate, { ...idle, interact: true });
  expect(indoor.inVault).toBe('first-light');
  expect(returnFromVault(indoor, true).book.flags.marshCleared).toBeUndefined();
  const marshCheckpoint = readMarshCheckpoint({ solved: 3, intake: 'reed', outcome: branch });
  const relieved = returnFromVault({ ...indoor, book: { ...indoor.book, marshCheckpoint } }, true);
  const ledger = follow(relieved, 'Talk to Yasra');
  const receipt = chooseSpring(stepSpring(ledger, { ...idle, interact: true }), 'quest:sign');
  expect(receipt.book).toMatchObject({ marks: reward, flags: { marshResolved: true }, progress: { 'first-light': 'done' } });
  expect(chooseSpring(receipt, 'quest:sign').book).toBe(receipt.book);
  expect(marshAftermath(receipt.book, receipt.tick, false).map(group => group.id)).toEqual([`first-light-${branch}-open`]);
  const order = marshWorkOrder(receipt.book);
  const workerAt = (tick: number) => instanceWork(tick, undefined, undefined, undefined, order).find(actor => actor.job.name === worker)!;
  expect(workerAt(receipt.tick)).toMatchObject({ completed: 0, job: { site: 'Reed Reserve Landing', output } });
  for (let elapsed = 0; elapsed < 1500; elapsed += 8) {
    const { x, z } = workerAt(receipt.tick + elapsed);
    expect(springBlocked({ x, y: springHeightAt(x, z), z }, .37, 2.66), `${worker} at ${x.toFixed(2)}, ${z.toFixed(2)}`).toBe(false);
  }
  expect(workerAt(receipt.tick + 1500).completed).toBeGreaterThan(0);
});

it('validates each saved release, including a reload at the physical gate', () => {
  const crossed = readMarshCheckpoint({ solved: 2, intake: 'stone', outcome: null })!;
  const book = { ...emptyQuestBook(), tracked: 'first-light', flags: { crownResolved: true as const, marshAccepted: true as const },
    progress: { 'first-light': 'reserve' }, marshCheckpoint: crossed };
  expect(springPrompt(resumeSpring(book))).toBe('Enter First Light Reserve');
  expect(readMarshCheckpoint({ solved: 1, intake: 'stone', outcome: 'growers' })).toBeUndefined();
  expect(advanceMarshCheckpoint(crossed, { solved: 3, intake: 'reed', outcome: 'growers' })).toBe(crossed);
});

it.each([{ x: 101.9, z: -2.05 }, { x: 100.75, z: -1.69 }, { x: 102.65, z: -.05 }])(
  'follows the dry walk back from the east side of the arch %j', origin => {
    const book = { ...emptyQuestBook(), tracked: 'first-light', progress: { 'first-light': 'growers' },
      flags: { crownResolved: true as const, marshAccepted: true as const, marshCleared: true as const } };
    follow(at(createSpring(false, book), origin), 'Talk to Yasra');
  });
