import type { Point } from '../../free-roam/sim/types';
import { loomApproach, serviceCutApproach } from './loomQuest';
import { advance as go, chapter as at, type QuestDefinition, type QuestWaypoint } from './questTypes';

export const gorgePortal = { x: 82.4, z: 10.5 };
const yard = { x: 78, z: 14 };

export function gorgeApproach(player: Point, entering: boolean): QuestWaypoint {
  if (entering) return gorgePortal;
  const { x, z } = player;
  const serviceCut = serviceCutApproach(player);
  if (serviceCut) return serviceCut;
  if (x < 73.5 && z > 22.5) return loomApproach(player, false);
  if (x > 89 && z > 32.3) return { x: 86.9, z: 37.25, via: 'Kiln forecourt exit' };
  if (z > 28.1 && x > 78.2) return { x: 86.85, z: 26.65, via: 'North kiln arcade' };
  if (z > 17.0 && Math.abs(x - 76.15) > .78) return { x: 76.15, z: Math.max(z, 20.3), via: 'Orchard road' };
  if (z > 16.45) return { x: 76.15, z: 16.0, via: 'Kite Yard approach' };
  return yard;
}

const reader = 'kite-base';
export const gorgeQuest: QuestDefinition = {
  id: 'wicker-gorge', title: 'Where the Kites Land', entry: 'brief', requires: ['loomResolved'],
  summary: 'Find a missing courier in Wicker Gorge and prove a route Suhail can keep open.',
  nodes: {
    brief: at('Follow the orchard road to Suhail’s Kite Yard.', reader,
      'Azra’s pennant came down without her. Meysa is at the observation shelf reading the cliff winds, and Ramin took a net to the receiving deck. Razan sent gear with the glaze order. Bring Azra down safely and tell me which line the yard can keep open. Go to the two pennants uphill behind me.',
      go('join', 'Take the Wicker Gorge rescue', 'gorge', 'Follow the paired windsocks to the gorge entrance northeast of the Kite Yard.', { sets: ['gorgeAccepted'] })),
    gorge: at('Fly Wicker Gorge, recover the courier, and return to Suhail.', reader,
      'Read the lifting cloth before you fly. A lighter frame turns and climbs faster. A cradle protects a hard landing. Every main crossing has a lower catch ledge.',
      { id: 'brief', label: 'Review the rescue', notice: 'The gorge entrance is at the paired windsocks.' }),
    express: at('Give Suhail the saddle route proof at the Kite Yard.', reader,
      'Our rider is home, and the saddle approach held. This is enough to send light orders through the short crossing. We can move the first one while the wind is still with us.',
      go('dispatch', 'Dispatch the first express courier', 'done', 'Suhail sent a courier with the first light order.',
        { sets: ['gorgeExpress', 'gorgeResolved'], reward: 38, needs: ['gorgeCleared'] })),
    refuge: at('Report the sheltered approach to Suhail at the Kite Yard.', reader,
      'Our rider made it down. The yard can keep the windward crossing supplied and send help through it when the saddle closes. The first carrier can take provisions to the watch now.',
      go('supply', 'Dispatch the refuge supply carrier', 'done', 'Suhail sent the first supply carrier through the windward approach.',
        { sets: ['gorgeRefuge', 'gorgeResolved'], reward: 32, needs: ['gorgeCleared'] })),
    cable: at('Bring the cable freight proof to Suhail at the Kite Yard.', reader,
      'Ramin’s signed record shows the lower line can carry a load safely. I can send heavier provisions through Catch Shelf and keep the saddle free for light frames.',
      go('haul', 'Open the cable freight service', 'done', 'Suhail sent a reinforced freight crate down the sheltered cable approach.',
        { sets: ['gorgeRefuge', 'gorgeCable', 'gorgeResolved'], reward: 35, needs: ['gorgeCleared'] })),
  },
};
