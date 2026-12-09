import type { Point } from '../../free-roam/sim/types';
import { threadglassApproach } from './threadglassQuest';
import { advance as go, chapter as at, type QuestDefinition, type QuestSite, type QuestWaypoint } from './questTypes';

export const commonDrawPortal = { x: 88.5, z: -11.85 };
export const commonDrawKeeper: QuestSite = { id: 'common-draw-nadira', label: 'Charter Weir yard', person: 'Nadira · Water steward',
  outfit: 'keeper', tone: 0x698376, x: 90.42, z: -8.1 };
export const weirTurn = { x: 90.42, z: -.82 };
export const weirMouth = { x: 88.58, z: -10.8 };

export function commonDrawApproach(player: Point, entering: boolean): QuestWaypoint {
  const { x, z } = player;
  if (z > 8 && x < 97.5) return threadglassApproach(player, false);
  if (z > 1.22 && x > 101.6) return { x, z: 1.02, via: 'Dry walk north of the planters' };
  if (x > 90.72 && z > -4.65) {
    return z > -.51 ? { x, z: weirTurn.z, via: 'North side of the reed walk' }
      : { ...weirTurn, z, via: 'West to the blue crest flags' };
  }
  if (x > 90.72 && z > -7.6) return { x: 90.42, z, via: 'Blue crest flags at the water path' };
  if (z > -6.25) return { ...commonDrawKeeper, via: 'North along the old feeder' };
  if (!entering && z < -9.0 && x < 90.0) return { x: commonDrawKeeper.x, z, via: 'East along the dry apron' };
  return entering ? (x > 89.15 ? { ...weirMouth, via: 'Between the twin spouts' } : commonDrawPortal) : commonDrawKeeper;
}

export const commonDrawSurplus = 7;

export const commonDrawQuest: QuestDefinition = {
  id: 'common-draw', title: 'The Common Draw', entry: 'brief', requires: ['threadglassResolved'],
  summary: 'Put the charter to work. Prove a measured water share for the public basin and the orchard, then certify the weir through a live draw.',
  nodes: {
    brief: at('Find Nadira at the blue crest flags north of the reed walk.', commonDrawKeeper.id,
      'Suri’s folio tells us which gate opens first. The public basin waits on the trough branch and the orchard needs a second charge. Prime the cistern, measure both shares, and show that the old weir holds when the Sluice Ram crosses. Asha tends the wheel and Bekir keeps the gauges. Bring all ten proof measures and you earn the clean draw bonus.',
      go('join', 'Take the charter water order', 'weir', 'Enter Charter Weir between the twin spouts.', { sets: ['commonDrawAccepted'] })),
    weir: at('Prove both charter shares and return the measured ledger to Nadira.', commonDrawKeeper.id,
      'A pulse has a leading edge. Throw a lever before the water reaches its fork. If a charge spills, rearm the drum and try again. Follow the Ram’s head and hoof marks before choosing the direct run or the stone ledge.',
      { id: 'review', label: 'Review the charter water order', notice: 'Asha is waiting at the charging drum inside Charter Weir.' }),
    receipt: at('Sign both verified water shares with Nadira.', commonDrawKeeper.id,
      'Both shares hold. The trough will open first each day and the orchard will get its own measured turn. Who should get the first maintenance crew? The carriers can work the public cistern, or the growers can clear their youngest terraces before dusk.',
      go('refill', 'Start the public refill shift', 'done', 'Nadira posted both shares. Wafa is filling the public jars at the new trough.',
        { needs: ['commonDrawCleared'], sets: ['commonDrawResolved', 'commonDrawRefill'], reward: 62 }),
      go('orchard', 'Start the orchard maintenance shift', 'done', 'Nadira posted both shares. Ilyas is clearing the young orchard runnels.',
        { needs: ['commonDrawCleared'], sets: ['commonDrawResolved', 'commonDrawOrchard'], reward: 62 })),
  },
};
