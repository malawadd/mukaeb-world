import { pottery, type PropGroup } from '../free-roam/renderers/storybookKit';
import type { Monument } from '../free-roam/sim/types';
import { dressedWall, shadeCloth, tiledFloor } from './stonework/domestic';
import { piece, pier, solid } from './stonework/masonry';
import { springHeightAt as ground } from './terrain';

const clay = 0xc98c61, pale = 0xebbd83, blue = 0x354e81, orange = 0xe59045, teal = 0x357f79, timber = 0x6c4939;
const art: PropGroup[] = [], solids: Monument[] = [];

export function routeFlag(id: string, x: number, z: number, color: number, size = 1): PropGroup {
  const y = ground(x, z), height = 4.5 * size;
  return { id: `spring-flag-${id}`, x, y, z, boxes: [
    piece(x, y, z, 1.19 * size, .32, 1.12 * size, pale, 'stone', 'dressed'),
    piece(x, y + .24, z, .204 * size, height, .21 * size, timber, 'timber'),
    piece(x, y + height + .06, z, .273, .25, .273, orange, 'tile', 'dressed'),
    piece(x + .51 * size, y + height - .16, z, 1.20 * size, .14, .15, timber, 'timber'),
    piece(x + .55 * size, y + height - 1.25 * size, z, .91 * size, 1.02 * size, .085, color, 'cloth'),
    piece(x + .34 * size, y + height - 1.42 * size, z, .36 * size, .21 * size, .092, color, 'cloth'),
    piece(x + .75 * size, y + height - 1.46 * size, z, .37 * size, .25 * size, .096, color, 'cloth'),
    piece(x + .51 * size, y + height - .89 * size, z + .053, .28 * size, .26 * size, .036, pale, 'cloth'),
  ] };
}

function shed(id: string, x: number, z: number, w: number, d: number) {
  const y = ground(x, z), crest = y + 5.8;
  art.push(tiledFloor(`${id}-yard`, x, z, w, d, ground), shadeCloth(`${id}-shade`, x, crest, z, w, d));
  for (const dx of [w * .5, -w * .5]) for (const dz of [d * .5, -d * .5]) {
    const support = pier(`${id}-${dx}-${dz}`, x + dx, z + dz, ground, crest, .73, .75);
    art.push(...support.art);
    solids.push(...support.solids);
  }
}

function watchGate() {
  const y = ground(0, 126), z = 126.2;
  const gate = dressedWall({ id: 'spring-charter-gate', x: 0, z, width: 20.1, depth: 1.38, axis: 'x', floor: y - .16, crest: y + 10.18,
    openings: [{ at: 0, width: 10.24, spring: y + 4.9, rise: 3.45, pointed: true }], color: clay });
  art.push(...gate.art);
  solids.push(...gate.solids);
  const lanterns = [];
  for (const side of [-1, 1]) {
    const x = side * 7.34;
    lanterns.push(piece(x, y + 10.18, z, 3.16, .32, 2.38, teal, 'tile', 'dressed'),
      piece(x, y + 10.49, z, 1.45, .95, 1.37, 0xffbd6b, 'lamp', 'dressed'),
      piece(x, y + 11.34, z, 1.88, .28, 1.78, teal, 'tile', 'dressed'));
    art.push(routeFlag(`departure-${side}`, x, 119.9, blue, 1.08));
  }
  art.push({ id: 'spring-south-caravan-lanterns', x: 0, y: y + 10.3, z, boxes: lanterns });
}

function lowRack(id: string, x: number, z: number, color: number) {
  const y = ground(x, z), bench = piece(x, y, z, 3.42, 1.1, 1.14, timber, 'timber', 'dressed');
  art.push({ id, x, y, z, boxes: [bench, piece(x, y + 1.05, z, 3.68, .15, 1.33, pale, 'timber', 'dressed'),
    ...pottery(x - 1.1, y + 1.2, z, .76, teal), ...pottery(x - .24, y + 1.2, z, .8, color),
    piece(x + .79, y + 1.20, z, 1.26, .099, .67, color, 'cloth')] });
  solids.push(solid(id, bench));
}

shed('spring-charter-checkpoint', -7.1, 114.95, 8.9, 8.1);
shed('spring-charter-spares', -21.4, 100.25, 6.35, 4.75);
lowRack('spring-spare-harness', -23.69, 100.07, 0x9b603d);
lowRack('spring-outbound-rack', 7.14, 111.73, blue);
art.push(tiledFloor('spring-charter-test-lanes', 4.8, 101.6, 18.8, 11.4, ground, true));
art.push(tiledFloor('spring-charter-assembly-yard', 0, 121, 21.5, 11.6, ground));
watchGate();

const lookout = { x: 96, z: -48 };
art.push(tiledFloor('spring-signal-plateau', lookout.x, lookout.z, 15.7, 13.34, ground));
shed('spring-signal-refuge', 101.75, -50.0, 5.0, 6.56);
lowRack('spring-signal-repair-bench', 102.2, -50.37, orange);
for (const [id, x, z, tint] of [
  ['welcome', 3.9, 66.63, blue], ['gorge', -6.26, 32.64, orange], ['reed', -44.4, 53.8, 0x7b5192],
  ['east', 62.5, 29.9, orange], ['kite-base', 79.75, 12.8, orange], ['kite-high', 94.64, -51.6, orange],
  ['kite-low', 91.25, -11.17, blue], ['freight', 2.53, 101.5, blue], ['kiln', 98.4, 24.0, orange],
] as const) art.push(routeFlag(id, x, z, tint));

export const charterOutpostArt = art;
export const charterOutpostSolids = solids;
