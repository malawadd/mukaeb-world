import type { Point } from '../../free-roam/sim/types';
import { hollowApproach } from './hollowBellQuest';
import { advance as go, chapter as at, type QuestDefinition, type QuestSite, type QuestWaypoint } from './questTypes';

export const threadglassPortal = { x: 106.25, z: -2.05 };
export const threadglassKeeper: QuestSite = { id: 'threadglass-suri', label: 'Imprint shop', person: 'Suri · Charter engraver',
  x: 100.6, z: -1.32, tone: 0xa77d5a, outfit: 'artisan' };
export const imprintTurn = { x: 100.6, z: 1.05 };
export const imprintApproach = { x: 106.25, z: -.88 };

export function threadglassApproach(player: Point, entering: boolean): QuestWaypoint {
  const { x, z } = player;
  if (x < 97.8 || x < 101 && z > 6) return hollowApproach(player, false);
  if (z > 1.24 && x > 101.6) return { x, z: imprintTurn.z, via: 'Clear the planters before the west turn' };
  if (entering && x < 105.6) return { ...imprintApproach, via: 'Copper-framed track to the archive' };
  if (z > .32 && x > 101.6) return { ...imprintTurn, z, via: 'Reed walk west to the printed flag' };
  if (z > .25 && x < 99.95) return { ...imprintTurn, via: 'Printed flag beside the reed walk' };
  return entering ? threadglassPortal : threadglassKeeper;
}

export const threadglassQuest: QuestDefinition = {
  id: 'threadglass-archive', title: 'The Borrowed Footsteps', entry: 'brief', requires: ['hollowResolved'],
  summary: 'Record a trail that the Slate Warden can repeat. Recover the original charter plates so Suri can settle the right to draw from the Spring.',
  nodes: {
    brief: at('Find Suri by the printed flag on the north side of the reed walk.', threadglassKeeper.id,
      'The growers and the common trough both claim the first water. Their copies disagree. The original charter folio is under the archive’s north spool. The Slate Warden follows an impressed trail. Tarek keeps the recorder and Mina can travel to a plate latch. What Talya issued determines our lining.',
      go('join', 'Take Suri’s impression order', 'archive', 'The copper-framed door is east of Suri’s bench.', { sets: ['threadglassAccepted'] })),
    archive: at('Teach the Warden three routes and bring the original folio back.', threadglassKeeper.id,
      'Read both test strips by the return table. Record real footsteps through the plates and lock the final plate while the Warden is still on it. Use the same recording again after a missed latch, or cut a fresh line.',
      { id: 'review', label: 'Review the archive order', notice: 'The return table is inside the copper-framed entrance.' }),
    receipt: at('File the charter folio with Suri.', threadglassKeeper.id,
      'The marks agree. The public draw belongs to the trough, with a second draw weighed for the growers. Do we issue the certified copies to the public wardens, or send the first run to the market team for their jar weights?',
      go('public', 'Issue the public draw plates', 'done', 'Suri set the certified plates at the public reading desk.',
        { needs: ['threadglassCleared'], sets: ['threadglassResolved', 'threadglassPublic'], reward: 49 }),
      go('market', 'Issue the market weight plates', 'done', 'Suri posted the certified weights beside the market copying rack.',
        { needs: ['threadglassCleared'], sets: ['threadglassResolved', 'threadglassMarket'], reward: 52 })),
  },
};
