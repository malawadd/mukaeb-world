import type { Point } from '../../free-roam/sim/types';
import { advance as go, chapter as at, type QuestDefinition, type QuestSite } from './questTypes';
import type { LanternCheckpoint } from './lanternCheckpoint';

export const lanternPortal = { x: 18.9, z: 55.75 };
export const lanternDesk = { x: 17.65, z: 46.75 };
const amberTurn = { x: 15.45, z: 55.75 }, counterTurn = { x: 15.45, z: 47.1 };
export const lanternBasePay = { market: 24, crew: 21 } as const;
export const lanternSites: readonly QuestSite[] = [
  { ...lanternDesk, id: 'lantern-hadi', label: 'Hadi’s freight desk', person: 'Hadi · Freight clerk', tone: 0xad9a4c, outfit: 'courier' },
];

export function lanternApproach(player: Point, entering: boolean): Point {
  const inAisle = player.x >= 14.58 && player.x <= 16.22;
  if (entering) {
    if (player.z >= 54.86) return lanternPortal;
    return player.z <= 48.82 && !inAisle ? counterTurn : amberTurn;
  }
  if (player.z <= 48.42) return lanternDesk;
  if (inAisle) return counterTurn;
  if (player.z > 56.25 && player.x < 14.58) return { x: player.x, z: amberTurn.z };
  if (player.z >= 54.86) return amberTurn;
  if (player.x >= 11.6 && player.x < 14.58) return counterTurn;
  return { x: player.x, z: amberTurn.z };
}

export function lanternDeliveredIntegrity(receipt: LanternCheckpoint | undefined) {
  if (receipt?.room === 'matron' && receipt.cleared === 3) return receipt.cargo.integrity;
}

export function lanternFreightBonus(receipt: LanternCheckpoint | undefined, sale: boolean) {
  return Math.floor((lanternDeliveredIntegrity(receipt) ?? 0) / (sale ? 20 : 33));
}

export const lantern: QuestDefinition = {
  id: 'lantern-spur', title: 'The Lantern Spur', entry: 'brief', requires: ['orchardResolved'],
  summary: 'Move an orchard shipment down the Lantern Spur and clear the tram line for West Spring.',
  nodes: {
    brief: at('Follow the amber flags through the west aisle to Hadi’s freight desk at the market.', 'lantern-hadi',
      'Nahla has enough starts to send below. The lower storehouse stopped sending empties after glassbacks moved onto the old rail spur. Roya can take the switches and Zayd knows the lashings. I need someone at the tram handle. Follow the amber flags south along the west aisle, then turn east at the sleepers.',
      go('join', 'Take the Lantern Spur shipment', 'expedition', 'Follow the amber flags down the west aisle to the rail door.', { sets: ['lanternAccepted'] })),
    expedition: at('Restore the tram route and bring your freight receipt to Hadi.', 'lantern-hadi',
      'Check the load before your first curve. Roya can throw a switch from the service walk, and Zayd can help free a snagged tram.',
      { id: 'brief', label: 'Review the freight order', notice: 'The shift entrance is around the south end of the market wall.' }),
    delivery: at('Take the west aisle back to Hadi and issue the shipment at his desk.', 'lantern-hadi',
      'The freight came through with the tram. We can sort this lot for the market or issue the supplies to the crews keeping the line open. The receipt records the condition of what you brought.',
      go('market', 'Issue the freight for market sale', 'done', 'Hadi has listed the delivered crates at his market counter.',
        { sets: ['lanternMarket', 'lanternResolved'], reward: lanternBasePay.market, needs: ['lanternCleared'] }),
      go('crew', 'Issue the freight to the track crew', 'done', 'Hadi has set the delivered crates aside for Roya’s track crew.',
        { sets: ['lanternCrew', 'lanternResolved'], reward: lanternBasePay.crew, needs: ['lanternCleared'] })),
  },
};
