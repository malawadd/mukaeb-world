import { expect, it } from 'vitest';
import type { RoamInput } from '../../free-roam/sim/types';
import { firstDrawWater } from '../dungeon/marshFirstDrawArt';
import { instanceWork, marshWorkOrder } from '../instanceWork';
import { chooseSpring, resumeSpring, springPrompt, springWork, stepSpring, type SpringWorld } from '../simulation';
import { marshFirstDrawBench } from './marshFirstDraw';
import { chooseFirstDraw, firstDrawPanel, firstDrawVerified, stepFirstDraw,
  type FirstDrawBranch, type FirstDrawCommand, type FirstDrawRun } from './marshFirstDrawFlow';
import { questDecision } from './questBook';
import type { QuestBook } from './questTypes';

function order(branch: FirstDrawBranch): QuestBook {
  return { tracked: 'first-draw', course: null, cargo: null, marks: 200,
    flags: { marshResolved: true, [branch === 'nursery' ? 'marshNursery' : 'marshGrowers']: true },
    progress: { 'first-light': 'done', 'first-draw': 'bench' } };
}

function operate(book: QuestBook, run: FirstDrawRun | null, command: FirstDrawCommand) {
  const next = chooseFirstDraw(book, run, command);
  expect(next.run).not.toBeNull();
  return next.run!;
}

function flow(run: FirstDrawRun, ticks: number) {
  for (let tick = 0; tick < ticks; tick++) run = stepFirstDraw(run);
  return run;
}

function canRecord(book: QuestBook, run: FirstDrawRun) {
  return !!firstDrawPanel(book, run)?.choices.some(choice => choice.id === 'first-draw:record');
}

it('flushes an unsafe nursery draw and proves only a small, baffled flow', () => {
  const book = order('nursery');
  const unbaffled = flow(operate(book, null, 'wide'), 30);
  expect(unbaffled).toMatchObject({ fault: 'shoal', gate: 'shut' });
  expect(canRecord(book, unbaffled)).toBe(false);
  expect(firstDrawPanel(book, unbaffled)?.detail).toContain('drove the shoal out of the reeds');
  expect(chooseFirstDraw(book, unbaffled, 'crack').run).toBe(unbaffled);
  const reset = operate(book, unbaffled, 'reset');
  const baffled = operate(book, reset, 'baffle');
  const opened = operate(book, baffled, 'crack');
  expect(canRecord(book, opened)).toBe(false);
  const ready = flow(opened, 54);
  expect(ready).toMatchObject({ baffled: true, fault: null });
  expect(canRecord(book, ready)).toBe(true);
  expect(firstDrawVerified(flow(ready, 600))).toBe(true);
});

it('sends silt past the trays before a measured feeder draw and can recover from an overflow', () => {
  const book = order('growers');
  const dirty = flow(operate(book, null, 'crack'), 22);
  expect(dirty).toMatchObject({ fault: 'sediment', silt: 100 });
  expect(firstDrawWater(dirty, false).color).not.toBe(firstDrawWater(null, false).color);
  const bypass = operate(book, operate(book, dirty, 'reset'), 'bypass');
  const flushing = operate(book, bypass, 'wide');
  const partlyCleared = flow(flushing, 20);
  expect(partlyCleared.silt).toBe(60);
  expect(canRecord(book, partlyCleared)).toBe(false);
  const cleared = flow(partlyCleared, 45);
  expect(cleared.silt).toBe(0);
  expect(canRecord(book, cleared)).toBe(false);
  const overflow = flow(operate(book, cleared, 'bypass'), 60);
  expect(overflow).toMatchObject({ fault: 'overflow', silt: 0 });
  const opened = operate(book, operate(book, overflow, 'reset'), 'crack');
  const ready = flow(opened, 64);
  expect(firstDrawVerified(ready)).toBe(true);
  expect(canRecord(book, ready)).toBe(true);
});

