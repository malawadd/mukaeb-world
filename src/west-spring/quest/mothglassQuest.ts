import type { Point } from '../../free-roam/sim/types';
import { commonDrawApproach } from './commonDrawQuest';
import { advance as go, chapter as at, type QuestDefinition, type QuestSite, type QuestWaypoint } from './questTypes';

export const mothglassKeeper: QuestSite = { id: 'mothglass-laleh', label: 'Lantern garden', person: 'Laleh · Seed steward',
  outfit: 'grower', tone: 0x7588ae, x: 97.45, z: -8.25 };
export const mothglassPortal = { x: 96.35, z: -12.65 };
export const mothglassMouth = { x: mothglassPortal.x, z: mothglassPortal.z + 1.6 };
export const mothglassBenchApproach = { x: 96.2, z: -8.37 };
export const mothglassBonus = 8;

export function mothglassApproach(player: Point, entering: boolean): QuestWaypoint {
  const { x, z } = player;
  if (x < 83 || z > 18) return commonDrawApproach(player, false);
  if (z > 1.66 && x < 95.7) {
    return Math.abs(x - 89.65) > .48 && z > 5.8 ? { x: 89.65, z: Math.max(z, 6.65), via: 'Open west arcade' }
      : { x: 89.65, z: 1.04, via: 'Through the open west arcade' };
  }
  if (z > -1.96) return { x: 96.25, z: -2.13, via: 'East along the dry reed walk' };
  if (x < 95.65) {
    return z < -6.71 ? { x, z: -6.49, via: 'South of the feed wall' }
      : { x: 96.25, z: Math.min(-6.49, z), via: 'East along the dry apron' };
  }
  if (z > -7.95) return { ...mothglassBenchApproach, via: 'Indigo lanterns on the garden lane' };
  return entering ? mothglassPortal : mothglassKeeper;
}

const site = mothglassKeeper.id;
export const mothglassQuest: QuestDefinition = {
  id: 'mothglass-house', title: 'The Night Harvest', entry: 'brief', requires: ['commonDrawResolved'],
  summary: 'Use the newly watered glasshouse to raise a seed lot for West Spring’s dyers or orchard.',
  nodes: {
    brief: at('Meet Laleh beside the indigo lanterns east of Nadira’s yard.', site,
      'Both seed houses have water again. The Veilwing will follow the lamps, and the flowers only open for their own color. The shade shutter covers the far bed exposed by the new shift. Bring the dyers a west lot or the orchard an east lot, and I’ll start a working bed here. Open every bloom and I can pay for the extra viable seed.',
      go('join', 'Take Laleh’s night harvest order', 'house', 'Enter Mothglass House under the indigo arch.', { sets: ['mothglassAccepted'] })),
    house: at('Pollinate a seed lot and bring its signed tally to Laleh.', site,
      'Tamin can shelter the far bed while you work the glass and the prism. Follow the lamp’s beam to see which flowers have opened.',
      { id: 'review', label: 'Review the harvest order', notice: 'The indigo arch is beyond the seed bench.' }),
    dye: at('Sign the dyers’ seed tally at Laleh’s bench.', site,
      'This is the west lot. We can use its blue blossoms to set dye and color the spring’s freight cloth. I’ll leave the first drying rack beside the garden.',
      go('dye', 'Issue seed to the dyers', 'done', 'Laleh opened the indigo seed bed and hung the dyers’ first cloth.',
        { needs: ['mothglassCleared'], sets: ['mothglassResolved', 'mothglassDyed'], reward: 56 })),
    orchard: at('Sign the orchard seed tally at Laleh’s bench.', site,
      'This is the east lot. The orchard can use Copperbells to feed the night pollinators between fruit shifts. I’ll pot the first nursery row here.',
      go('orchard', 'Issue seed to the orchard', 'done', 'Laleh planted the amber nursery and set out its first tray of Copperbell starts.',
        { needs: ['mothglassCleared'], sets: ['mothglassResolved', 'mothglassOrchard'], reward: 56 })),
  },
};
