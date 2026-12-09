import type { Point, RoamInput } from '../free-roam/sim/types';
import type { SpringAvatar } from './rendererTypes';
import { springHeightAt } from './terrain';
import { canLandAt, clearFlight, fly, walk } from './springTravel';
import { stations } from './worksites';
import { newVillage, villageConversation, villageShift, villageStations, villageTrade, type VillageChoice, type VillageState, type VillageStop } from './village';
import { emptyQuestBook, questAt, questConversation, questDecision } from './quest/questBook';
import { crossCourseMark } from './quest/questCourse';
import { irrigationNeed, irrigationPrompt, newIrrigation, stepIrrigation, type Irrigation } from './quest/irrigation';
import { marshFirstDrawBench } from './quest/marshFirstDraw';
import { chooseFirstDraw, firstDrawPanel, firstDrawVerified, stepFirstDraw, type FirstDrawCommand, type FirstDrawRun } from './quest/marshFirstDrawFlow';
import { startFreight, stepFreight, type FreightTrial } from './quest/freightTrial';
import type { QuestBook, QuestEncounter } from './quest/questTypes';
import { expeditionIds, expeditionRecord, expeditions, type Expedition } from './expeditionRegistry';
import { expeditionRest } from './expeditionResume';

export { canLandAt, SPRING_STEP } from './springTravel';
export type Branch = 'garden' | 'orchard';
type Stage = 'meet' | 'gate' | 'harvest' | 'pack' | 'done';
type Station = keyof typeof stations;
export type SpringChoice = Branch | 'short' | 'long' | 'pick' | 'pack' | 'close' | VillageChoice | `quest:${string}` | `first-draw:${FirstDrawCommand}`;
export type SpringWorld = {
  tick: number;
  player: SpringAvatar;
  stage: Stage;
  branch: Branch | null;
  dry: boolean;
  opened: boolean;
  conversation: VillageStop | null;
  startedTalking: number;
  village: VillageState;
  units: number;
  notice: string;
  book: QuestBook;
  questEncounter: QuestEncounter | null;
  irrigation: Irrigation;
  firstDraw: FirstDrawRun | null;
  freightTrial: FreightTrial | null;
  inVault: Expedition | null;
};

export const springSpawn = { x: 0, z: 73.5, y: springHeightAt(0, 73.5), yaw: Math.PI };
const landingNotice = 'Move to an open aisle to land.';

export function createSpring(dry = false, book = emptyQuestBook()): SpringWorld {
  const irrigation = newIrrigation(dry ? 'dry' : book.flags.townRelease ? 'silted' : 'full');
  if (book.flags.irrigationProved) { irrigation.phase = 'complete'; irrigation.wet = irrigationNeed; }
  return { tick: 0, player: { ...springSpawn, speed: 0, gait: 'idle', ride: 'foot', health: 4,
    swingTick: null, hitTick: null, dismountQueued: false }, stage: 'meet', branch: null, dry,
  opened: false, conversation: null, startedTalking: 0, village: newVillage(), units: 0,
  book: { ...book, crownAllocatedAt: undefined, marshReleasedAt: undefined, firstDrawCommissionedAt: undefined,
    hollowResolvedAt: undefined, threadglassResolvedAt: undefined, commonDrawResolvedAt: undefined, mothglassResolvedAt: undefined }, questEncounter: null,
  irrigation, firstDraw: null, freightTrial: null, inVault: null,
  notice: book.tracked ? '' : book.flags.firstWelcome ? 'The spring charter is in your journal.'
    : 'Sana’s blue pennant on the right marks the charter desk. Hafsa has an expedition at the brass slate on the left.' };
}

export function resumeSpring(book: QuestBook): SpringWorld {
  const world = createSpring(false, book), rest = expeditionRest(book);
  if (!rest) return world;
  const { x, z, notice } = rest;
  const position = { x, z, y: springHeightAt(x, z) };
  return canLandAt(position) ? { ...world, player: { ...world.player, ...position }, notice } : world;
}

