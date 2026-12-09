import type { Player } from '../../free-roam/sim/types';
import { springBlocked } from '../scenery';
import { springHeightAt } from '../terrain';
import { charterQuests, nextCharterOrder } from './charterQuests';
import { intakeCharterPath, manifestPath } from './charterPaths';
import { charterSites } from './questSites';
import { residentQuests, residentQuestSites } from './residentQuests';
import { nextCourseMark } from './questCourse';
import type { QuestBook, QuestDefinition, QuestEncounter, QuestSite, QuestWaypoint } from './questTypes';
import { undertow, undertowApproach, undertowSites } from './undertowQuest';
import { ashglass, ashglassPortal, ashglassSites } from './ashglassQuest';
import { orchard, orchardPortal } from './orchardQuest';
import { lantern, lanternApproach, lanternBasePay, lanternDeliveredIntegrity, lanternFreightBonus, lanternSites } from './lanternQuest';
import { loomApproach, loomQuest } from './loomQuest';
import { loomSpareIntegrity } from '../dungeon/loomLayout';
import { gorgeApproach, gorgeQuest } from './gorgeQuest';
import { crownApproach, crownDesk, crownQuest } from './crownQuest';
import { marshApproach, marshKeeper, marshQuest } from './marshQuest';
import { marshFirstDrawBench, marshFirstDrawQuest } from './marshFirstDraw';
import { hollowApproach, hollowBellQuest, hollowKeeper } from './hollowBellQuest';
import { threadglassApproach, threadglassKeeper, threadglassQuest } from './threadglassQuest';
import { commonDrawApproach, commonDrawKeeper, commonDrawQuest, commonDrawSurplus } from './commonDrawQuest';
import { mothglassApproach, mothglassBonus, mothglassKeeper, mothglassQuest } from './mothglassQuest';

export const springExpeditions: readonly QuestDefinition[] = [undertow, ashglass, orchard, lantern, loomQuest, gorgeQuest, crownQuest,
  marshQuest, hollowBellQuest, threadglassQuest, commonDrawQuest, mothglassQuest];
export const springQuests: readonly QuestDefinition[] = [...charterQuests, ...residentQuests, ...springExpeditions, marshFirstDrawQuest];
export const questSites: QuestSite[] = [...charterSites, ...residentQuestSites, ...undertowSites, ...ashglassSites, ...lanternSites,
  crownDesk, marshKeeper, marshFirstDrawBench, hollowKeeper, threadglassKeeper, commonDrawKeeper, mothglassKeeper];
const chapters = new Map(springQuests.map(quest => [quest.id, quest]));
const locations = new Map(questSites.map(site => [site.id, site]));

function visibleFrom(player: Player, x: number, z: number, floor: number) {
  for (let step = 1; step <= 4; step++) {
    const t = step / 5;
    if (springBlocked({ x: player.x + (x - player.x) * t, y: player.y + (floor - player.y) * t + 1.86,
      z: player.z + (z - player.z) * t }, .07, .12)) return false;
  }
  return true;
}

export const emptyQuestBook = (): QuestBook => ({ progress: {}, flags: {}, tracked: null, cargo: null, course: null, marks: 0 });

export function available(book: QuestBook, quest: QuestDefinition) {
  return quest.requires?.every(flag => book.flags[flag]) ?? true;
}

export function questNode(book: QuestBook, quest: QuestDefinition) {
  const step = book.progress[quest.id] ?? quest.entry;
  return quest.nodes[quest.id === undertow.id && step === 'vault' && book.flags.vaultCleared ? 'report' : step];
}

