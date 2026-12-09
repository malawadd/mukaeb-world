import { waterlineGauge } from '../aqueductLayout';
import { fieldPlace } from './places';
import { SPINE_SITES } from './spineActivities';
import type { FieldSite, FieldSiteStyle } from './types';

function site(id: string, name: string, x: number, z: number, style: FieldSiteStyle, summary: string): FieldSite {
  return { id, name, ...fieldPlace(x, z), style, summary };
}

export const FIELD_SITES: readonly FieldSite[] = [
  site('court-awning', 'Hala’s Tying Post', -15, 8.8, 'camp', 'An unfinished shade cloth hangs beside a hand-written knot diagram.'),
  site('spell-yard', 'Spellcraft Yard', -29, 18, 'yard', 'The dyers have set six brass and clay targets into the sand.'),
  site('split-axle', 'The Split Axle', 28, 37, 'cart', 'The wagon has three wheels and a carefully propped corner.'),
  site('half-loaf', 'Half-Loaf Shrine', 52, 37, 'shrine', 'Wagoners trade a piece of bread here before the long loop.'),
  site('east-harness', 'Harness Course', 66, 36, 'yard', 'Omar has painted low course posts beside the wagon road.'),
  site('saltshade', 'Saltshade Rest', 89, 38, 'well', 'A shade jug and seed cups stand beside the east road.'),
  site('road-kiln', 'Saffron Kiln', 122, 50, 'kiln', 'A cracked cooling rack holds the last batch of roadside tiles.'),
  site('kite-pullout', 'Kitebone Skull Cairn', 138, 85, 'skull', 'A sun-bleached skull crowns the cairn. Wind-worn ribbons still pull at its old frame.'),
  site('dune-picnic', 'Skysill Picnic', 130, 109, 'camp', 'Someone laid out two bowls with a view of the salt pans.'),
  site('salt-frames', 'Deema’s Sorting Frames', 64, 124, 'salt', 'Three trays sort clear crystals, loose powder, and grit.'),
  site('fossil-comb', 'Combstone Ledge', 20, 149, 'ruin', 'A long pale fossil lies at the edge of the southern road.'),
  site('letter-cairns', 'The Letter Cairns', -29, 145, 'cairn', 'A warped courier tin rests beneath stones painted with red arrows.'),
  site('road-horn', 'Hollow Horn Post', -72, 137, 'shrine', 'A hollow stone carried the caravan’s call across the flats.'),
  site('skitterbank', 'Skitterbank Spring', -103, 102, 'spring', 'Fan-shaped tracks cross the shaded spring. Red pennants mark the den a short walk east.'),
  site('lamp-camp', 'Fallow Lamp Camp', -101, 68, 'lamp', 'A cold lantern marks the seat where westbound crews wait.'),
  site('old-milepost', 'Old Milepost', -78, 30, 'cairn', 'Once used to measure a full wagon day, its marks are still legible.'),
  site('drywash-slalom', 'Drywash Slalom', -40, 89, 'yard', 'The broad wash has enough room to practice turns at a gallop.'),
  site('charcoal-wash', 'Charcoal Wash', -37, -35, 'ruin', 'An old dispatch pouch describes a cache sealed beneath black clay.'),
  site('trackhead', 'Northwatch Trackhead', -106, -28, 'nest', 'Fresh hare tracks disappear north along the wash.'),
  site('western-watch', 'Western Watch', -117, -53, 'camp', 'A lean shelter still protects the keeper’s lantern and route book.'),
  site('long-shadow', 'Long Shadow Cairn', -133, -81, 'cairn', 'Surveyors stacked flat stones on a landing shelf above the wash.'),
  site('echo-step', 'Echo Chime Steps', 18, -31, 'shrine', 'Three chimes stand where the canyon returns a clear note.'),
  site('cistern-waterline', 'The Waterline Mark', waterlineGauge.x, waterlineGauge.z, 'well', 'Iris is replacing the worn marks that record the cistern’s depth.'),
  site('east-roost', 'High Fan Roost', 160, 3, 'nest', 'Feathers caught in the reed screen point towards the eastern escarpment.'),
  site('ridge-launch', 'Ridge Flight Station', 70, -74, 'vane', 'The launch board describes the windframe rings above the ridge.'),
  site('ridge-vane', 'The Storm Vane', 121, -124, 'vane', 'The old brass needle has stopped turning above the trail.'),
  ...SPINE_SITES,
];

export const fieldSitesById = new Map(FIELD_SITES.map((entry) => [entry.id, entry]));