export function springStation({ stage, branch }: SpringWorld): Station | null {
  if (stage === 'meet') return 'keeper';
  if (stage === 'pack') return 'packing';
  if (stage === 'gate') return branch === 'orchard' ? 'orchardGate' : 'gardenGate';
  if (stage === 'harvest') return branch === 'orchard' ? 'orchardHarvest' : 'gardenHarvest';
  return null;
}

function near(world: SpringWorld, place: Point) {
  const { x, y, z } = world.player;
  return Math.hypot(place.x - x, place.z - z) <= 2.7 && Math.abs(springHeightAt(place.x, place.z) - y) <= 1.15;
}

function conversationAt(world: SpringWorld) {
  const id = springStation(world);
  if (world.opened || world.player.ride !== 'foot') return null;
  if (id && near(world, stations[id])) return { place: null, label: stations[id].label };
  for (const place of Object.keys(villageStations) as VillageStop[]) {
    if (near(world, villageStations[place]) || near(world, villageShift(world.village, place, world.tick, world.dry))) {
      return { place, label: villageStations[place].label };
    }
  }
  return null;
}

export function springPrompt(world: SpringWorld) {
  const door = vaultDoor(world);
  if (door) return `${world.book.flags[expeditions[door].clear] ? 'Revisit' : 'Enter'} ${expeditions[door].title}`;
  return activeInteraction(world)?.label ?? null;
}

function vaultDoor(world: SpringWorld): Expedition | null {
  if (world.inVault || world.opened || world.player.ride !== 'foot') return null;
  const { book, player } = world;
  let closest: Expedition | null = null, gap = Infinity;
  for (const id of expeditionIds) {
    const { accept, clear, portal } = expeditions[id];
    if (!book.flags[accept] || !near(world, portal)) continue;
    if (id === book.tracked && !book.flags[clear]) return id;
    const distance = Math.hypot(player.x - portal.x, player.z - portal.z);
    if (distance < gap) { closest = id; gap = distance; }
  }
  if (closest && book.flags[expeditions[closest].clear] && book.tracked && questAt(book, player)?.quest === book.tracked) return null;
  return closest;
}

export function returnFromVault(world: SpringWorld, cleared: boolean): SpringWorld {
  if (!world.inVault) return world;
  const { clear, objective } = expeditions[world.inVault];
  const next = expeditionRecord(world.book, world.inVault);
  const firstClear = cleared && !world.book.flags[clear] && next !== null;
  const progress = firstClear && next ? { ...world.book.progress, [world.inVault]: next } : world.book.progress;
  const book = firstClear ? { ...world.book, progress, tracked: world.inVault, flags: { ...world.book.flags, [clear]: true as const } } : world.book;
  const notice = firstClear ? objective : cleared ? 'The crew is back in West Spring.' : 'The expedition door is ready when you return.';
  return { ...world, book, inVault: null, notice };
}

export function irrigating(world: SpringWorld) {
  return !!world.book.flags.irrigationAccepted && !world.book.flags.irrigationProved;
}

function activeInteraction(world: SpringWorld) {
  if (world.opened) return null;
  if (world.freightTrial) return { label: 'Park cart', place: null, quest: null };
  const water = irrigating(world) && irrigationPrompt(world.irrigation, world.player, world.tick);
  if (water) return { label: water.label, place: null, quest: null };
  const quest = questAt(world.book, world.player);
  const local = conversationAt(world);
  if (quest && (!local || world.book.tracked === quest.quest)) return { label: quest.label, place: null, quest };
  return local ? { ...local, quest: null } : null;
}

type PlanChoice = { id: SpringChoice; label: string };

function closeConversation(world: SpringWorld): SpringWorld {
  const { conversation: place, village } = world;
  if (!place) return { ...world, opened: false, questEncounter: null };
  const jobDelay = { ...village.jobDelay, [place]: village.jobDelay[place] + world.tick - world.startedTalking };
  return { ...world, opened: false, conversation: null, village: { ...village, jobDelay } };
}

