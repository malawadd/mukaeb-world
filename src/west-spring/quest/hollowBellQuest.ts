import type { Point } from '../../free-roam/sim/types';
import { marshApproach } from './marshQuest';
import { advance as go, chapter as at, type QuestDefinition, type QuestSite, type QuestWaypoint } from './questTypes';

export const hollowPortal = { x: 106.8, z: 5.7 };
export const hollowKeeper: QuestSite = { id: 'hollow-talya', label: 'Dusk seed worktable', person: 'Talya · Nectar steward',
  outfit: 'grower', tone: 0x8263a2, x: 105.35, z: 2.95 };
export const hollowFooting = { x: 103.8, z: 1.32, via: 'Violet pennant beyond the reed walk' };

export function hollowApproach(player: Point, entering: boolean): QuestWaypoint {
  if (player.x < 92 || player.z > 8 && player.x < 101) return marshApproach(player, false);
  if (player.x < 101.5) return player.z > 1.65 || player.z < .82
    ? { x: player.x, z: 1.32, via: 'Dry walk beside the reed beds' } : hollowFooting;
  if (entering && player.x < 106.4 && player.z < 4.0) return { x: 106.85, z: 2.96, via: 'East around the planter' };
  if (!entering && player.x > 104.9 && player.z > 3.3) {
    return { x: 106.85, z: 2.96, via: 'Violet walk out of the grotto' };
  }
  return entering ? hollowPortal : hollowKeeper;
}

export const hollowBellQuest: QuestDefinition = {
  id: 'hollow-bell', title: 'The Hollow Bell', entry: 'brief', requires: ['firstDrawCommissioned'],
  summary: 'Read how the Veil Kite listens, guide it between two flowering beds, and bring its living seed back to West Spring.',
  nodes: {
    brief: at('Follow the dry reed walk east to Talya’s violet pennant.', hollowKeeper.id,
      'Yasra’s water is steady. Now the night flowers need a visitor. Our Veil Kite hears the bells between beds, but bright glass spooks it. Bring the lot from the First Draw. Neris will tend the shutters. Samir will take the finished lot at the return desk. Take the violet doorway behind the worktable.',
      go('join', 'Join Talya’s dusk crew', 'grotto', 'Follow the violet tiles to the Hollow Bell entrance.', { sets: ['hollowAccepted'] })),
    grotto: at('Guide the night pollinator and carry the paired seed lot back to Talya.', hollowKeeper.id,
      'Neris can shade either route. Let the two echo samples tell you what to try first. A startled animal will circle back to its roost.',
      { id: 'review', label: 'Review the pollination order', notice: 'The violet tiles run from this worktable to the grotto entrance.' }),
    receipt: at('Issue the matured seed lot at Talya’s worktable.', hollowKeeper.id,
      'Two flowers took cleanly. We can keep part of the reserve blooming beside the public walk, or send this lot to the market growers. Both buyers know which beds you proved.',
      go('public', 'Plant the public dusk garden', 'done', 'Talya opened the dusk garden. Nahla will carry the seed to the public beds.',
        { needs: ['hollowCleared'], sets: ['hollowGarden', 'hollowResolved'], reward: 41 }),
      go('trade', 'Pack the seed for local trade', 'done', 'Talya posted the seed lot. Omar will pack it at the loading table.',
        { needs: ['hollowCleared'], sets: ['hollowTrade', 'hollowResolved'], reward: 46 })),
  },
};
