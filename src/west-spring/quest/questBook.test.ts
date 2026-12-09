import { expect, it, vi } from 'vitest';
import type { Player, RoamInput } from '../../free-roam/sim/types';
import { chooseSpring, createSpring, returnFromVault, springPrompt, springWork, stepSpring, type SpringWorld } from '../simulation';
import { createLoom } from '../dungeon/loom';
import { ashglassPortal } from './ashglassQuest';
import { springHeightAt } from '../terrain';
import { emptyQuestBook, questConversation, questDecision, questDestination, questSites, springQuests } from './questBook';
import { courseMarks, crossCourseMark } from './questCourse';
import { freightMarks } from './freightTrial';
import { irrigationStations } from './irrigation';
import { advanceOrchardCheckpoint, readOrchardCheckpoint } from './orchardCheckpoint';
import { orchardPortal } from './orchardQuest';
import { undertowPortal } from './undertowQuest';
import { advanceLanternCheckpoint, readLanternCheckpoint } from './lanternCheckpoint';
import { lanternDeliveredIntegrity, lanternPortal } from './lanternQuest';
import { loomPortal } from './loomQuest';
import { restoreQuestBook, saveQuestBook } from './questSave';

const neutral: RoamInput = { x: 0, z: 0, run: false, interact: false, launch: false, ascend: false, descend: false, attack: false, cast: false };

function near(world: SpringWorld, x: number, z: number): SpringWorld {
  return { ...world, player: { ...world.player, x, z, y: springHeightAt(x, z), ride: 'foot' } };
}

function quest(world: SpringWorld, name: string, site: string, option: string) {
  const at = questSites.find(place => place.id === site)!;
  const visiting = near({ ...world, book: { ...world.book, tracked: name } }, at.x, at.z);
  expect(springPrompt(visiting), `${name} at ${site}`).toBeTruthy();
  const talking = stepSpring(visiting, { ...neutral, interact: true });
  expect(springWork(talking)?.choices.map(choice => choice.id), `choices at ${site}`).toContain(`quest:${option}`);
  return chooseSpring(talking, `quest:${option}`);
}

it('leads a tracked Lantern visitor through both market aisles on clear ground', () => {
  let world = createSpring(false, { ...emptyQuestBook(), tracked: 'lantern-spur', flags: { orchardResolved: true } });
  function follow(prompt: string) {
    for (let tick = 0; tick < 1250 && springPrompt(world) !== prompt; tick++) {
      const next = questDestination(world.book, world.player)!;
      world = stepSpring(world, { ...neutral, x: next.x - world.player.x, z: next.z - world.player.z, run: true });
    }
    expect(springPrompt(world), `player outside ${prompt} at ${world.player.x}, ${world.player.z}`).toBe(prompt);
  }
  follow('Talk to Hadi');
  world = stepSpring(world, { ...neutral, interact: true });
  world = chooseSpring(world, 'quest:join');
  follow('Enter The Lantern Spur');
  world = stepSpring(world, { ...neutral, interact: true });
  world = returnFromVault(world, true);
  follow('Talk to Hadi');
});

it('routes a new manifest reader through the public entrance to the guesthouse petition', () => {
  const book = { ...emptyQuestBook(), tracked: 'manifest', progress: { manifest: 'claims' }, flags: { firstWelcome: true as const } };
  let world = near(createSpring(false, book), -5.15, 66.1);
  for (let tick = 0; tick < 700 && springPrompt(world) !== 'Households’ petition'; tick++) {
    const next = questDestination(world.book, world.player)!;
    world = stepSpring(world, { ...neutral, x: next.x - world.player.x, z: next.z - world.player.z, run: true });
  }
  expect(springPrompt(world)).toBe('Households’ petition');
});

it('has reachable data for every authored quest station and a unique set of outcomes', () => {
  expect(springQuests).toHaveLength(23);
  const sites = new Set(questSites.map(s => s.id));
  expect(sites.size).toBe(questSites.length);
  for (const def of springQuests) {
    expect(def.nodes[def.entry]).toBeDefined();
    expect(Object.values(def.nodes).some(node => node.visits.some(visit => visit.choices.some(choice => choice.next === 'done')))).toBe(true);
    for (const node of Object.values(def.nodes)) for (const visit of node.visits) {
      expect(sites.has(visit.site)).toBe(true);
      for (const choice of visit.choices) {
        expect(!choice.next || choice.next === 'done' || !!def.nodes[choice.next]).toBe(true);
        expect(!choice.reward || !!choice.next).toBe(true);
      }
    }
  }
});

