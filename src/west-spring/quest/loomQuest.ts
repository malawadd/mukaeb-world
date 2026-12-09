import type { Point } from '../../free-roam/sim/types';
import { advance as go, chapter as at, type QuestDefinition, type QuestWaypoint } from './questTypes';

const razanDesk = { x: 97, z: 42 };
export const loomPortal = { x: 98.7, z: 35.72 };
const forecourtArrival = { x: 95.5, z: 39.45, via: 'Open kiln court' };
export const loomReturnWalk = { x: 95.65, z: loomPortal.z, via: 'West along the stair landing' };
const marketTurn = { x: 15.42, z: 55.69, via: 'Terrace loading corner' }, marketExit = { x: 34.15, z: 47.06, via: 'East market exit' };
const rampSouth = { x: 34.1, z: 37.75, via: 'Service cut' }, rampEast = { x: 55.15, z: 37.75, via: 'Service cut' };
const kilnStreet = { x: 55.15, z: 26.65, via: 'Kiln road' }, kilnTurn = { x: 86.8, z: 27.3, via: 'North kiln arcade' };

export function serviceCutApproach({ x, z }: Point): QuestWaypoint | undefined {
  if (x < 33.85 || x >= 54.85 || z < 32 || z > 38.3) return;
  if (z < 36.65 && x >= 39.25 && x <= 45.15) return { x: 38.64, z, via: 'Around the awning posts' };
  if (Math.abs(z - 37.75) > .43) return { x, z: 37.75, via: 'Center of the paved service cut' };
}

export function loomApproach(player: Point, entering: boolean): QuestWaypoint {
  if (entering) return player.z < 37.1 ? loomPortal : { x: 97.2, z: 35.72, via: 'North stairs' };
  const { x, z } = player;
  if (x < 14.75 && z > 56.23) return { ...marketTurn, x, via: 'North along the terrace road' };
  if (x < 14.75 && z > 48.5) return marketTurn;
  if (x < 24.1 && z > 47.31) return x > 16.05 ? marketTurn : { ...marketTurn, z: marketExit.z, via: 'Market loading aisle' };
  if (x < 33.85 && z > 38.3) return marketExit;
  if (x >= 45.5 && x < 51.45 && z >= 24 && z < 36.55) {
    return Math.abs(x - 49.75) > .25 ? { x: 49.75, z, via: 'Open side of the orchard gate' }
      : { x: 49.75, z: 37.75, via: 'South around the orchard gate' };
  }
  const serviceCut = serviceCutApproach(player);
  if (serviceCut) return serviceCut;
  if (x < 54.85 && z > 38.07) return x < 35 ? rampSouth : { ...rampEast, x };
  if (x < 54.85 && z > 28.75) return rampEast;
  if (x < 61.05 && z > 28.75) return kilnStreet;
  if (x < 67 && z > 32.6) return { ...kilnStreet, x };
  if (x < 86.4 && z < 32.7) return kilnTurn;
  if (x < 90 && z < 38.85) return { x: 87.2, z: 39.35, via: 'Kiln forecourt approach' };
  if (x >= 96.30 && z >= 34.6 && z < 37.3) return loomReturnWalk;
  if (x >= 94.8 && x < 96.30 && z >= 34.6 && z < 39.2) return forecourtArrival;
  if (x >= 94.8 && x < 98.4 && z < 46.7) return razanDesk;
  return forecourtArrival;
}

const potter = 'charter-kiln';
export const loomQuest: QuestDefinition = {
  id: 'glass-loom', title: 'The Glass Loom', entry: 'brief', requires: ['lanternResolved'],
  summary: 'Get Razan’s daylight press working and send a real glazed lot to a West Spring worksite.',
  nodes: {
    brief: at('Follow the public road east to Razan’s open forecourt by the kilns.', potter,
      'The new freight is in. We can run the old daylight press again, but the mirror faces are dusty and a mica moth is feeding near the shutters. Izel knows the light rail and Idris can tend the press. We need a third hand. The blue-and-amber stair is up the open aisle, north of this bench.',
      go('join', 'Take the daylight press commission', 'workshop', 'Follow the blue-and-amber stair into the Glass Loom.', { sets: ['loomAccepted'] })),
    workshop: at('Run the daylight press and bring the finished lot to Razan.', potter,
      'Start with a proof blank. Both tools and hands can redirect the same beam. A made impression will hold if the light goes out.',
      { id: 'brief', label: 'Review the press order', notice: 'The blue-and-amber stair is north of this bench.' }),
    export: at('Head west off the stair landing, then turn south at the amber tiles to reach Razan.', potter,
      'The amber and blue impressions met on the blank. The jar sellers can fill a matched order with this batch.',
      go('ship', 'Issue the paired lot to the jar sellers', 'done', 'Razan issued the export lot and put a matched jar on display.',
        { sets: ['loomPaired', 'loomResolved'], reward: 32, needs: ['loomCleared'] })),
    repair: at('Take the stair landing west, then turn south at the amber tiles to reach Razan.', potter,
      'The single mark is clean enough for the repair crew to use. I’ll keep the sample and show the apprentices how to read its edge.',
      go('repair', 'Issue the repair tiles to the kiln crew', 'done', 'Razan issued the repair tiles and set aside a sample at the bench.',
        { sets: ['loomRepair', 'loomResolved'], reward: 21, needs: ['loomCleared'] })),
  },
};
