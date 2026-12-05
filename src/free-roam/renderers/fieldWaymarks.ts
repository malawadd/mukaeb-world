import { colors, craft, groupArt } from './storybookKit';

export const FIELD_WAYMARKS = [
  { id: 'kiln-turn', route: 'outer-road', x: 138.42, z: 59.29 },
  { id: 'salt-turn', route: 'outer-road', x: 101.34, z: 125.55 },
  { id: 'combstone-turn', route: 'outer-road', x: 42.88, z: 143.64 },
  { id: 'courier-turn', route: 'outer-road', x: -55.11, z: 147.39 },
  { id: 'skitter-turn', route: 'outer-road', x: -94.35, z: 120.06 },
  { id: 'milepost-turn', route: 'outer-road', x: -93.65, z: 50.17 },
  { id: 'yard-turn', route: 'outer-road', x: -62.46, z: 28.06 },
  { id: 'watch-fork', route: 'northwatch-trail', x: -74.8, z: -31.2 },
  { id: 'lower-switchback', route: 'ridge-trail', x: 65.24, z: -95.19 },
  { id: 'upper-switchback', route: 'ridge-trail', x: 91.74, z: -117.67 },
] as const;

function wagonPost() {
  return [
    craft(0, -.13, 0, .92, .34, .72, colors.sandstone, 'stone', 'dressed'),
    craft(0, .2, 0, .25, 1.66, .24, colors.oldTimber, 'timber'),
    craft(.17, 1.36, 0, 1.25, .35, .22, colors.deepGlaze, 'tile', 'dressed'),
    craft(.52, 1.42, 0, .14, .22, .245, colors.linen, 'tile'),
  ];
}

function watchCairn() {
  return [
    craft(0, -.16, 0, 1.13, .46, .88, colors.terra, 'stone', 'outcrop'),
    craft(-.07, .25, .04, .87, .45, .74, colors.pale, 'stone', 'outcrop'),
    craft(.03, .65, .02, .62, .35, .58, colors.salt, 'stone', 'outcrop'),
    craft(.13, .91, .05, .31, .39, .42, colors.blueCloth, 'tile', 'dressed'),
  ];
}

function ridgeSpindle() {
  return [
    craft(0, -.2, 0, .81, .53, .77, colors.grout, 'stone', 'outcrop'),
    craft(0, .28, 0, .21, 1.83, .21, colors.oldTimber, 'timber'),
    craft(0, 1.72, 0, .55, .42, .52, colors.deepGlaze, 'tile', 'dressed'),
    craft(.27, 1.86, 0, .29, .18, .31, colors.ochre, 'tile', 'outcrop'),
    craft(0, 2.1, 0, .29, .15, .29, colors.linen, 'tile'),
  ];
}

export const fieldWaymarks = FIELD_WAYMARKS.map(({ id, route, x, z }) => groupArt(`field-waymark:${id}`, x, z,
  route === 'outer-road' ? wagonPost() : route === 'northwatch-trail' ? watchCairn() : ridgeSpindle()));
