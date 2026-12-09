import type { Point } from '../../free-roam/sim/types';
import { crownApproach } from './crownQuest';
import { advance as go, chapter as at, type QuestDefinition, type QuestSite, type QuestWaypoint } from './questTypes';

export const marshKeeper: QuestSite = { id: 'marsh-yasra', label: 'Reed reserve landing', person: 'Yasra · Reed keeper',
  outfit: 'grower', tone: 0x527956, x: 94.7, z: .85 };
export const marshPortal = { x: 101.9, z: -2.9 };

export function marshApproach(player: Point, entering: boolean): QuestWaypoint {
  const { x, z } = player;
  if (x < 86 && z > 15) return crownApproach(player, false);
  if (entering) {
    if (x < 99.2) return z < .95 ? { x, z: 1.32, via: 'Dry walk outside the reed beds' }
      : { x: 99.55, z: 1.32, via: 'Dry landing path to the green arch' };
    return marshPortal;
  }
  if (z > 8.4 && x > 90.8) return { x: 90.4, z: Math.max(9.3, z), via: 'West of Salma’s holding tanks' };
  if (z > 1.8 && x <= 92) return { x: 90.4, z: 1.22, via: 'Reed reserve path' };
  if (z > 1.8) return { x: 90.4, z, via: 'Around the holding tanks' };
  if (x > 100.92 && z < 1.17) return { x: 100.75, z: Math.max(z, -1.68), via: 'West side of the reserve arch' };
  if (x > 97.45 && z < 1.06) return { x, z: 1.23, via: 'Turn down to the dry reed walk' };
  if (x > 97.45) return { x: 96.98, z: 1.23, via: 'Stay west on the dry reed walk' };
  return marshKeeper;
}

export const marshQuest: QuestDefinition = {
  id: 'first-light', title: 'The Marsh at First Light', entry: 'brief', requires: ['crownResolved'],
  summary: 'Restore the reed filter, punt a tray of live seedlings across the reserve, and steer the shoals to safety.',
  nodes: {
    brief: at('Find Yasra at the Reed Reserve Landing beyond Salma’s holding tanks.', marshKeeper.id,
      'The water can reach the reserve again, but the Root Heron has fixed its feeding ground over our clogged intake. Set a clacker floating and let it pull the clog loose. Leena tends the gates and Fadil watches for ripples. Bring the seed raft through before we release the shoal. I need a tested outlet before I can post the next season’s work.',
      go('join', 'Take Yasra’s first-light commission', 'reserve', 'Follow the reeds to the green-and-cream flood arch.', { sets: ['marshAccepted'] })),
    reserve: at('Clear the reserve, land the seed raft and guide the shoal.', marshKeeper.id,
      'The shell’s weight and the gate determine which bed it reaches. Paddle across the tow marks, then leave the raft at the far dock. Give the young fish water they can swim against.',
      { id: 'brief', label: 'Review the reserve commission', notice: 'The entry is under the green-and-cream flood arch.' }),
    nursery: at('Record the sheltered shoal passage with Yasra.', marshKeeper.id,
      'The fish followed your sheltered passage. I’ll keep the reed nursery open and have the crew raise new refuge beds. We’ll carry extra produce by hand until the main run fills again.',
      go('sign', 'Open the reed nursery', 'done', 'Yasra hung the nursery pennant. The reed crew has a steady shoal to tend.',
        { sets: ['marshNursery', 'marshResolved'], needs: ['marshCleared'], reward: 54 })),
    growers: at('Record the orchard-feeder passage with Yasra.', marshKeeper.id,
      'The shoal reached the feeder’s quiet bend. I can send water and starter trays to the growers while keeping a pool open beside their racks.',
      go('sign', 'Open the orchard feeder', 'done', 'Yasra opened the orchard feeder. The first starter trays are going out.',
        { sets: ['marshGrowers', 'marshResolved'], needs: ['marshCleared'], reward: 58 })),
  },
};
