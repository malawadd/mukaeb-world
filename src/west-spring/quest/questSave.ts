import { emptyQuestBook, springQuests } from './questBook';
import { readOrchardCheckpoint } from './orchardCheckpoint';
import { readLanternCheckpoint } from './lanternCheckpoint';
import { readLoomCheckpoint } from './loomCheckpoint';
import { readGorgeCheckpoint } from './gorgeCheckpoint';
import { readAshglassCheckpoint } from './ashglassCheckpoint';
import { readCrownCheckpoint } from './crownCheckpoint';
import { readUndertowCheckpoint } from './undertowCheckpoint';
import { readMarshCheckpoint } from './marshCheckpoint';
import { readHollowCheckpoint } from '../dungeon/hollowBell';
import { readThreadglassCheckpoint } from '../dungeon/threadglass';
import { readCommonDrawCheckpoint } from '../dungeon/commonDrawCheckpoint';
import { readMothglassCheckpoint } from '../dungeon/mothglassCheckpoint';
import { nextCharterOrder } from './charterQuests';
import type { QuestBook, QuestCargo } from './questTypes';

const tasks = new Map(springQuests.map(quest => [quest.id, quest.nodes]));
const loads = new Map<string, QuestCargo>();
const flagKeys = new Set(['irrigationProved', 'seedWateredFirst', 'citrusWateredFirst', 'kiteReadings', 'wheelTestPassed',
  'vaultCleared', 'kilnCleared', 'orchardCleared', 'lanternCleared', 'loomCleared', 'gorgeCleared', 'crownCleared', 'marshCleared', 'hollowCleared',
  'threadglassCleared', 'commonDrawCleared', 'mothglassCleared']);
for (const task of springQuests) for (const node of Object.values(task.nodes)) for (const visit of node.visits) {
  for (const choice of visit.choices) {
    if (choice.take) loads.set(`${choice.take.id}:${choice.take.label}`, choice.take);
    for (const flag of choice.sets ?? []) flagKeys.add(flag);
  }
}

function storageKey(appearance: string) { return `mukaeb-west-spring-charter-v1:${appearance}`; }

export function restoreQuestBook(appearance: string): QuestBook {
  const base = emptyQuestBook();
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey(appearance)) ?? 'null');
    if (!saved || typeof saved !== 'object') return base;
    const progress = Object.fromEntries(Object.entries(saved.progress ?? {}).filter(([id, step]) =>
      tasks.has(id) && typeof step === 'string' && (step === 'done' || Object.hasOwn(tasks.get(id)!, step)))) as QuestBook['progress'];
    const flags = Object.fromEntries(Object.entries(saved.flags ?? {}).filter(([key, value]) => flagKeys.has(key) && value === true)) as QuestBook['flags'];
    const route = saved.course?.route;
    const gate = saved.course?.gate;
    const course: QuestBook['course'] = (route === 'sky' || route === 'foot') && Number.isInteger(gate) && gate >= 0 && gate <= 3
      ? { route, gate, startedAt: 0 } : null;
    const nextRescue = flags.loomResolved && saved.tracked === 'glass-loom' && progress['wicker-gorge'] !== 'done';
    const nextAllocation = flags.gorgeResolved && saved.tracked === 'wicker-gorge' && progress['silt-crown'] !== 'done';
    const nextRelease = flags.crownResolved && saved.tracked === 'silt-crown' && progress['first-light'] !== 'done';
    const nextDraw = flags.marshResolved && saved.tracked === 'first-light' && progress['first-draw'] !== 'done';
    const nextBell = flags.firstDrawCommissioned && saved.tracked === 'first-draw' && progress['hollow-bell'] !== 'done';
    const nextArchive = flags.hollowResolved && saved.tracked === 'hollow-bell' && progress['threadglass-archive'] !== 'done';
    const nextWeir = flags.threadglassResolved && saved.tracked === 'threadglass-archive' && progress['common-draw'] !== 'done';
    const nextHarvest = flags.commonDrawResolved && saved.tracked === 'common-draw' && !progress['mothglass-house'];
    const nextTown = progress[saved.tracked] === 'done' ? nextCharterOrder({ flags, progress }, saved.tracked) : undefined;
    return { ...base, progress, flags,
      marks: Number.isSafeInteger(saved.marks) && saved.marks >= 0 ? saved.marks : 0,
      tracked: nextHarvest ? 'mothglass-house' : nextWeir ? 'common-draw' : nextArchive ? 'threadglass-archive' : nextBell ? 'hollow-bell' : nextDraw ? 'first-draw' : nextRelease ? 'first-light' : nextAllocation ? 'silt-crown'
        : nextRescue ? 'wicker-gorge' : nextTown ?? (tasks.has(saved.tracked) ? saved.tracked : null),
      cargo: loads.get(`${saved.cargo?.id}:${saved.cargo?.label}`) ?? null, course,
      orchardCheckpoint: flags.orchardAccepted ? readOrchardCheckpoint(saved.orchardCheckpoint) : undefined,
      lanternCheckpoint: flags.lanternAccepted ? readLanternCheckpoint(saved.lanternCheckpoint) : undefined,
      loomCheckpoint: flags.loomAccepted ? readLoomCheckpoint(saved.loomCheckpoint) : undefined,
      gorgeCheckpoint: flags.gorgeAccepted ? readGorgeCheckpoint(saved.gorgeCheckpoint) : undefined,
      crownCheckpoint: flags.crownAccepted ? readCrownCheckpoint(saved.crownCheckpoint) : undefined,
      undertowCheckpoint: flags.vaultAccepted ? readUndertowCheckpoint(saved.undertowCheckpoint) : undefined,
      marshCheckpoint: flags.marshAccepted ? readMarshCheckpoint(saved.marshCheckpoint) : undefined,
      hollowCheckpoint: flags.hollowAccepted ? readHollowCheckpoint(saved.hollowCheckpoint) : undefined,
      threadglassCheckpoint: flags.threadglassAccepted ? readThreadglassCheckpoint(saved.threadglassCheckpoint) : undefined,
      commonDrawCheckpoint: flags.commonDrawAccepted ? readCommonDrawCheckpoint(saved.commonDrawCheckpoint) : undefined,
      mothglassCheckpoint: flags.mothglassAccepted ? readMothglassCheckpoint(saved.mothglassCheckpoint) : undefined,
      ashglassCheckpoint: flags.kilnAccepted ? readAshglassCheckpoint(saved.ashglassCheckpoint) : undefined };
  } catch { return base; }
}

export function saveQuestBook(appearance: string, book: QuestBook) {
  try { localStorage.setItem(storageKey(appearance), JSON.stringify(book)); } catch { /* Storage may be unavailable. */ }
}
