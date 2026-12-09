import type { Point } from '../../free-roam/sim/types';
import { gorgeApproach } from './gorgeQuest';
import { advance as go, chapter as at, type QuestDefinition, type QuestSite, type QuestWaypoint } from './questTypes';

export const crownDesk: QuestSite = { id: 'crown-salma', label: 'Spillhouse ledger', person: 'Salma · Lockkeeper',
  outfit: 'keeper', tone: 0x426c76, x: 95.6, z: 10.2 };
export const crownPortal = { x: 101.75, z: 7.6 };

export function crownApproach(player: Point, entering: boolean): QuestWaypoint {
  const { x, z } = player;
  if (x < 76 && z > 17) return gorgeApproach(player, false);
  if (x > 94.8 && x < 101.3 && z > 14.1 && z < 20.3) return { x: 103, z, via: 'Road around the signal depot' };
  if (x >= 101.3 && z > 13.3) return { x, z: 12.6, via: 'East service road' };
  if (z > 12.4) return { x: Math.min(94, x), z: 12, via: 'Blue lock road' };
  if (!entering) return crownDesk;
  if (x < 94.85) return { x: 94.95, z: 11, via: 'Spillhouse ledger' };
  return crownPortal;
}

export const crownQuest: QuestDefinition = {
  id: 'silt-crown', title: 'What the Flood Leaves', entry: 'brief', requires: ['gorgeResolved'],
  summary: 'Control the Siltback’s flood in the spillhouse and restore a water allocation West Spring can keep.',
  nodes: {
    brief: at('Find Salma at the spillhouse ledger, east of Suhail.', crownDesk.id,
      'The Siltback guards the old splitter. When it pounds the floor, loose ballast slides into the outlets. Jun tends the wheel and Safi calls the rails. The refuge brace helps the public draw and express freight helps the service vent. If Suhail sent a cable cradle, tether it on the return side to catch the reversing flow. Go through the split blue arch beside my ledger.',
      go('join', 'Take Salma’s spillhouse order', 'spillhouse', 'Follow blue paving to the split arch beside Salma’s ledger.', { sets: ['crownAccepted'] })),
    spillhouse: at('Prove a water allocation in the Silt Crown Spillhouse.', crownDesk.id,
      'The warning bell only starts the test. Watch the Siltback’s tail, the wheel marker and the tracks. Recover a lost weight from the stock bay. Take the signed pressure record back to me.',
      { id: 'brief', label: 'Review the two allocations', notice: 'Public water needs a strong stone brace. The service vent can use lighter ballast.' }),
    public: at('Sign the public water allocation with Salma.', crownDesk.id,
      'The public draw will fill this holding pool for seedling loads. The service workers will keep the old short shift while their channel rests. I can post the new water allotment now.',
      go('publish', 'Open the growers’ holding pool', 'done', 'Salma opened the teal draw. The growers’ pool is filling beside the ledger.',
        { sets: ['crownPublic', 'crownResolved'], needs: ['crownCleared'], reward: 42 })),
    service: at('Sign the service allocation with Salma.', crownDesk.id,
      'The service vent will keep the freight washing rack busy through a longer shift. The growers can still use the refuge’s stored water while we rest the public line.',
      go('publish', 'Open the freight washing rack', 'done', 'Salma opened the amber draw. The freight wash rack beside the ledger is working again.',
        { sets: ['crownService', 'crownResolved'], needs: ['crownCleared'], reward: 46 })),
  },
};
