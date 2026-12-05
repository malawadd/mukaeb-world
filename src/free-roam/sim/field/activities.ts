import type { SpellId } from '../spells/types';
import { fieldPlace } from './places';
import { SPINE_ACTIVITIES } from './spineActivities';
import type { FieldActivity, FieldCheckpoint, FieldChoice, FieldSpellTarget, TrackClue } from './types';

function gate(x: number, z: number, radius: number, lift = 0): FieldCheckpoint {
  const { y } = fieldPlace(x, z, 'basin', lift);
  return { x, y, z, radius };
}

function choice(id: string, name: string, x: number, z: number): FieldChoice {
  return { id, name, ...fieldPlace(x, z) };
}

function track(x: number, z: number, text: string): TrackClue {
  return { ...fieldPlace(x, z), text };
}

function target(spell: SpellId, x: number, z: number, lift = 1.12): FieldSpellTarget {
  return { id: 'yard-' + spell, spell, ...fieldPlace(x, z, 'basin', lift), radius: 1.25 };
}

export const FIELD_ACTIVITIES: readonly FieldActivity[] = [
  {
    id: 'echo-chimes', name: 'Echo Chimes', siteId: 'echo-step', mode: 'puzzle', limit: null,
    instructions: 'The inscription names three notes. Ring low, then high, then middle. Walk to each chime and interact.',
    choices: [choice('low', 'Low chime', 15.8, -33.6), choice('middle', 'Middle chime', 18.1, -34.8),
      choice('high', 'High chime', 20.7, -34.1)],
    sequence: ['low', 'high', 'middle'],
  },
  {
    id: 'drywash-slalom', name: 'Drywash Slalom', siteId: 'drywash-slalom', mode: 'horse', limit: 42,
    instructions: 'Bring your horse to the start sign. The clock starts at the first gate. Pass through the staggered gates in order.',
    gates: [gate(-40, 94, 3.4), gate(-47, 102, 3.4), gate(-43, 112, 3.4),
      gate(-54, 121, 3.4), gate(-59, 132, 4)],
  },
  {
    id: 'wagon-handling', name: 'Wagon Handling Course', siteId: 'east-harness', mode: 'driver', limit: 55,
    instructions: 'Bring your cart to the course. Brake before the bends and guide the wagon through each gate.',
    gates: [gate(69, 30, 4.5), gate(82, 33, 4.2), gate(96, 27, 4.2),
      gate(112, 30.1, 4.4), gate(122, 37.5, 4.4), gate(137, 48.4, 4.8)],
  },
  {
    id: 'ridge-ring-run', name: 'Ridge Ring Run', siteId: 'ridge-launch', mode: 'flight', limit: 48,
    instructions: 'Launch from the trail and fly through the brass rings in order. Rise to meet the high rings.',
    gates: [gate(73, -84, 4.8, 8.5), gate(83, -98, 5.1, 12), gate(74, -113, 5.2, 11),
      gate(95, -116, 5.2, 10), gate(111, -125, 5.4, 10.25)],
  },
  {
    id: 'deema-salt-sort', name: 'Deema’s Salt Sorting', siteId: 'salt-frames', mode: 'sorting', limit: null,
    instructions: 'Read the sample and carry it to the matching tray. Deema keeps clear crystal, soft powder, and grit separate.',
    choices: [choice('crystal', 'Crystal tray', 62, 124), choice('powder', 'Powder tray', 64.8, 126.4),
      choice('grit', 'Grit tray', 67.5, 124.3)],
    samples: [
      { name: 'Reed flower', clue: 'Hard clear points crunch against each other.', tray: 'crystal' },
      { name: 'Wet seam', clue: 'Black grains roll free when you rub the sample.', tray: 'grit' },
      { name: 'Morning crust', clue: 'It crumbles into a soft flour between your fingers.', tray: 'powder' },
      { name: 'Dry edge', clue: 'A few translucent cubes stayed intact in the pouch.', tray: 'crystal' },
    ],
  },
  {
    id: 'northwatch-tracks', name: 'Northwatch Tracks', siteId: 'trackhead', mode: 'tracking', limit: null,
    instructions: 'Follow the next set of tracks and interact to read it. The prints lead to the northwestern shelter.',
    tracks: [
      track(-104.2, -30.1, 'The freshest paw points towards a gap in the stone, farther north.'),
      track(-109.3, -38.3, 'Sand piled up behind the toes. The animal turned west towards the rise.'),
      track(-114, -45.5, 'A pause beside the rock left a broad print. The next stride crossed the pale strip.'),
      track(-116.4, -52.7, 'The prints end in shade by the watch. A clean twist of grass marks its hiding place.'),
    ],
  },
  {
    id: 'spellcraft-yard', name: 'Spellcraft Yard', siteId: 'spell-yard', mode: 'practice', limit: null,
    instructions: 'Hit each marked target with the spell it names. Stand within three units for Fault Ring. Give Clay Orb room to arc.',
    targets: [
      target('ember-bolt', -36, 15.2), target('frost-shard', -33.7, 14.6),
      target('clay-orb', -31.4, 10.4, 0), target('ridge-lightning', -28.4, 14.6),
      target('fault-ring', -25.6, 17, 0), target('sunthread-beam', -25.6, 14.1),
    ],
  },
  ...SPINE_ACTIVITIES,
];

export const fieldActivitiesById = new Map(FIELD_ACTIVITIES.map((activity) => [activity.id, activity]));