export function questAt(book: QuestBook, player: Player) {
  if (player.ride !== 'foot') return null;
  let closest: (QuestEncounter & { label: string }) | null = null;
  let nearest = Infinity;
  for (const quest of springQuests) {
    if (!available(book, quest)) continue;
    const node = questNode(book, quest);
    if (!node) continue;
    for (const visit of node.visits) {
      const site = locations.get(visit.site);
      if (!site) continue;
      const distance = Math.hypot(player.x - site.x, player.z - site.z);
      if (distance > 2.55) continue;
      const floor = springHeightAt(site.x, site.z);
      if (Math.abs(player.y - floor) > 1.0 || !visibleFrom(player, site.x, site.z, floor)) continue;
      const score = distance - (book.tracked === quest.id ? 2.6 : 0);
      if (score >= nearest) continue;
      nearest = score;
      closest = { quest: quest.id, site: site.id, label: site.person ? `Talk to ${site.person.split(' · ')[0]}` : site.label };
    }
  }
  return closest;
}

export function questConversation(book: QuestBook, encounter: QuestEncounter) {
  const quest = chapters.get(encounter.quest);
  const site = locations.get(encounter.site);
  if (!quest || !site || !available(book, quest)) return undefined;
  const node = questNode(book, quest);
  const visit = node?.visits.find(visit => visit.site === site.id);
  if (!visit) return undefined;
  const receipt = book.lanternCheckpoint;
  const freightIntegrity = lanternDeliveredIntegrity(receipt);
  const cleanWeir = quest.id === commonDrawQuest.id && book.progress[quest.id] === 'receipt' && book.commonDrawCheckpoint?.delivered.proof === 10;
  const spareMirror = quest.id === loomQuest.id && node === quest.nodes.brief && (freightIntegrity ?? 0) >= loomSpareIntegrity;
  const detail = quest.id === lantern.id && book.progress[lantern.id] === 'delivery' && freightIntegrity !== undefined
    ? `${visit.detail} Freight arrived at ${freightIntegrity}% condition. The market pays ${lanternBasePay.market + lanternFreightBonus(receipt, true)} marks. Issuing it to the track crew pays ${lanternBasePay.crew + lanternFreightBonus(receipt, false)} marks and supplies their repairs. A delivery of ${loomSpareIntegrity}% or better brings Razan a spare mirror face.`
    : cleanWeir ? `${visit.detail} All ten measures arrived. Either order earns ${commonDrawSurplus} extra marks for the surplus.`
      : spareMirror ? `${visit.detail} Your freight came in at ${freightIntegrity}%. I set out a clean spare mirror face on the rack.` : visit.detail;
  return { quest, node, visit: detail === visit.detail ? visit : { ...visit, detail }, title: site.person ?? site.label };
}