it('links the expeditions through West Spring and applies each spring order once', () => {
  const enter = (state: SpringWorld, door: typeof ashglassPortal | typeof undertowPortal) =>
    stepSpring(near(state, door.x, door.z), { ...neutral, interact: true });
  let world = quest(createSpring(), 'undertow', 'undertow-hafsa', 'join');
  expect(enter(world, ashglassPortal).inVault).toBeNull();
  world = enter(world, undertowPortal);
  expect(world.inVault).toBe('undertow');
  expect(returnFromVault(world, false).book.flags.vaultCleared).toBeUndefined();
  world = returnFromVault(world, true);
  world = quest(world, 'undertow', 'undertow-hafsa', 'report');
  world = quest(world, 'undertow', 'undertow-hafsa', 'nursery');
  expect(world.book.tracked).toBe('ashglass');
  world = quest(world, 'ashglass', 'ashglass-faris', 'join');
  world = enter(world, ashglassPortal);
  expect(world.inVault).toBe('ashglass');
  world = returnFromVault(world, true);
  world = quest(world, 'ashglass', 'ashglass-faris', 'report');
  world = quest(world, 'ashglass', 'ashglass-faris', 'stoves');
  expect(world.book.flags).toMatchObject({ vaultCleared: true, vaultNursery: true, kilnCleared: true, kilnMarket: true });
  expect(returnFromVault(world, true)).toBe(world);
  expect(world.book.marks).toBe(31);
  expect(world.book.tracked).toBe('orchard-below');
  world = quest(world, 'orchard-below', 'roots-nahla', 'join');
  world = enter(world, orchardPortal);
  expect(world.inVault).toBe('orchard-below');
  world = returnFromVault(world, true);
  world = quest(world, 'orchard-below', 'roots-nahla', 'report');
  world = quest(world, 'orchard-below', 'roots-nahla', 'growers');
  expect(world.book.flags).toMatchObject({ orchardCleared: true, orchardGrowers: true, orchardResolved: true });
  expect(world.book.marks).toBe(52);
  const replay = enter(world, undertowPortal);
  expect(replay.inVault).toBe('undertow');
  expect(returnFromVault(replay, true).book).toBe(world.book);
  expect(world.book.tracked).toBe('lantern-spur');
  world = quest(world, 'lantern-spur', 'lantern-hadi', 'join');
  world = enter(world, lanternPortal);
  expect(world.inVault).toBe('lantern-spur');
  const receipt = { room: 'matron', dry: false, cargo: { shipment: 'light', yard: 'bank', gallery: 'quiet', integrity: 84 }, cleared: 3 } as const;
  world = returnFromVault({ ...world, book: { ...world.book, lanternCheckpoint: receipt } }, true);
  expect(world.book.progress['lantern-spur']).toBe('delivery');
  world = quest(world, 'lantern-spur', 'lantern-hadi', 'market');
  expect(world.book.flags).toMatchObject({ lanternCleared: true, lanternMarket: true, lanternResolved: true });
  expect(world.book.marks).toBe(80);
  expect(world.book.tracked).toBe('glass-loom');
  expect(world.book.lanternCheckpoint).toEqual(receipt);
  expect(returnFromVault(enter(world, lanternPortal), true).book).toBe(world.book);
  world = quest(world, 'glass-loom', 'charter-kiln', 'join');
  world = enter(world, loomPortal);
  expect(world.inVault).toBe('glass-loom');
  expect(createLoom({ integrity: lanternDeliveredIntegrity(world.book.lanternCheckpoint) }).spare).toBe(true);
  expect(returnFromVault(world, true).book.flags.loomCleared).toBeUndefined();
  world = returnFromVault({ ...world, book: { ...world.book, loomCheckpoint: { phase: 'clear',
    marks: { amber: true, blue: true }, grade: 'paired', fouls: 1 } } }, true);
  expect(world.book.progress['glass-loom']).toBe('export');
  world = quest(world, 'glass-loom', 'charter-kiln', 'ship');
  expect(world.book.flags).toMatchObject({ loomCleared: true, loomPaired: true, loomResolved: true });
  expect(world.book.marks).toBe(112);
  expect(world.book.tracked).toBe('wicker-gorge');
  expect(returnFromVault(enter(world, loomPortal), true).book).toBe(world.book);
});

