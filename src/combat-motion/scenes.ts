import { action as a, mark as m, move as p, prop, track as t } from '../creatures/encounterModel';
import { combatScene } from './sceneModel';
import { peopleScenes } from './scenesPeople';
import { wildlifeScenes } from './scenesWildlife';

export type { CombatRole, CombatScene, EffectBeat, SpellBeat, StrikeBeat } from './sceneModel';

const spellLane = combatScene({
  id: 'spell-lane', label: 'Spell lane · Target, cover, receiver', frames: 166,
  view: { width: 13.5, height: 7.2, targetY: 1.4 },
  description: 'Release a bolt at the sentry, step into the next lane to test the cover, then light the receiver from the hand’s release point.',
  roles: { player: 'player', sentry: 'ochre-bandit' },
  props: [prop('wall', 0, 0, 4.82), prop('receiver', 3.1, 0, 5.1), prop('scrub', -4.38, 0, 3.75)],
  tracks: [
    t('player', 'traveler', [p(0, -3.1, 0, .64, 0), p(37, -3.1, 0, .64, 0), p(38, -3.1, 0, .64, 2),
      p(58, 0, 0, .64, 2), p(59, 0, 0, .64, 0), p(94, 0, 0, .64, 0), p(95, 0, 0, .64, 2),
      p(115, 3.1, 0, .64, 2), p(116, 3.1, 0, .64, 0)],
      [a(0, 'cast-aim'), a(8, 'cast-bolt'), a(30, 'cast-aim'), a(38, 'run'), a(59, 'cast-aim'),
        a(65, 'cast-bolt'), a(87, 'cast-aim'), a(95, 'run'), a(116, 'cast-aim'), a(122, 'cast-bolt'), a(144, 'idle')]),
    t('sentry', 'traveler', [p(0, -3.1, 0, 4.9, 4)], [a(0, 'sword-ready')]),
  ],
  cues: [m(8, 'Ember gather'), m(17, 'Ember release'), m(38, 'Move to cover lane'), m(74, 'Frost release'),
    m(95, 'Move to receiver lane'), m(131, 'Receiver shot release')],
  strikes: [],
  casts: [{ actor: 'player', start: 8, spell: 'ember-bolt', outcome: 'hit', target: 'sentry' },
    { actor: 'player', start: 65, spell: 'frost-shard', outcome: 'wall', point: [0, 1.26, 4.74] },
    { actor: 'player', start: 122, spell: 'ember-bolt', outcome: 'receiver', point: [3.1, .69, 4.82] }],
});

export const combatScenes = [...peopleScenes, ...wildlifeScenes, spellLane] as const;