export function questDecision(book: QuestBook, encounter: QuestEncounter, id: string, tick: number, benchProved = false) {
  const context = questConversation(book, encounter);
  const selected = context?.visit.choices.find(choice => choice.id === id);
  if (!context || !selected) return { book, notice: 'This task has already moved on.', stay: false };
  const { quest, node } = context;
  const missing = selected.needs?.some(flag => flag === 'firstDrawVerified' ? !benchProved
    : flag === 'hollowCleared' ? !book.flags.hollowCleared || book.hollowCheckpoint?.phase !== 'clear'
      : flag === 'threadglassCleared' ? !book.flags.threadglassCleared || book.threadglassCheckpoint?.phase !== 'clear'
        : flag === 'commonDrawCleared' ? !book.flags.commonDrawCleared || book.commonDrawCheckpoint?.phase !== 'clear'
          : flag === 'mothglassCleared' ? !book.flags.mothglassCleared || book.mothglassCheckpoint?.phase !== 'clear' : !book.flags[flag]);
  if (missing) return { book, notice: `One step is still missing. ${node.objective}`, stay: true };
  if (selected.take && book.cargo) return { book, notice: `Deliver your ${book.cargo.label.toLowerCase()} before taking another load.`, stay: true };
  if (selected.deliver && selected.deliver !== book.cargo?.id) return { book, notice: 'This station needs the item from the previous step.', stay: true };
  if (selected.next && selected.next !== 'done' && !quest.nodes[selected.next]) return { book, notice: node.objective, stay: true };
  const flags = { ...book.flags };
  for (const flag of selected.sets ?? []) flags[flag] = true;
  const route = selected.sets?.includes('kiteSky') ? 'sky' : selected.sets?.includes('kiteFoot') ? 'foot' : null;
  const nextExpedition = selected.sets?.includes('vaultResolved') ? ashglass.id : selected.sets?.includes('kilnResolved') ? orchard.id
    : selected.sets?.includes('orchardResolved') ? lantern.id : selected.sets?.includes('lanternResolved') ? loomQuest.id
      : selected.sets?.includes('loomResolved') ? gorgeQuest.id : selected.sets?.includes('gorgeResolved') ? crownQuest.id
        : selected.sets?.includes('crownResolved') ? marshQuest.id : selected.sets?.includes('marshResolved') ? marshFirstDrawQuest.id
          : selected.sets?.includes('firstDrawCommissioned') ? hollowBellQuest.id
            : selected.sets?.includes('hollowResolved') ? threadglassQuest.id
              : selected.sets?.includes('threadglassResolved') ? commonDrawQuest.id
                : selected.sets?.includes('commonDrawResolved') ? mothglassQuest.id : undefined;
  const bonus = selected.next !== 'done' ? 0 : quest.id === lantern.id ? lanternFreightBonus(book.lanternCheckpoint, id === 'market')
    : quest.id === commonDrawQuest.id && book.commonDrawCheckpoint?.delivered.proof === 10 ? commonDrawSurplus
      : quest.id === mothglassQuest.id && book.mothglassCheckpoint?.bloomed.length === 6 ? mothglassBonus : 0;
  const bothClaimsRead = quest.id === 'manifest' && (id === 'house' || id === 'contract') && flags.houseClaim && flags.buyerClaim;
  const nextTown = selected.next === 'done' ? nextCharterOrder({ flags, progress: book.progress }, quest.id) : undefined;
  return { book: {
    ...book,
    progress: { ...book.progress, [quest.id]: selected.next ?? book.progress[quest.id] ?? quest.entry },
    tracked: nextExpedition ?? nextTown ?? quest.id, flags, marks: book.marks + (selected.reward ?? 0) + bonus,
    cargo: selected.take ?? (selected.deliver ? null : book.cargo),
    course: route ? { route, gate: 0, startedAt: tick } : book.course,
    departedAt: flags.wagonDeparted && !book.flags.wagonDeparted ? tick : book.departedAt,
    gorgeDispatchedAt: flags.gorgeResolved && !book.flags.gorgeResolved ? tick : book.gorgeDispatchedAt,
    crownAllocatedAt: flags.crownResolved && !book.flags.crownResolved ? tick : book.crownAllocatedAt,
    marshReleasedAt: flags.marshResolved && !book.flags.marshResolved ? tick : book.marshReleasedAt,
    firstDrawCommissionedAt: flags.firstDrawCommissioned && !book.flags.firstDrawCommissioned ? tick : book.firstDrawCommissionedAt,
    hollowResolvedAt: flags.hollowResolved && !book.flags.hollowResolved ? tick : book.hollowResolvedAt,
    threadglassCheckpoint: flags.threadglassResolved ? undefined : book.threadglassCheckpoint,
    threadglassResolvedAt: flags.threadglassResolved && !book.flags.threadglassResolved ? tick : book.threadglassResolvedAt,
    commonDrawResolvedAt: flags.commonDrawResolved && !book.flags.commonDrawResolved ? tick : book.commonDrawResolvedAt,
    mothglassResolvedAt: flags.mothglassResolved && !book.flags.mothglassResolved ? tick : book.mothglassResolvedAt,
  } satisfies QuestBook, notice: bothClaimsRead ? 'Both claims are recorded. Take them to Kamal at the water reserve.'
    : bonus && quest.id === commonDrawQuest.id ? `${selected.notice} Clean draw bonus +${bonus} marks.`
      : bonus && quest.id === mothglassQuest.id ? `${selected.notice} Both seed lots bloomed. Seed bonus +${bonus} marks.` : selected.notice,
  stay: !selected.next && !selected.sets?.length };
}

