import { advance as go, chapter as at, type QuestDefinition, type QuestSite, type QuestWaypoint } from './questTypes';
import type { Point } from '../../free-roam/sim/types';
import { terraceGateLane } from './charterPaths';

export const undertowPortal = { x: 7.35, z: 65.55 };
export function undertowApproach(player: Point): QuestWaypoint {
  if (player.x >= 6.15 && player.x <= 9.35 && player.z > 64.25) return { ...undertowPortal, via: 'Teal runner to the vault door' };
  if (player.x < 6.15 && player.z < terraceGateLane - .45) return { x: player.x, z: terraceGateLane, via: 'South around the stone post' };
  return { x: undertowPortal.x, z: terraceGateLane, via: 'Open gap beside the teal runner' };
}
export const undertowSites: readonly QuestSite[] = [
  { id: 'undertow-hafsa', x: -3.4, z: 70.1, label: 'Expedition slate', person: 'Hafsa · Vault steward', tone: 0x316b76, outfit: 'keeper' },
];

export const undertow: QuestDefinition = {
  id: 'undertow', title: 'Below the Water Line', entry: 'brief',
  summary: 'Bring a three-person crew into the buried works, rescue a brineback, and return with the intake key.',
  nodes: {
    brief: at('Meet Hafsa by the brass expedition slate on Caravan Terrace.', 'undertow-hafsa',
      'A brineback pup disappeared in the old intake. Tovan can run the head valves. Mira knows when a frightened pup will bolt. I need a third pair of hands. The turquoise door is across the terrace, inside the yard.',
      go('join', 'Join the Undertow expedition', 'vault', 'Cross the terrace through the gap south of Sana’s desk, then follow the teal runner to the door.', { sets: ['vaultAccepted'] })),
    vault: at('Enter Undertow Vault from the teal runner inside the terrace yard.', 'undertow-hafsa',
      'Come back with the intake key and tell me what you found below. Tovan can reset a closed gate from the last room you reached.',
      go('report', 'Show Hafsa the intake key', 'verdict', 'The expedition is back. Choose how the old intake serves West Spring.', { needs: ['vaultCleared'] })),
    report: at('Bring the intake key to Hafsa at Caravan Terrace.', 'undertow-hafsa',
      'The pup is safe and the intake key is back. Show me the key so we can decide which water comes through first.',
      go('report', 'Show Hafsa the intake key', 'verdict', 'The expedition is back. Choose how the old intake serves West Spring.', { needs: ['vaultCleared'] })),
    verdict: at('Decide what the repaired intake serves.', 'undertow-hafsa',
      'The key opens the reed regulator. We can keep the flooded nursery quiet for the brinebacks, or send its spare water to the growers. Either way, Mira brings the pup above ground for the next shift.',
      go('nursery', 'Reserve the quiet nursery for the brinebacks', 'done', 'Mira opened the nursery. Faris needs replacement seals at Kiln Court.',
        { sets: ['vaultNursery', 'vaultResolved'], reward: 12 }),
      go('garden', 'Open the growers’ spare water line', 'done', 'The new branch feeds a garden bed. Faris needs replacement seals at Kiln Court.',
        { sets: ['vaultGarden', 'vaultResolved'], reward: 15 })),
  },
};