it.each([
  ['nursery', 'Nahla', 'nursery water samples', 'woven shoal refuges'],
  ['growers', 'Omar', 'feeder water samples', 'graded starter lots'],
] as const)('schedules real %s stock from the commissioned tick', (branch, worker, sample, output) => {
  const book = order(branch), commissionedAt = 1700;
  const verified = { ...book, firstDrawCommissionedAt: commissionedAt,
    flags: { ...book.flags, firstDrawCommissioned: true as const }, progress: { ...book.progress, 'first-draw': 'done' } };
  const readWork = (tick: number, current: QuestBook) => instanceWork(tick, undefined, undefined, undefined, marshWorkOrder(current))
    .find(actor => actor.job.name === worker)!;
  expect(readWork(400, book).job.output).toBe(sample);
  expect(readWork(commissionedAt, verified)).toMatchObject({ completed: 0, job: { output } });
  expect(readWork(commissionedAt + 300, verified).phase).not.toBe('gathering');
  expect(readWork(commissionedAt + 1500, verified).completed).toBeGreaterThan(0);
});

const idle: RoamInput = { x: 0, z: 0, run: false, interact: false, attack: false, launch: false, ascend: false, descend: false };
function advance(world: SpringWorld, ticks: number) {
  for (let elapsed = 0; elapsed < ticks; elapsed++) world = stepSpring(world, idle);
  return world;
}

it.each(['nursery', 'growers'] as const)('plays the %s check from Yasra to a fixed-step bench receipt', branch => {
  const book = { ...order(branch), progress: { 'first-light': 'done' } };
  let world = resumeSpring(book);
  expect(springPrompt(world)).toBe('Talk to Yasra');
  world = chooseSpring(stepSpring(world, { ...idle, interact: true }), 'quest:inspect');
  expect(springPrompt(world)).toBe(marshFirstDrawBench.label);
  world = stepSpring(world, { ...idle, interact: true });
  expect(world.questEncounter).toEqual({ quest: 'first-draw', site: marshFirstDrawBench.id, label: marshFirstDrawBench.label });
  expect(springWork(world)?.title).toBe(branch === 'nursery' ? 'Reed nursery draw' : 'Orchard feeder draw');
  const bypass = questDecision({ ...world.book, flags: { ...world.book.flags, firstDrawVerified: true } },
    world.questEncounter!, 'record', world.tick);
  expect(bypass.book.flags.firstDrawCommissioned).toBeUndefined();
  expect(chooseSpring(world, 'first-draw:record')).toBe(world);

  world = advance(chooseSpring(world, 'first-draw:wide'), 60);
  expect(world.firstDraw?.fault).toBe(branch === 'nursery' ? 'shoal' : 'sediment');
  expect(springWork(world)?.choices.map(({ id }) => id)).toEqual(['first-draw:reset']);
  world = chooseSpring(world, 'first-draw:reset');
  if (branch === 'nursery') world = chooseSpring(world, 'first-draw:baffle');
  else {
    world = chooseSpring(world, 'first-draw:bypass');
    world = advance(chooseSpring(world, 'first-draw:wide'), 55);
    expect(world.firstDraw?.silt).toBe(0);
    world = chooseSpring(world, 'first-draw:crack');
    world = chooseSpring(world, 'first-draw:bypass');
  }
  world = chooseSpring(world, 'first-draw:crack');
  world = advance(chooseSpring(world, 'close'), 65);
  world = stepSpring(world, { ...idle, interact: true });
  expect(springWork(world)?.choices.some(({ id }) => id === 'first-draw:record')).toBe(true);
  const receipt = chooseSpring(world, 'first-draw:record');
  expect(receipt.firstDraw).toBeNull();
  expect(receipt.book).toMatchObject({ progress: { 'first-draw': 'done' }, flags: { firstDrawCommissioned: true },
    firstDrawCommissionedAt: receipt.tick });
  expect(chooseSpring(receipt, 'first-draw:record')).toBe(receipt);
  expect(resumeSpring(receipt.book).book.flags.firstDrawCommissioned).toBe(true);
});