export function questDestination(book: QuestBook, player: Pick<Player, 'x' | 'z'>): QuestWaypoint | undefined {
  const quest = book.tracked ? chapters.get(book.tracked) : undefined;
  if (!quest) return undefined;
  if (quest.id === undertow.id && book.progress.undertow === 'vault' && !book.flags.vaultCleared) return undertowApproach(player);
  if (quest.id === ashglass.id && book.progress.ashglass === 'kiln' && !book.flags.kilnCleared) return ashglassPortal;
  if (quest.id === orchard.id && book.progress[orchard.id] === 'expedition' && !book.flags.orchardCleared) return orchardPortal;
  if (quest.id === lantern.id && book.progress[lantern.id] !== 'done') {
    return lanternApproach(player, book.progress[lantern.id] === 'expedition' && !book.flags.lanternCleared);
  }
  if (quest.id === loomQuest.id && book.progress[loomQuest.id] !== 'done') {
    return loomApproach(player, book.progress[loomQuest.id] === 'workshop' && !book.flags.loomCleared);
  }
  if (quest.id === gorgeQuest.id && book.progress[gorgeQuest.id] !== 'done') {
    return gorgeApproach(player, book.progress[gorgeQuest.id] === 'gorge' && !book.flags.gorgeCleared);
  }
  if (quest.id === crownQuest.id && book.progress[crownQuest.id] !== 'done') {
    return crownApproach(player, book.progress[crownQuest.id] === 'spillhouse' && !book.flags.crownCleared);
  }
  if (quest.id === marshQuest.id && book.progress[marshQuest.id] !== 'done') {
    return marshApproach(player, book.progress[marshQuest.id] === 'reserve' && !book.flags.marshCleared);
  }
  if (quest.id === hollowBellQuest.id && book.progress[hollowBellQuest.id] !== 'done') {
    return hollowApproach(player, book.progress[hollowBellQuest.id] === 'grotto' && !book.flags.hollowCleared);
  }
  if (quest.id === threadglassQuest.id && book.progress[threadglassQuest.id] !== 'done') {
    return threadglassApproach(player, book.progress[threadglassQuest.id] === 'archive' && !book.flags.threadglassCleared);
  }
  if (quest.id === commonDrawQuest.id && book.progress[commonDrawQuest.id] !== 'done') {
    return commonDrawApproach(player, book.progress[commonDrawQuest.id] === 'weir' && !book.flags.commonDrawCleared);
  }
  if (quest.id === mothglassQuest.id && book.progress[mothglassQuest.id] !== 'done') {
    return mothglassApproach(player, book.progress[mothglassQuest.id] === 'house' && !book.flags.mothglassCleared);
  }
  if (quest.id === 'kite') {
    const mark = nextCourseMark(book);
    if (mark) return mark;
  }
  const node = questNode(book, quest);
  const useful = node?.visits.filter(visit => visit.choices.some(choice => choice.next || !choice.sets?.every(flag => book.flags[flag]))) ?? [];
  const ready = useful.filter(visit => visit.choices.some(choice => !choice.needs?.some(flag => !book.flags[flag])));
  const possible = (ready.length ? ready : useful).map(visit => locations.get(visit.site)).filter(site => site !== undefined);
  const westClaim = quest.id === 'manifest' && player.x <= 4 ? possible.find(site => site.id === 'manifest-petition') : undefined;
  const destination = westClaim ?? possible.sort((a, b) => Math.hypot(a.x - player.x, a.z - player.z) - Math.hypot(b.x - player.x, b.z - player.z))[0];
  if (destination?.id === 'manifest-petition' && player.z > 43.55) {
    if (player.x < -1.1 && player.z > 46.1 && player.z < 57.35) return { x: Math.max(-14.5, player.x), z: 57.8, via: 'South side of the guest court' };
    return Math.abs(player.x) > 1.1 && player.z > 57.35 ? { x: 0, z: player.z, via: 'Terrace road' }
      : { x: 0, z: 43.05, via: 'North terrace turn toward the green guest door' };
  }
  if (destination && quest.id === 'manifest') return manifestPath(player, destination) ?? destination;
  if (destination && quest.id === 'intake') return intakeCharterPath(player, destination) ?? destination;
  return destination;
}
