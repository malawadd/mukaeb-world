import type { Zone } from '../types';
import { fieldPlace } from './places';
import type { FieldFind, FieldFindKind } from './types';

function find(id: string, name: string, x: number, z: number, kind: FieldFindKind, description: string,
  zone: Zone = 'basin', revealedBy?: FieldFind['revealedBy']): FieldFind {
  return { id, name, ...fieldPlace(x, z, zone), kind, description, revealedBy };
}

export const FIELD_FINDS: readonly FieldFind[] = [
  find('saffron-bobbin', 'Saffron Bobbin', -15.2, 10.4, 'hardware', 'A knot of dyed thread is tied around the middle.'),
  find('practice-tile', 'Scored Practice Tile', -31, 20, 'tile', 'Six small marks show where a learner tested their aim.'),
  find('axle-shaving', 'Cedar Axle Shaving', 26.6, 38, 'relic', 'A fresh shaving from the wedge that once held the wheel square.'),
  find('bread-token', 'Half-Loaf Token', 53.3, 39, 'relic', 'The stamped loaf marks a meal owed to the next traveler.'),
  find('mender-buckle', 'Mender’s Buckle', 68.2, 38.5, 'hardware', 'One pin is new. The old metal still shows harness wear.'),
  find('shade-seed', 'Saltshade Seed', 91, 39, 'seed', 'The thick skin keeps the seed wet through hot afternoons.'),
  find('saffron-stamp', 'Saffron Kiln Stamp', 122, 52, 'tile', 'A tile maker cut a sunburst into the underside.'),
  find('kite-ribbon', 'Tin-Kite Ribbon', 139.9, 86.8, 'relic', 'A torn scrap of blue sail with a weighted brass hem.'),
  find('picnic-bead', 'Skysill Bead', 130, 111.2, 'glass', 'Two colors of glass met in the same cooling bowl.'),
  find('salt-flower', 'Salt Flower', 65.7, 124.8, 'salt', 'Thin crystals grew around a reed stem in the pan.'),
  find('black-salt', 'Black Salt Tile', 60.5, 124.2, 'salt', 'A seam of dark volcanic grit runs through pale salt.'),
  find('comb-tooth', 'Combstone Tooth', 20, 152, 'fossil', 'The ridge on its edge is worn nearly smooth.'),
  find('reed-imprint', 'Reed Imprint', 16.5, 147, 'fossil', 'The fossil points to the waterline of an older basin.'),
  find('red-dispatch', 'Red Dispatch', -29, 143.6, 'letter', 'A torn envelope addressed to the west lamp keeper.'),
  find('cairn-address', 'Cairn Address Slip', -26.4, 147, 'letter', 'A runner changed the address from a home to a meeting place.'),
  find('horn-collar', 'Brass Horn Collar', -73.3, 137.8, 'hardware', 'Travel scratches cover the rim of the old signal horn.'),
  find('skitter-shell', 'Shed Skitter Shell', -103.6, 99, 'fossil', 'The shell came off whole when the skitter outgrew it.'),
  find('lamp-coal', 'Lamp Coal Glass', -99, 70, 'glass', 'The darkest part still catches an amber edge in the light.'),
  find('mile-counterfoil', 'Milepost Counterfoil', -79, 31.5, 'letter', 'Someone marked the distances in wheel turns.'),
  find('slalom-knot', 'Slalom Practice Knot', -39, 87.5, 'relic', 'The cord marks the inside line through a tight turn.'),
  find('charcoal-glass', 'Charcoal Glass', -37, -37, 'glass', 'Smoke left a gray pattern inside the clear bead.'),
  find('buried-seal', 'Buried Courier Seal', -40.5, -34.1, 'relic', 'The seal bears the first west-road emblem.', 'basin',
    { storyId: 'under-the-clay', stage: 2 }),
  find('soft-print', 'Soft Print Tile', -104, -26, 'tile', 'A surveyor pressed the pattern of two paws into wet clay.'),
  find('watch-primer', 'Watch Primer', -118, -51.3, 'letter', 'The first instruction says to light the lamp before opening the book.'),
  find('shadow-shard', 'Shadow Shelf Shard', -134, -79, 'glass', 'A sharp edge catches the low sun beyond the cairn.'),
  find('pitch-tile', 'Chime Pitch Tile', 20.2, -33.1, 'tile', 'Three kiln marks correspond to notes across the stone steps.'),
  find('waterline-token', 'Waterline Token', 38.55, -42.9, 'relic', 'A bored hole once held it at the end of a measuring cord.'),
  find('brass-gauge', 'Inner Cistern Gauge', 7.3, 12.2, 'hardware', 'The numbered scale is worn where the water used to rise.', 'cistern'),
  find('fan-feather', 'High Fan Feather', 159, 1.4, 'relic', 'The tan feather has a narrow band of deep blue.'),
  find('ridge-gear', 'Windframe Practice Gear', 70, -73.2, 'hardware', 'A spare gear from the flight station. Its teeth have been filed smooth.'),
  find('storm-glass', 'Storm Glass', 119.8, -124.7, 'glass', 'It formed when lightning found the edge of a sandstone plate.'),
  find('drift-bead', 'North Pool Drift Bead', 4, -69, 'glass', 'A chip of old blue glaze has traveled to a dry pool far from the road.'),
];
