import { ashglassPortal, ashglassSites } from './quest/ashglassQuest';
import { crownDesk, crownPortal } from './quest/crownQuest';
import { gorgePortal } from './quest/gorgeQuest';
import { hollowKeeper, hollowPortal } from './quest/hollowBellQuest';
import { lanternDesk, lanternPortal } from './quest/lanternQuest';
import { loomPortal } from './quest/loomQuest';
import { marshFirstDrawBench } from './quest/marshFirstDraw';
import { marshKeeper, marshPortal } from './quest/marshQuest';
import { orchardPortal } from './quest/orchardQuest';
import { imprintApproach, threadglassKeeper } from './quest/threadglassQuest';
import { commonDrawKeeper, weirMouth } from './quest/commonDrawQuest';
import { mothglassBenchApproach, mothglassMouth } from './quest/mothglassQuest';
import type { QuestBook } from './quest/questTypes';
import { undertowPortal, undertowSites } from './quest/undertowQuest';

function middleChapterRest(book: QuestBook) {
  const { flags, tracked } = book;
  if (tracked === 'ashglass' && flags.kilnAccepted && !flags.kilnResolved && book.ashglassCheckpoint) {
    return flags.kilnCleared ? { x: ashglassSites[0].x, z: 27.1, notice: 'Faris has a bench ready for the fired seals.' }
      : { x: ashglassPortal.x - 1.28, z: ashglassPortal.z + .45, notice: 'Your finished coats are recorded. Re-enter the copper arch.' };
  }
  if (tracked === 'orchard-below' && flags.orchardAccepted && !flags.orchardResolved && book.orchardCheckpoint) {
    return { x: orchardPortal.x - 1.45, z: orchardPortal.z, notice: flags.orchardCleared
      ? 'Take the lower orchard aisle west to Nahla with the tray.' : 'The orchard crew kept your work. Return through the split stone collar.' };
  }
  if (tracked === 'lantern-spur' && flags.lanternAccepted && !flags.lanternResolved && book.lanternCheckpoint) {
    return flags.lanternCleared ? { x: lanternDesk.x - 1.85, z: 47.1, notice: 'Hadi is waiting to issue the finished shipment.' }
      : { x: lanternPortal.x - 1.55, z: lanternPortal.z, notice: 'Your freight is still loaded. Use the rail door to resume.' };
  }
  if (tracked === 'glass-loom' && flags.loomAccepted && !flags.loomResolved && book.loomCheckpoint?.phase !== undefined &&
    book.loomCheckpoint.phase !== 'proof') {
    return { x: loomPortal.x - 1.5, z: loomPortal.z, notice: flags.loomCleared
      ? 'Take the north stair back to Razan with your glazed lot.' : 'The press kept your proof. Use the blue-and-amber stair to resume.' };
  }
  if (tracked === 'wicker-gorge' && flags.gorgeAccepted && !flags.gorgeResolved && book.gorgeCheckpoint?.surveyed) {
    return { x: gorgePortal.x - 1.35, z: gorgePortal.z, notice: flags.gorgeCleared
      ? 'Follow the two pennants downhill to Suhail’s Kite Yard.' : 'The route record is safe. Re-enter by the paired windsocks.' };
  }
}

export function expeditionRest(book: QuestBook) {
  if (book.tracked === 'mothglass-house' && book.flags.commonDrawResolved) {
    return book.flags.mothglassAccepted && !book.flags.mothglassCleared
      ? { ...mothglassMouth, notice: 'Laleh kept your pollinated beds. Re-enter the indigo arch.' }
      : { ...mothglassBenchApproach, notice: book.flags.mothglassResolved
        ? 'Laleh is tending the new seed lot.' : 'Laleh is waiting at the indigo seed bench.' };
  }
  if (book.tracked === 'common-draw' && book.flags.threadglassResolved) {
    return book.flags.commonDrawAccepted && !book.flags.commonDrawCleared
      ? { ...weirMouth, notice: 'The crew kept your proved shares. Re-enter Charter Weir to continue.' }
      : { x: commonDrawKeeper.x, z: commonDrawKeeper.z + .96, notice: book.flags.commonDrawResolved
        ? 'Both charter shares are posted at the weir yard.' : 'Nadira is waiting at the blue crest flags.' };
  }
  if (book.tracked === 'threadglass-archive' && book.flags.hollowResolved && !book.flags.threadglassResolved) {
    return book.flags.threadglassAccepted && !book.flags.threadglassCleared
      ? { ...imprintApproach, notice: 'The imprint crew kept your proof. Re-enter the copper-framed arch.' }
      : { x: threadglassKeeper.x - .7, z: threadglassKeeper.z + 1.28, notice: 'Suri is at the imprint shop.' };
  }
  if (book.tracked === 'hollow-bell' && book.flags.hollowAccepted && !book.flags.hollowResolved && book.hollowCheckpoint) {
    return book.flags.hollowCleared ? { x: hollowKeeper.x - .65, z: hollowKeeper.z, notice: 'Talya is waiting for the paired seed lot.' }
      : { x: hollowPortal.x - .85, z: hollowPortal.z - .8, notice: 'The grotto crew kept your proof. Use the violet entrance to resume.' };
  }
  if (book.tracked === 'silt-crown' && book.flags.crownAccepted && book.crownCheckpoint?.solved && !book.flags.crownResolved) {
    const cleared = !!book.flags.crownCleared, point = cleared ? crownDesk : crownPortal;
    return { x: point.x, z: point.z + 1.45, notice: cleared ? 'Salma is waiting for the proved allocation.'
      : 'Your secured sweeps are recorded. Re-enter the spillhouse to resume.' };
  }
  if (book.tracked === 'undertow' && book.flags.vaultAccepted && book.undertowCheckpoint && !book.flags.vaultResolved) {
    const cleared = !!book.flags.vaultCleared, point = cleared ? undertowSites[0] : undertowPortal;
    return { x: point.x, z: point.z + 1.15, notice: cleared ? 'Hafsa is waiting for the intake key.'
      : 'The crew kept your completed work. Re-enter Undertow Vault to resume.' };
  }
  if (book.tracked === 'first-light' && book.flags.marshAccepted && book.marshCheckpoint?.solved && !book.flags.marshResolved) {
    const cleared = !!book.flags.marshCleared, point = cleared ? marshKeeper : marshPortal;
    return { x: point.x, z: point.z + (cleared ? .50 : 1.18), notice: cleared ? 'Yasra is waiting for the proved passage.'
      : 'Your reserve work is recorded. Re-enter the green arch to resume.' };
  }
  if (book.tracked === 'first-light' && book.flags.crownResolved && !book.flags.marshAccepted) {
    return { x: 90.4, z: 9.3, notice: 'Follow the green flags beside the holding tanks to Yasra at the reed landing.' };
  }
  if (book.tracked === 'first-draw' && book.flags.marshResolved && !book.flags.firstDrawCommissioned) {
    return book.progress['first-draw'] === 'bench'
      ? { x: marshFirstDrawBench.x, z: marshFirstDrawBench.z - .70, notice: 'The bench is ready for another sample.' }
      : { x: marshKeeper.x, z: marshKeeper.z + .50, notice: 'Yasra is ready for the first working draw.' };
  }
  return middleChapterRest(book);
}
