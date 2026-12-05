import { action as a, encounter, mark as m, move as p, prop, track as t } from './encounterModel';

const low = { width: 8, height: 5, targetY: .9 };
const trail = { width: 11, height: 6.8, targetY: 1.1 };
const air = { width: 11, height: 7.2, targetY: 1.5 };

export const encounters = [
  encounter({
    id: 'dawn-salt-pan', label: 'Dawn at the salt pan', frames: 132, view: trail,
    description: 'Two Salt Skitters rake the crust for food. The Traveler’s approach sends them in opposite directions.',
    props: [prop('salt', -.2, 0, .2), prop('salt', 1.3, 0, -.6), prop('scree', -3, 0, -1)],
    tracks: [
      t('skitter-a', 'salt-skitter', [p(0, -.65, 0, .18, 2), p(59, -.65, 0, .18, 6), p(91, -3, 0, .8, 6)],
        [a(0, 'forage-rake'), a(25, 'feed'), a(54, 'startle'), a(61, 'scatter'), a(95, 'alert')]),
      t('skitter-b', 'salt-skitter', [p(0, .85, 0, -.28, 6), p(64, .85, 0, -.28, 2), p(103, 3.32, 0, .65, 2)],
        [a(0, 'feed'), a(55, 'alert'), a(65, 'scatter'), a(104, 'signal')]),
      t('traveler', 'traveler', [p(0, -3.7, 0, -1.8, 1), p(50, -1.38, 0, -.85, 1), p(130, -1.38, 0, -.85, 1)],
        [a(0, 'walk'), a(50, 'idle')]),
    ],
    cues: [m(25, 'Foraging'), m(55, 'Footsteps heard'), m(65, 'Scatter', 'dust', [.2, .1, .2])],
  }),
  encounter({
    id: 'warm-stone', label: 'Warm stone, cool shade', frames: 146, view: trail,
    description: 'A basking Glass Lizard warns with its leaf tail and slips behind a shaded ledge.',
    props: [prop('scree', 2.75, 0, -.55), prop('scrub', 3.3, 0, -.9), prop('salt', .7, 0, .78)],
    tracks: [
      t('lizard', 'glass-lizard', [p(0, .35, 0, .5, 7), p(72, .35, 0, .5, 3), p(113, 3.26, 0, -.82, 3)],
        [a(0, 'bask'), a(43, 'alert'), a(57, 'tail-warning'), a(75, 'dash'), a(115, 'settle')]),
      t('traveler', 'traveler', [p(0, -3.6, 0, -1.5, 1), p(46, -1.45, 0, -.75, 1)],
        [a(0, 'walk'), a(46, 'idle')]),
    ],
    cues: [m(0, 'Basking'), m(57, 'Tail warning'), m(77, 'Retreat to shade')],
  }),
  encounter({
    id: 'dusk-scrub', label: 'Foraging at dusk', frames: 150, view: low,
    description: 'Two Dune Hares share a patch of scrub. A thump brings both hares to attention before they settle.',
    props: [prop('scrub', 0, 0, .22), prop('scrub', -1.55, 0, -.4), prop('scree', 1.9, 0, -.75)],
    tracks: [
      t('hare-a', 'dune-hare', [p(0, -.8, 0, .16, 2), p(86, -.8, 0, .16, 2)],
        [a(0, 'feed'), a(41, 'alert'), a(54, 'hind-foot-thump'), a(97, 'settle'), a(125, 'sleep')]),
      t('hare-b', 'dune-hare', [p(0, 1.13, 0, -.6, 7), p(27, .62, 0, .05, 7), p(62, .62, 0, .05, 6)],
        [a(0, 'bound'), a(27, 'feed'), a(68, 'startle'), a(91, 'signal'), a(124, 'feed')]),
    ],
    cues: [m(27, 'Share the scrub'), m(64, 'Thump', 'dust', [-.8, .05, .16]), m(125, 'Settle for the night')],
  }),
  encounter({
    id: 'lantern-circuit', label: 'The lantern circuit', frames: 156, view: low,
    description: 'Two Lantern Moths circle a roadside lantern, then brake their wings to perch.',
    props: [prop('lantern', 0, 0, 0), prop('nectar', 1.28, 0, -.45)],
    tracks: [
      t('moth-a', 'lantern-moth', [p(0, -1.5, .18, 0, 1), p(32, 0, .45, -.95, 2), p(60, 1.37, .3, -.15, 0),
        p(83, .94, .15, .78, 6), p(104, .68, 0, .27, 5)],
      [a(0, 'hover'), a(16, 'lantern-spiral'), a(85, 'land'), a(117, 'perch')]),
      t('moth-b', 'lantern-moth', [p(0, 1.5, .05, -.1, 6), p(33, .3, .16, 1.18, 6), p(61, -1.4, .38, .27, 4),
        p(91, -1.6, .23, -.63, 2), p(109, -1.19, 0, -.4, 2)],
      [a(0, 'lantern-spiral'), a(90, 'land'), a(125, 'perch')]),
    ],
    cues: [m(10, 'Lantern glow', 'glow', [0, .7, 0]), m(52, 'Opposing circles'), m(104, 'First perch'), m(109, 'Second perch')],
  }),
  encounter({
    id: 'ridge-thermals', label: 'Ridge thermals', frames: 180, view: air,
    description: 'Two Ridge Kites bank through the same updraft and fold their wings on the stone.',
    props: [prop('ledge', -1.75, 0, -1.1), prop('ledge', 1.65, 0, -.74)],
    tracks: [
      t('kite-a', 'ridge-kite', [p(0, -3.2, .45, .45, 1), p(37, -1.05, .95, 1.22, 2), p(72, 1.7, .92, .2, 3),
        p(113, 2.58, .65, -1.2, 6), p(141, 1.65, .48, -.74, 6)],
      [a(0, 'flap'), a(36, 'thermal-bank-left'), a(70, 'glide'), a(126, 'talon-landing'), a(159, 'perch')]),
      t('kite-b', 'ridge-kite', [p(0, 2.9, .1, -.6, 6), p(44, .68, .34, -1.48, 6), p(84, -1.17, .78, -1.37, 0),
        p(112, -2.9, .63, -.28, 2), p(137, -1.75, .48, -1.1, 3)],
      [a(0, 'glide'), a(45, 'thermal-bank-right'), a(84, 'flap'), a(122, 'talon-landing'), a(156, 'perch')]),
    ],
    cues: [m(35, 'Catch the updraft'), m(84, 'Counterbank'), m(137, 'First talon contact'), m(141, 'Second talon contact')],
  }),
  encounter({
    id: 'pack-on-the-trail', label: 'Pack on the trail', frames: 156, view: trail,
    description: 'Two Silt Hounds follow a scent, pause to signal, and leave together.',
    props: [prop('scree', -.35, 0, -.85), prop('scrub', 1.85, 0, -1.6)],
    tracks: [
      t('hound-a', 'silt-hound', [p(0, -2.8, 0, .2, 2), p(53, -.65, 0, .2, 3), p(97, -.65, 0, .2, 1), p(151, 2.9, 0, 1.12, 1)],
        [a(0, 'scent-tracking'), a(54, 'signal'), a(83, 'pack-bow'), a(99, 'trot')]),
      t('hound-b', 'silt-hound', [p(0, -3.36, 0, -.91, 2), p(58, -1.45, 0, -1.27, 1), p(109, -1.45, 0, -1.27, 2), p(156, 2.3, 0, -.9, 2)],
        [a(0, 'scent-tracking'), a(61, 'alert'), a(75, 'signal'), a(110, 'trot')]),
    ],
    cues: [m(51, 'Find the scent'), m(75, 'Pack reply'), m(110, 'Move together')],
  }),
  encounter({
    id: 'hare-break', label: 'A hare breaks cover', frames: 143, view: trail,
    description: 'A Dune Hare ducks one way, then bounds across the scrub to escape a pursuing Silt Hound.',
    props: [prop('scrub', .85, 0, .9), prop('scrub', 2.6, 0, -.4), prop('scree', -1.15, 0, -.95)],
    tracks: [
      t('hare', 'dune-hare', [p(0, .3, 0, .55, 6), p(40, .3, 0, .55, 1), p(63, 1.47, 0, 1.56, 3),
        p(101, 3.6, 0, -.46, 5), p(135, 2, 0, -1.7, 6)],
      [a(0, 'feed'), a(30, 'alert'), a(41, 'zigzag-dodge'), a(63, 'sprint'), a(103, 'bound')]),
      t('hound', 'silt-hound', [p(0, -3.4, 0, .35, 2), p(40, -2.2, 0, .35, 2), p(93, 1.9, 0, .93, 2), p(114, 2.8, 0, .93, 4)],
        [a(0, 'scent-tracking'), a(42, 'gallop'), a(95, 'attack-recovery'), a(117, 'alert')]),
    ],
    cues: [m(41, 'Break cover', 'dust', [.3, .1, .55]), m(77, 'Switch direction'), m(112, 'Hare escapes')],
  }),
  encounter({
    id: 'den-warning', label: 'The den warning', frames: 152, view: trail,
    description: 'A Shardback lifts its shell, charges, and strikes the ground as the Traveler moves aside.',
    props: [prop('ledge', -2.85, 0, -.8), prop('scree', 2.4, 0, -1.45)],
    tracks: [
      t('shardback', 'shardback', [p(0, -2.35, 0, .35, 2), p(72, -2.35, 0, .35, 2), p(96, .4, 0, .35, 2)],
        [a(0, 'idle'), a(26, 'alert'), a(38, 'shell-raise'), a(72, 'charge'), a(96, 'impact'), a(115, 'charge-recovery')]),
      t('traveler', 'traveler', [p(0, 2.7, 0, .35, 6), p(33, 1.28, 0, .35, 6), p(82, 1.28, 0, .35, 6), p(101, 2.86, 0, .35, 6)],
        [a(0, 'walk'), a(34, 'idle'), a(80, 'dodge-backstep'), a(107, 'idle')]),
    ],
    cues: [m(52, 'Shell warning', 'glow', [-2.35, 1.1, .35]), m(80, 'Traveler dodges'), m(100, 'Ground impact', 'impact', [.66, .09, .35])],
  }),
  encounter({
    id: 'moth-and-lizard', label: 'A narrow escape', frames: 116, view: low,
    description: 'A Glass Lizard snaps at a low-flying Lantern Moth. The moth flutters away unharmed.',
    props: [prop('nectar', .75, 0, -.33), prop('scree', -1.22, 0, -.6)],
    tracks: [
      t('lizard', 'glass-lizard', [p(0, -1.2, 0, .25, 2), p(25, -.72, 0, .25, 2), p(66, -.72, 0, .25, 2)],
        [a(0, 'crawl'), a(25, 'alert'), a(40, 'insect-snap'), a(64, 'recover')]),
      t('moth', 'lantern-moth', [p(0, 1.25, .05, -.62, 7), p(38, .35, -.2, .24, 6), p(51, .35, -.2, .24, 1),
        p(85, 2, .5, -.4, 3)],
      [a(0, 'hover'), a(45, 'startle'), a(52, 'escape-flutter'), a(84, 'hover')]),
    ],
    cues: [m(40, 'Snap anticipation'), m(52, 'Quick flutter'), m(86, 'Clear of the ledge')],
  }),
  encounter({
    id: 'shared-salt-ledge', label: 'A crowded salt ledge', frames: 139, view: low,
    description: 'Salt Skitters forage near a Shardback. Its lifted shell warns the smaller creatures to scatter.',
    props: [prop('salt', 0, 0, .15), prop('scree', 1.1, 0, -.55)],
    tracks: [
      t('shardback', 'shardback', [p(0, .9, 0, -.7, 7)], [a(0, 'feed'), a(60, 'shell-raise'), a(99, 'idle')]),
      t('skitter-a', 'salt-skitter', [p(0, -.8, 0, .04, 1), p(77, -.8, 0, .04, 6), p(111, -2.8, 0, .43, 6)],
        [a(0, 'forage-rake'), a(66, 'startle'), a(78, 'scatter'), a(116, 'alert')]),
      t('skitter-b', 'salt-skitter', [p(0, .29, 0, .82, 4), p(81, .29, 0, .82, 1), p(115, 2.52, 0, 1.16, 2)],
        [a(0, 'feed'), a(65, 'startle'), a(81, 'scatter'), a(117, 'alert')]),
    ],
    cues: [m(0, 'Shared forage'), m(67, 'Shell lift', 'glow', [.9, .93, -.7]), m(82, 'Leave room', 'dust', [-.2, .08, .45])],
  }),
];
