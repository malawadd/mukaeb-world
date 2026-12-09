import { waterlineGauge } from '../aqueductLayout';
import type { SpellId } from '../spells/types';
import type { Zone } from '../types';
import { fieldPlace } from './places';
import type { FieldStory, FieldStoryStep } from './types';

function step(x: number, z: number, label: string, text: string, zone: Zone = 'basin'): FieldStoryStep {
  return { ...fieldPlace(x, z, zone), label, text };
}

function marked(x: number, z: number, lift: number, spell: SpellId, label: string, text: string): FieldStoryStep {
  return { ...fieldPlace(x, z, 'basin', lift), spell, label, text };
}

export const FIELD_STORIES: readonly FieldStory[] = [
  {
    id: 'omars-ribbon', name: 'Omar’s Ribbon', siteId: 'east-harness', effect: 'cloth',
    steps: [
      step(68, 36.8, 'Read Omar’s ribbon note', 'The mender’s red ribbon blew off the roadside canopy. Omar marked the Saltshade well where he last saw it.'),
      step(90.8, 38.1, 'Free Omar’s ribbon', 'The ribbon caught under the lip of a seed cup. Its hem is intact and will fit the two empty loops at the harness course.'),
      step(68, 36.8, 'Return and tie Omar’s ribbon', 'The red cloth catches the wind above the harness stand. It was a gift from the first wagoner Omar helped get home.'),
    ],
  },
  {
    id: 'half-wheel-home', name: 'One Wheel from Home', siteId: 'split-axle', effect: 'wheel',
    steps: [
      step(28, 37, 'Inspect the split axle', 'The wheel itself is sound. Its cedar wedge jumped loose in the ditch just west of the wagon.'),
      step(24.8, 39.5, 'Take the missing axle wedge', 'The wedge still fits the old cut. Carry it back to the wagon on the jack.'),
      step(28, 37, 'Seat the wagon wheel', 'The wedge holds the hub square. The overland wagon can finish its last leg when the crew returns.'),
    ],
  },
  {
    id: 'west-lamp', name: 'The West Lamp', siteId: 'lamp-camp', effect: 'lamp',
    steps: [
      step(-101, 68, 'Read the lamp keeper’s card', 'A punched card hangs from the frame. “Use Ember Bolt on the wick. Leave one flame for the slower wagons.”'),
      marked(-100.4, 68, 1.12, 'ember-bolt', 'Light the west lamp with Ember Bolt', 'The wick catches, and amber light reaches the bare seat.'),
      step(-101, 68, 'Sign the waiting book', 'The book never asks a name, only whether you made it across. Your check mark fills the next line.'),
    ],
  },
  {
    id: 'letter-for-no-one', name: 'A Letter for No One', siteId: 'letter-cairns', effect: 'flag',
    steps: [
      step(-29, 145, 'Open the courier tin', 'One letter has no name. “To whoever keeps the horn at the next bend. I’ve followed your call all summer.”'),
      step(-72, 137, 'Unroll the horn keeper’s log', 'The keeper left before the courier came. The last entry asks travelers to flag the cairn if a reply arrives.'),
      step(-29, 145, 'Raise the courier flag', 'The flag makes a small red mark in the wide flats. Someone on the next wagon will see that the reply found its way.'),
    ],
  },
  {
    id: 'wake-the-vane', name: 'The Quiet Vane', siteId: 'ridge-vane', effect: 'vane',
    steps: [
      step(71.7, -74.9, 'Read the torn wind log', 'Only the cover is left at the launch board. Two loose pages blew onto the upper switchbacks, one at the long bend and one below the tower.'),
      step(94, -111, 'Read the first wind-log fragment', 'The brass needle stopped on a clear morning. The entry blames grit in the contact and ends halfway through the repair.'),
      step(108, -128, 'Read the second wind-log fragment', 'The last note says to stand on level stone and direct Ridge Lightning into the brass lug below the needle.'),
      marked(121.15, -123.7, 1.12, 'ridge-lightning', 'Wake the brass vane with Ridge Lightning', 'A blue spark runs up the support. The vane turns until it points into the gust.'),
      step(121, -124, 'Write down the bearing', 'The needle agrees with the oldest entry in the book. The wind line was here before the ridge trail.'),
    ],
  },
  {
    id: 'under-the-clay', name: 'Under the Clay', siteId: 'charcoal-wash', effect: 'cache',
    steps: [
      step(-37, -35, 'Read the scorched pouch', 'A runner drew a square west of this stone. “Stand beside the cracked clay and cast Fault Ring. Keep clear of the older wall.”'),
      marked(-40.5, -34.1, 0, 'fault-ring', 'Open the ground with Fault Ring', 'The clay crust cracks around a tin courier seal.'),
      step(-40.5, -34.1, 'Open the buried cache', 'A list of winter jobs fills the box. The runner left instructions for repairing every mileside lamp.'),
    ],
  },
  {
    id: 'cairn-witness', name: 'The Silent Northwatch', siteId: 'long-shadow', effect: 'marker',
    steps: [
      step(-117, -53, 'Read the Northwatch log', 'The watch shut after a gust tore its signal down. The last watchkeeper brought the crews home by a spare white sight stone, up at Long Shadow.'),
      step(-133, -81, 'Replace the Northwatch signal', 'The fallen slab fits the cut. Its pale edge points from the wash to the shelter again. Northbound travelers have their signal back.'),
    ],
  },
  {
    id: 'waterline', name: 'Where the Lamp Oil Went', siteId: 'cistern-waterline', effect: 'salt',
    steps: [
      step(waterlineGauge.x, waterlineGauge.z, 'Inspect Iris’s unlit lamp', 'The lamp has run dry. A dark oil ring leads from the stand to a cracked supply crate near the wall.'),
      step(36.9, -44, 'Follow the spilled oil', 'Only one jar broke. Iris carried the spare inside to keep it out of the sun. She left it beside the first pillar at the old water mark.'),
      step(7.5, 13, 'Collect the spare oil jar', 'The wax seal is intact. Beside it, the deepest cut marks the height that leaves the south steps dry.', 'cistern'),
      step(waterlineGauge.x, waterlineGauge.z, 'Refill the cistern lamp', 'The wick lights and shines across the deepest mark. Iris has enough light to check the water level from the entrance again.'),
    ],
  },
];