it('carries signed shipment quality through an unrelated town order and reload into the Glass Loom', () => {
  const pristine = { room: 'matron', dry: false, cargo: { shipment: 'light', yard: 'bank', gallery: 'quiet', integrity: 84 }, cleared: 3 } as const;
  const interrupted = { room: 'engine', dry: false, route: 'span', stock: 'living', seated: 2 } as const;
  const start = { ...emptyQuestBook(), progress: { 'lantern-spur': 'delivery' },
    flags: { orchardResolved: true as const, orchardAccepted: true as const, lanternAccepted: true as const, lanternCleared: true as const },
    lanternCheckpoint: pristine, orchardCheckpoint: interrupted };
  const freight = questDecision(start, { quest: 'lantern-spur', site: 'lantern-hadi' }, 'crew', 10).book;
  expect(freight.marks).toBe(23);
  expect(freight.tracked).toBe('glass-loom');
  expect(questConversation(freight, { quest: 'glass-loom', site: 'charter-kiln' })?.visit.detail).toContain('84%');
  const sideOrder = questDecision(freight, { quest: 'manifest', site: 'sana' }, 'listen', 20).book;
  expect(sideOrder.tracked).toBe('manifest');
  const kv = new Map<string, string>();
  vi.stubGlobal('localStorage', { setItem: (key: string, value: string) => kv.set(key, value), getItem: (key: string) => kv.get(key) ?? null });
  try {
    saveQuestBook('handoff', sideOrder);
    const restored = restoreQuestBook('handoff');
    expect(restored.orchardCheckpoint).toEqual(interrupted);
    expect(restored.lanternCheckpoint).toEqual(pristine);
    expect(createLoom({ integrity: lanternDeliveredIntegrity(restored.lanternCheckpoint) }).spare).toBe(true);
    expect(createLoom({ integrity: lanternDeliveredIntegrity({ ...pristine, cargo: { ...pristine.cargo, integrity: 79 } }) }).spare).toBe(false);
    expect(createLoom({ integrity: lanternDeliveredIntegrity({ ...pristine, cleared: 2 }) }).spare).toBe(false);
  } finally { vi.unstubAllGlobals(); }
});

it('puts the next open town order in the HUD and migrates existing signed manifests', () => {
  const start = { ...emptyQuestBook(), tracked: 'manifest', progress: { manifest: 'household' },
    cargo: { id: 'household-slate', label: 'Households’ slate', color: 0x6bb488 } };
  const signed = questDecision(start, { quest: 'manifest', site: 'sana' }, 'sign', 15).book;
  expect(signed).toMatchObject({ tracked: 'intake', flags: { manifestSigned: true }, marks: 2, cargo: null });
  expect(questDestination(signed, { x: 2.42, z: 68.4 })).toMatchObject({ x: -42, z: 2 });
  const kv = new Map<string, string>();
  vi.stubGlobal('localStorage', { setItem: (key: string, value: string) => kv.set(key, value), getItem: (key: string) => kv.get(key) ?? null });
  try {
    saveQuestBook('old-manifest', { ...signed, tracked: 'manifest' });
    expect(restoreQuestBook('old-manifest').tracked).toBe('intake');
    saveQuestBook('tracked-side-order', { ...signed, tracked: 'two-marks' });
    expect(restoreQuestBook('tracked-side-order').tracked).toBe('two-marks');
  } finally { vi.unstubAllGlobals(); }
});

it('keeps the latest Lantern siding checkpoint and validates prior freight damage', () => {
  const cargo = { shipment: 'ballast', yard: 'iron', integrity: 67 } as const;
  const gallery = readLanternCheckpoint({ room: 'gallery', dry: true, cargo });
  const matron = readLanternCheckpoint({ room: 'matron', dry: true, cargo: { ...cargo, gallery: 'quiet' }, cleared: 2 });
  expect(gallery).toMatchObject({ room: 'gallery', cargo });
  expect(matron).toMatchObject({ room: 'matron', cleared: 2 });
  expect(readLanternCheckpoint({ room: 'gallery', dry: true, cargo: { ...cargo, integrity: 101 } })).toBeUndefined();
  expect(advanceLanternCheckpoint(gallery, matron!)).toBe(matron);
  expect(advanceLanternCheckpoint(matron, gallery!)).toBe(matron);
});

it('validates Orchard checkpoints and keeps completed brakes when an older snapshot arrives', () => {
  const graft = readOrchardCheckpoint({ room: 'graft', dry: false, route: 'span' });
  const engine = readOrchardCheckpoint({ room: 'engine', dry: false, route: 'span', stock: 'living', seated: 2 });
  expect(graft?.room).toBe('graft');
  expect(engine?.room).toBe('engine');
  expect(readOrchardCheckpoint({ ...engine, seated: 8 })).toBeUndefined();
  expect(readOrchardCheckpoint({ ...engine, stock: 'invalid' })).toBeUndefined();
  expect(advanceOrchardCheckpoint(graft, engine!)).toBe(engine);
  expect(advanceOrchardCheckpoint(engine, graft!)).toBe(engine);
});