export function springWork(world: SpringWorld): { title: string; detail: string; choices: PlanChoice[] } | undefined {
  if (!world.opened) return;
  if (world.questEncounter?.site === marshFirstDrawBench.id) return firstDrawPanel(world.book, world.firstDraw);
  if (world.questEncounter) {
    const talk = questConversation(world.book, world.questEncounter);
    return talk ? { title: talk.title, detail: talk.visit.detail,
      choices: talk.visit.choices.map(choice => ({ id: `quest:${choice.id}`, label: choice.label })) } : undefined;
  }
  if (world.conversation) return villageConversation(world.village, world.conversation, world.dry, world.tick);
  switch (world.stage) {
    case 'meet': return { title: 'Amira · Water keeper', detail: world.dry
      ? 'The gauge is low. A short draw serves one terrace. Which crop will you send to the growers?'
      : 'The head pool has filled. Send a full draw toward the kitchen beds or the orchard above.',
    choices: [{ id: 'garden', label: 'Supply the kitchen beds' }, { id: 'orchard', label: 'Supply the high orchard' }] };
    case 'gate': return { title: world.branch === 'garden' ? 'Kitchen sluice' : 'Orchard headgate',
      detail: world.dry ? 'The lower gauge mark is dry. Match the draw to the water available.' : 'The high gauge mark is covered. The full draw can fill the branch.',
      choices: [{ id: 'short', label: 'Open for a short draw' }, { id: 'long', label: 'Open for a full draw' }] };
    case 'harvest': return { title: world.branch === 'garden' ? 'Kitchen beds' : 'Orchard rows', detail: 'The water has reached the roots. The crop is ready to move to the packing shade.',
      choices: [{ id: 'pick', label: world.branch === 'garden' ? 'Gather the herbs' : 'Pick the orchard fruit' }] };
    case 'pack': return { title: 'Growers’ packing shade', detail: 'Set the harvest down, tie the crates and leave Amira a record of which terrace you watered.',
      choices: [{ id: 'pack', label: 'Weigh and pack the harvest' }] };
  }
}

export function chooseSpring(world: SpringWorld, choice: SpringChoice): SpringWorld {
  if (!world.opened) return world;
  if (choice === 'close') return closeConversation(world);
  if (!springWork(world)?.choices.some(({ id }) => id === choice)) return world;
  if (world.questEncounter) {
    const draw = choice.startsWith('first-draw:');
    if (draw && choice !== 'first-draw:record') {
      const result = chooseFirstDraw(world.book, world.firstDraw, choice.slice(11) as FirstDrawCommand);
      const yaw = Math.atan2(marshFirstDrawBench.x - world.player.x, marshFirstDrawBench.z + .59 - world.player.z);
      const player = { ...world.player, yaw, workshopAction: { clip: 'use' as const, tick: world.tick } };
      return { ...world, firstDraw: result.run, notice: result.notice, player };
    }
    const record = choice === 'first-draw:record';
    const result = questDecision(world.book, world.questEncounter, record ? 'record' : choice.slice(6), world.tick,
      record && firstDrawVerified(world.firstDraw));
    if (result.book.cargo && !world.book.cargo && (world.village.mat === 'carried' || world.stage === 'pack')) {
      return { ...world, notice: 'Deliver what you are carrying before accepting this load.' };
    }
    const beganWater = !world.book.flags.irrigationAccepted && result.book.flags.irrigationAccepted;
    const next = { ...world, book: result.book, notice: result.notice, firstDraw: record && !result.stay ? null : world.firstDraw,
      irrigation: beganWater ? newIrrigation(world.dry ? 'dry' : result.book.flags.townRelease ? 'silted' : 'full') : world.irrigation };
    const boarding = world.questEncounter.quest === 'freight' && choice === 'quest:board' && !result.stay;
    return result.stay ? next : closeConversation(boarding ? { ...next, ...startFreight(world.player, next.book.flags.freightWater ? 'water' : 'fruit') } : next);
  }
  if (world.book.cargo && (choice === 'take-mat' || choice === 'pick')) {
    return { ...world, notice: `Deliver your ${world.book.cargo.label.toLowerCase()} first.` };
  }
  if (world.conversation) {
    const result = villageTrade(world.village, world.conversation, choice as VillageChoice, world.dry, world.tick);
    return result ? closeConversation({ ...world, village: result.state, notice: result.notice }) : world;
  }
  if (choice === 'garden' || choice === 'orchard') return { ...world, opened: false, branch: choice, stage: 'gate',
    notice: choice === 'garden' ? 'Follow the lake’s west path to the kitchen sluice.' : 'Follow the wide ramp up the east shore to the orchard headgate.' };
  if (choice === 'short' || choice === 'long') {
    if ((choice === 'short') !== world.dry) return { ...world, notice: world.dry
      ? 'The long draw runs below the intake. Close it and try the short draw.' : 'Only the first roots drink. Open the full draw.' };
    return { ...world, opened: false, stage: 'harvest', notice: 'Water is running. Follow the wet channel to the crop.' };
  }
  if (choice === 'pick') {
    const units = world.branch === 'orchard' ? (world.dry ? 2 : 3) : (world.dry ? 3 : 5);
    return { ...world, opened: false, stage: 'pack', units, notice: 'Carry the harvest to the green awning on the east shore.' };
  }
  if (choice !== 'pack' || !world.branch) return world;
  return { ...world, opened: false, stage: 'done',
    village: { ...world.village, crop: { kind: world.branch, count: world.units }, dispatched: world.tick },
    notice: `Packed ${world.units} ${world.branch === 'orchard' ? 'fruit baskets' : 'herb bundles'}. Follow Dima down the freight lane to Nadir.` };
}

