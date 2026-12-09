import { ashglassPortal } from './quest/ashglassQuest';
import { crownPortal } from './quest/crownQuest';
import { gorgePortal } from './quest/gorgeQuest';
import { hollowPortal } from './quest/hollowBellQuest';
import { lanternPortal } from './quest/lanternQuest';
import { loomPortal } from './quest/loomQuest';
import { marshPortal } from './quest/marshQuest';
import { orchardPortal } from './quest/orchardQuest';
import { threadglassPortal } from './quest/threadglassQuest';
import { commonDrawPortal } from './quest/commonDrawQuest';
import { mothglassPortal } from './quest/mothglassQuest';
import type { QuestBook } from './quest/questTypes';
import { undertowPortal } from './quest/undertowQuest';

export const expeditions = {
  undertow: { title: 'Undertow Vault', portal: undertowPortal, accept: 'vaultAccepted', clear: 'vaultCleared', objective: 'Show the intake key to Hafsa on Caravan Terrace.' },
  ashglass: { title: 'Ashglass Kiln', portal: ashglassPortal, accept: 'kilnAccepted', clear: 'kilnCleared', objective: 'Bring the fired seals to Faris at Kiln Court.' },
  'orchard-below': { title: 'The Orchard Below', portal: orchardPortal, accept: 'orchardAccepted', clear: 'orchardCleared', objective: 'Return the rootstock tray to Nahla in the lower orchard.' },
  'lantern-spur': { title: 'The Lantern Spur', portal: lanternPortal, accept: 'lanternAccepted', clear: 'lanternCleared', objective: 'Issue the delivered freight with Hadi at the market desk.' },
  'glass-loom': { title: 'The Glass Loom', portal: loomPortal, accept: 'loomAccepted', clear: 'loomCleared', objective: 'Take the finished glaze to Razan in the kiln forecourt.' },
  'wicker-gorge': { title: 'Wicker Gorge', portal: gorgePortal, accept: 'gorgeAccepted', clear: 'gorgeCleared', objective: 'Report the proven crossing to Suhail at the Kite Yard.' },
  'silt-crown': { title: 'Silt Crown Spillhouse', portal: crownPortal, accept: 'crownAccepted', clear: 'crownCleared', objective: 'Bring the proved water allocation to Salma at the spillhouse ledger.' },
  'first-light': { title: 'First Light Reserve', portal: marshPortal, accept: 'marshAccepted', clear: 'marshCleared', objective: 'Report the proved shoal passage to Yasra at the reed landing.' },
  'hollow-bell': { title: 'Hollow Bell Grotto', portal: hollowPortal, accept: 'hollowAccepted', clear: 'hollowCleared', objective: 'Bring the paired seed lot to Talya by the violet pennant.' },
  'threadglass-archive': { title: 'Threadglass Archive', portal: threadglassPortal, accept: 'threadglassAccepted', clear: 'threadglassCleared',
    objective: 'Take the original charter folio west to Suri’s imprint shop.' },
  'common-draw': { title: 'Charter Weir', portal: commonDrawPortal, accept: 'commonDrawAccepted', clear: 'commonDrawCleared',
    objective: 'Take the measured ledger back to Nadira at the blue crest flags.' },
  'mothglass-house': { title: 'Mothglass House', portal: mothglassPortal, accept: 'mothglassAccepted', clear: 'mothglassCleared',
    objective: 'Take the seed tally to Laleh at the indigo garden bench.' },
} as const;

export type Expedition = keyof typeof expeditions;
export const expeditionIds = Object.keys(expeditions) as Expedition[];

export function expeditionRecord(book: QuestBook, id: Expedition) {
  if (id === 'mothglass-house') return book.mothglassCheckpoint?.phase === 'clear' ? book.mothglassCheckpoint.site === 'west' ? 'dye' : 'orchard' : null;
  if (id === 'common-draw') return book.commonDrawCheckpoint?.phase === 'clear' ? 'receipt' : null;
  if (id === 'threadglass-archive') return book.threadglassCheckpoint?.phase === 'clear' ? 'receipt' : null;
  if (id === 'hollow-bell') return book.hollowCheckpoint?.phase === 'clear' ? 'receipt' : null;
  if (id === 'first-light') return book.marshCheckpoint?.outcome ?? null;
  if (id === 'silt-crown') return book.crownCheckpoint?.outcome ?? null;
  if (id === 'wicker-gorge') return book.gorgeCheckpoint?.phase === 'clear' ? book.gorgeCheckpoint.outcome : null;
  if (id === 'glass-loom') return book.loomCheckpoint?.phase === 'clear' ? book.loomCheckpoint.grade === 'paired' ? 'export' : 'repair' : null;
  if (id === 'lantern-spur') return 'delivery';
  return undefined;
}
