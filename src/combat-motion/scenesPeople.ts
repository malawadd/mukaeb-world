import { action as a, mark as m, move as p, prop, track as t } from '../creatures/encounterModel';
import { combatScene, strike } from './sceneModel';

const duel = { width: 9.5, height: 5.8, targetY: 1.35 };
const roadside = { width: 11.5, height: 6.5, targetY: 1.3 };
const sparGap = 2.55;

export const peopleScenes = [
  combatScene({
    id: 'dad-spacing', label: 'Dad · Sword spacing', frames: 109, view: duel,
    description: 'Try the same outward cut from the starting mark and again after a retreat. Change the gap to find the edge of each style’s reach.',
    roles: { player: 'player', dad: 'father' }, gap: { target: 'dad', initial: sparGap },
    props: [prop('salt', -1.45, 0, 0), prop('salt', -1.45, 0, sparGap), prop('lantern', -2.5, 0, 2.88)],
    tracks: [
      t('player', 'traveler', [p(0, 0, 0, 0, 0), p(46, 0, 0, 0, 0), p(66, 0, 0, -1.24, 0)],
        [a(0, 'sword-ready'), a(14, 'sword-slash-out'), a(36, 'sword-ready'), a(46, 'guard-backpedal'),
          a(70, 'sword-ready'), a(77, 'sword-slash-out'), a(99, 'sword-ready')]),
      t('dad', 'traveler', [p(0, 0, 0, sparGap, 4)], [a(0, 'sword-ready')]),
    ],
    cues: [m(0, 'Starting marks'), m(14, 'Draw back'), m(24, 'First reach test'), m(46, 'Step back'),
      m(77, 'Repeat the cut'), m(87, 'Second reach test'), m(99, 'Return to ready')],
    strikes: [strike('player', 'dad', 24, { reaction: 'flinch' }), strike('player', 'dad', 87, { reaction: 'flinch' })],
  }),
  combatScene({
    id: 'dad-guard', label: 'Dad · Guard, parry, riposte', frames: 140, view: duel,
    description: 'Raise the shield against Dad’s overhead, shift the stance, then deflect his next cut and riposte into the opening.',
    roles: { player: 'player', dad: 'father' }, gap: { target: 'dad', initial: sparGap },
    props: [prop('salt', -1.7, 0, .15), prop('lantern', 2.5, 0, 2.8)],
    tracks: [
      t('player', 'traveler', [p(0, 0, 0, 0, 0), p(53, 0, 0, 0, 0), p(76, -.63, 0, 0, 0),
        p(98, -.63, 0, 0, 0), p(110, -.63, 0, .21, 0)],
        [a(0, 'sword-ready'), a(8, 'guard-raise'), a(23, 'guard-hold'), a(53, 'guard-strafe-left'),
          a(77, 'guard-hold'), a(86, 'guard-parry'), a(99, 'sword-riposte'), a(120, 'sword-ready')]),
      t('dad', 'traveler', [p(0, 0, 0, sparGap, 4), p(61, 0, 0, sparGap, 4), p(82, -.63, 0, sparGap, 4)],
        [a(0, 'sword-ready'), a(12, 'sword-heavy-overhead'), a(48, 'sword-ready'), a(61, 'strafe-right'),
          a(83, 'sword-slash-out'), a(105, 'sword-ready')]),
    ],
    cues: [m(8, 'Raise shield'), m(19, 'Guard ready'), m(29, 'Overhead poised'), m(33, 'Shield contact test'),
      m(53, 'Guarded side step'), m(86, 'Read the return'), m(93, 'Parry contact test'), m(99, 'Riposte starts'), m(107, 'Riposte contact test')],
    strikes: [strike('dad', 'player', 33, { active: [29, 35], defense: 'guard', reaction: 'flinch' }),
      strike('dad', 'player', 93, { active: [91, 95], defense: 'parry', reaction: 'flinch' }),
      strike('player', 'dad', 107, { reaction: 'flinch' })],
  }),
  combatScene({
    id: 'shield-bandit', label: 'Shield bandit · Feint and flank', frames: 135, view: roadside,
    description: 'The ochre bandit presents a shield and answers with a short bash. Circle the shield edge to find a side opening.',
    roles: { player: 'player', sentry: 'ochre-bandit' }, gap: { target: 'sentry', initial: sparGap },
    props: [prop('ledge', 2.8, 0, 2.8), prop('scree', -2.8, 0, -.4)],
    tracks: [
      t('player', 'traveler', [p(0, 0, 0, 0, 0), p(7, 0, 0, 0, 0), p(17, .2, 0, 0, 0), p(39, .2, 0, 0, 0), p(56, -1.13, 0, -.37, 0),
        p(68, -1.13, 0, -.37, 0), p(69, -1.13, 0, -.37, 1), p(87, -1.7, 0, 1.0, 1), p(115, -1.7, 0, 1.15, 1)],
        [a(0, 'sword-ready'), a(7, 'strafe-right'), a(18, 'sword-slash-out'), a(42, 'dodge-left'), a(60, 'sword-ready'),
          a(68, 'guard-strafe-left'), a(90, 'sword-thrust'), a(113, 'sword-ready')]),
      t('sentry', 'traveler', [p(0, 0, 0, sparGap, 4), p(44, 0, 0, sparGap, 4), p(60, 0, 0, sparGap - .22, 4),
        p(85, 0, 0, sparGap + .06, 4)],
        [a(0, 'guard-raise'), a(15, 'guard-hold'), a(44, 'guard-shield-bash'), a(68, 'guard-backpedal'), a(92, 'guard-hold')]),
    ],
    cues: [m(11, 'Shield presented'), m(28, 'Frontal cut'), m(42, 'Read the feint'), m(54, 'Short bash'),
      m(68, 'Circle the shield'), m(101, 'Side thrust test'), m(113, 'Reset the stance')],
    strikes: [strike('player', 'sentry', 28, { active: [26, 31], defense: 'guard', reaction: 'stagger' }),
      strike('sentry', 'player', 54, { kind: 'shield', defense: 'dodge', reaction: 'stagger' }),
      strike('player', 'sentry', 101, { reaction: 'stagger' })],
  }),
  combatScene({
    id: 'bandit-flank', label: 'Two bandits · Interrupted cast', frames: 111, view: roadside,
    description: 'The shield bandit draws a beam down the lane. The indigo skirmisher approaches off-angle and cuts into the channel.',
    roles: { player: 'player', sentry: 'ochre-bandit', skirmisher: 'indigo-bandit' },
    props: [prop('scree', -2.8, 0, 1.33), prop('lantern', -.8, 0, 4.1), prop('scrub', 3.7, 0, 1.8)],
    tracks: [
      t('player', 'traveler', [p(0, 0, 0, 0, 0), p(61, 0, 0, 0, 0), p(62, 0, 0, 0, 2), p(83, -.78, 0, 0, 2)],
        [a(0, 'cast-aim'), a(26, 'cast-channel'), a(62, 'guard-backpedal'), a(86, 'guard-hold')]),
      t('sentry', 'traveler', [p(0, 0, 0, 4.1, 4), p(21, 0, 0, 3.55, 4)],
        [a(0, 'guard-backpedal'), a(24, 'guard-hold'), a(59, 'guard-lower'), a(75, 'sword-ready')]),
      t('skirmisher', 'traveler', [p(0, 4.18, 0, 3.36, 5), p(19, 3.05, 0, .3, 6), p(31, 2.40, 0, .27, 6),
        p(62, 2.40, 0, .27, 6), p(91, 3.58, 0, .27, 6)],
        [a(0, 'run'), a(19, 'brake'), a(31, 'sword-slash-out'), a(53, 'sword-ready'), a(62, 'guard-backpedal'), a(90, 'sword-ready')]),
    ],
    cues: [m(0, 'Split the approach'), m(24, 'Sentry holds front'), m(26, 'Beam channel'), m(31, 'Flank cut begins'),
      m(41, 'Interruption contact test'), m(62, 'Face the flanker'), m(86, 'Regain guard')],
    strikes: [strike('skirmisher', 'player', 41, { active: [41, 43], reaction: 'cast-interrupt' })],
    casts: [{ actor: 'player', start: 26, spell: 'sunthread-beam', outcome: 'interrupted', target: 'sentry' }],
  }),
];
