export type SpineDistrict = 'court' | 'canyon' | 'ridge' | 'northwatch' | 'east' | 'flats' | 'spring';

type Cue = readonly [id: string, name: string, x: number, z: number, kind: 'awning' | 'lamp' | 'vane' | 'pan' | 'shelter'];
type District = {
  id: SpineDistrict; name: string; activity: string; x: number; z: number; existing: readonly string[]; cues: readonly Cue[];
};

export const spineAtlas: readonly District[] = [
  { id: 'court', name: 'Caravan Court', activity: 'court-roof-dispatch', x: -27, z: 3,
    existing: ['court-awning', 'spell-yard', 'split-axle', 'old-milepost'],
    cues: [['loom-lane', 'Loom Lane', -51, 13, 'awning']] },
  { id: 'canyon', name: 'Canyon Crossing and Amber Cistern', activity: 'canyon-spillway-check', x: 23, z: -29,
    existing: ['echo-step', 'cistern-waterline', 'charcoal-wash'],
    cues: [['spillway-lamps', 'Spillway Lamps', 48, -60, 'lamp'], ['channel-mouth', 'Channel Mouth', 12, -10, 'shelter']] },
  { id: 'ridge', name: 'Windscar Ridge', activity: 'ridge-sky-beacon', x: 111, z: -130,
    existing: ['ridge-launch', 'ridge-vane', 'east-roost'],
    cues: [['brass-saddle', 'Brass Saddle', 90, -91, 'vane'], ['eastern-shelf', 'Eastern Shelf', 145, -56, 'vane']] },
  { id: 'northwatch', name: 'Northwatch', activity: 'northwatch-signal-round', x: -128, z: -97,
    existing: ['trackhead', 'western-watch', 'long-shadow'],
    cues: [['watch-turn', 'Watch Turn', -70, -39, 'lamp'], ['lee-post', 'Lee Post', -128, -73, 'shelter']] },
  { id: 'east', name: 'East Waystation', activity: 'east-hoist-manifest', x: 76, z: 18,
    existing: ['half-loaf', 'east-harness', 'saltshade', 'road-kiln'],
    cues: [['freight-fork', 'Freight Fork', 149, 71, 'awning']] },
  { id: 'flats', name: 'Glasswind Flats', activity: 'glasswind-salt-load', x: 77, z: 126,
    existing: ['kite-pullout', 'dune-picnic', 'salt-frames', 'fossil-comb'],
    cues: [['white-water-turn', 'White Water Turn', 106, 137, 'pan']] },
  { id: 'spring', name: 'West Spring', activity: 'west-spring-gate', x: -128, z: 91,
    existing: ['skitterbank', 'lamp-camp', 'road-horn', 'letter-cairns', 'drywash-slalom'], cues: [] },
];