export function guideSpring(world: SpringWorld): Point | undefined {
  const station = springStation(world);
  return station ? stations[station] : undefined;
}

export function stepSpring(previous: SpringWorld, input: RoamInput): SpringWorld {
  let world = { ...previous, tick: previous.tick + 1 };
  if (world.firstDraw) world.firstDraw = stepFirstDraw(world.firstDraw);
  const door = input.interact ? vaultDoor(world) : null;
  if (door) {
    if (world.book.cargo || world.stage === 'pack' || world.village.mat === 'carried') {
      return { ...world, notice: 'Deliver your current load before going underground.' };
    }
    return { ...world, inVault: door, notice: '' };
  }
  if (irrigating(world)) {
    const water = stepIrrigation(world.irrigation, world.player, { interact: input.interact && !world.opened }, world.tick);
    const recorded = water.state.result;
    world = { ...world, irrigation: water.state };
    if (recorded) world.book = { ...world.book, flags: { ...world.book.flags, irrigationProved: true,
      ...(recorded.first === 'seed' ? { seedWateredFirst: true as const } : { citrusWateredFirst: true as const }) } };
    if (water.consumed) return { ...world, notice: water.state.notice };
  }
  if (world.opened) return input.interact ? closeConversation(world) : world;
  if (world.freightTrial) {
    const trial = stepFreight(world.freightTrial, world.player, input);
    return { ...world, freightTrial: trial.freightTrial, player: trial.player, notice: trial.notice ?? world.notice,
      book: trial.passed ? { ...world.book, flags: { ...world.book.flags, wheelTestPassed: true } } : world.book };
  }
  const talk = input.interact && activeInteraction(world);
  if (talk) return { ...world, opened: true, conversation: talk.place, questEncounter: talk.quest, startedTalking: world.tick, notice: '' };
  const { player } = world;
  if (input.launch) {
    if (world.stage === 'pack' || world.village.mat === 'carried' || world.book.cargo) return { ...world, notice: 'Deliver what you’re carrying before opening the windframe.' };
    const lift = { ...player, y: player.y + 1.42 };
    if (player.ride === 'foot') {
      if (canLandAt(player) && clearFlight(lift)) return { ...world, player: { ...lift, ride: 'flight', gait: 'idle', speed: 0 } };
      world = { ...world, notice: 'Move to clear, level ground to open the windframe.' };
    }
  }
  const nextPlayer = player.ride === 'flight' ? fly(player, input.x, input.z, input)
    : walk(player, input.x, input.z, world.book.cargo?.weight === 'heavy' ? { ...input, run: false } : input);
  const landingBlocked = player.ride === 'flight' && input.descend && nextPlayer.ride === 'flight' && nextPlayer.y >= player.y - .005;
  const notice = landingBlocked ? landingNotice : world.notice === landingNotice && nextPlayer.ride === 'foot' ? '' : world.notice;
  return { ...world, notice, player: nextPlayer, ...crossCourseMark(world.book, nextPlayer) };
}