it('requires evidence, moves a physical slate once and keeps the first distribution choice', () => {
  let world = quest(createSpring(), 'manifest', 'sana', 'listen');
  world = quest(world, 'manifest', 'manifest-zahra', 'inspect');
  world = quest(world, 'manifest', 'manifest-kamal', 'brief');
  expect(world.notice).toContain('missing');
  world = chooseSpring(world, 'close');
  world = quest(world, 'manifest', 'manifest-petition', 'house');
  world = quest(world, 'manifest', 'manifest-freight', 'contract');
  world = quest(world, 'manifest', 'manifest-kamal', 'brief');
  world = quest(world, 'manifest', 'manifest-zahra', 'home');
  expect(world.book.cargo?.id).toBe('household-slate');
  expect(stepSpring(world, { ...neutral, launch: true }).player.ride).toBe('foot');
  world = quest(world, 'manifest', 'sana', 'sign');
  expect(world.book.flags).toMatchObject({ householdsFirst: true, manifestSigned: true });
  expect(world.book.cargo).toBeNull();
  expect(world.book.marks).toBe(2);
  expect(questDecision(world.book, { quest: 'manifest', site: 'sana' }, 'sign', 0).book).toBe(world.book);
});

it('connects the lower brake choice to physical full or silted orchard controls', () => {
  let world = createSpring(false, { ...emptyQuestBook(), flags: { manifestSigned: true }, progress: { manifest: 'done' } });
  world = quest(world, 'intake', 'intake-tech', 'start');
  for (const [site, action] of [['intake-register', 'note'], ['intake-gauge', 'note'], ['intake-refuge', 'note'], ['intake-tech', 'shoe']]) {
    world = quest(world, 'intake', site, action);
  }
  world = quest(world, 'intake', 'intake-counterweight', 'bad');
  expect(world.book.cargo?.id).toBe('brake-shoe');
  world = chooseSpring(world, 'quest:good');
  world = quest(world, 'intake', 'intake-gauge', 'bypass');
  world = quest(world, 'intake', 'intake-refuge', 'confirm');
  world = quest(world, 'waterworks', 'irrigation-advisor', 'take');
  expect(world.irrigation.scenario).toBe('silted');
  for (const name of ['return', 'inlet', 'seed', 'market'] as const) {
    const point = irrigationStations[name];
    world = stepSpring(near(world, point.x, point.z), { ...neutral, interact: true });
    expect(world.opened).toBe(false);
  }
  for (let i = 0; i < 710; i++) world = stepSpring(world, neutral);
  world = stepSpring(near(world, irrigationStations.inlet.x, irrigationStations.inlet.z), { ...neutral, interact: true });
  expect(world.book.flags.irrigationProved).toBe(true);
  world = quest(world, 'waterworks', 'irrigation-advisor', 'confirm');
  world = quest(world, 'waterworks', 'charter-kiln', 'seed');
  expect(world.book.flags).toMatchObject({ townRelease: true, waterReady: true, nurseryReserved: true, seedWateredFirst: true });
});

it('requires the chosen movement mode and three survey readings in order', () => {
  let world = createSpring(false, { ...emptyQuestBook(), flags: { firstWelcome: true } });
  world = quest(world, 'kite', 'kite-base', 'sky');
  const gates = courseMarks('sky');
  const at = (i: number, ride: Player['ride']): Player => ({ ...world.player, ...gates[i], ride });
  expect(crossCourseMark(world.book, at(0, 'foot'))).toBeNull();
  expect(crossCourseMark(world.book, at(2, 'flight'))).toBeNull();
  for (let i = 0; i < 3; i++) world.book = crossCourseMark(world.book, at(i, 'flight'))!.book;
  world = quest(world, 'kite', 'kite-landing', 'light');
  world = quest(world, 'kite', 'kite-return', 'respond');
  expect(world.book.flags.kiteResolved).toBe(true);
});

for (const load of ['water', 'fruit'] as const) it(`runs the ${load} cart to the south gate and dispatches once`, () => {
  const book = { ...emptyQuestBook(), flags: { firstWelcome: true, waterReady: true, auditCleared: true,
    [load === 'water' ? 'freightWater' : 'freightFruit']: true } as const, progress: { freight: 'drive' } };
  let world = quest(createSpring(false, book), 'freight', 'freight-test', 'board');
  expect(world.player.ride).toBe('driver');
  for (const [index, destination] of freightMarks(load).entries()) {
    for (let i = 0; i < 450 && world.freightTrial?.gate === index; i++) {
      world = stepSpring(world, { ...neutral, x: destination.x - world.player.x, z: destination.z - world.player.z });
    }
    expect(world.freightTrial?.gate ?? 3).toBe(index + 1);
  }
  expect(world.book.flags.wheelTestPassed).toBe(true);
  expect(world.player.ride).toBe('foot');
  world = quest(world, 'freight', 'freight-ready', 'clear');
  world = quest(world, 'spring-word', 'sana', 'service');
  world = quest(world, 'spring-word', 'departure', 'send');
  expect(world.book.departedAt).toBe(world.tick);
  world = quest(world, 'spring-word', 'sana', 'done');
  expect(world.book.flags).toMatchObject({ wagonDeparted: true, villageCharter: true, charterSigned: true });
});
