import type { CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, pottery, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Position } from '../../free-roam/sim/types';
import { beam } from './orchardArtKit';
import { arrow, diamond, fitted, gorgeColors as p, gorgeGroup, stoneFins, tussock } from './gorgeArtKit';
import { beacon, kiteRack, retainingBand, shadeRig, shelfSafety } from './gorgeArtStructures';
import { shelfStone, stripeLane } from './gorgeArtTerrain';
import { gorgeFacing, gorgeLayout as layout, gorgeShelves, type GorgeSurface } from './gorgeLayout';

const shelves = layout.shelves;
const at = (id: GorgeSurface, x: number, z: number) => ({ x: shelves[id].x + x, z: shelves[id].z + z, y: shelves[id].y });
const ground = () => layout.bounds.minY;

function bench(id: string, point: Position, scale: number, tint: number, yaw: number) {
  const items = [craft(0, .86, 0, 2.23, .15, 1.06, p.reed, 'timber', 'dressed'),
    craft(0, .43, 0, 1.69, .10, .79, p.timber, 'timber', 'dressed'),
    craft(0, 1.025, .07, .64, .063, .64, tint, 'cloth', 'dressed', .25),
    craft(.60, 1.013, -.31, .31, .13, .37, p.night, 'timber', 'dressed'),
    ...pottery(-.67, 1.02, -.21, .27, p.ice)];
  for (const side of [-1, 1]) items.push(craft(side * .83, 0, 0, .20, .86, .77, p.timber, 'timber', 'dressed'));
  const art = items.map(piece => ({ ...piece, x: piece.x * scale, y: piece.y * scale, z: piece.z * scale,
    w: piece.w * scale, h: piece.h * scale, d: piece.d * scale }));
  return gorgeGroup(`bench-${id}`, { ...point, y: point.y + .63 }, fitted(point, art, yaw));
}

function routeRigs() {
  const groups: PropGroup[] = [];
  for (const route of ['windward', 'saddle'] as const) {
    const sign = route === 'windward' ? -1 : 1, tint = route === 'windward' ? p.ice : p.amber;
    groups.push(shadeRig(`${route}-shelter`, at(route, sign * 4.7, 2.94), 1.12, sign * .28, sign < 0 ? 0 : 1),
      beacon(`${route}-landing`, at(route, -sign * 5.7, 4.34), tint),
      beacon(`${route}-launch`, at(route, sign * 4.7, -5.5), tint),
      bench(`${route}-gear`, at(route, sign * 3.75, -.96), .84, tint, sign * Math.PI / 2));
  }
  return groups;
}

function surveyRig(point: Position, heading: number) {
  const parts = [craft(0, -.015, 0, 1.76, .19, 1.73, p.shadow, 'stone', 'dressed'),
    craft(0, .169, 0, .82, .25, .83, p.brass, 'tile', 'dressed'),
    craft(0, .425, 0, .31, 1.26, .29, p.timber, 'timber', 'dressed')];
  for (const side of [-1, 1]) parts.push(beam({ x: side * .45, y: .25, z: -.16 }, { x: 0, y: 1.19, z: .06 },
    .14, .14, p.timber));
  parts.push(...[.44, .25, .08].map((width, i) => ({ ...craft(0, 1.54 + .10 * i, .16 + i * .25, width,
    .32 - i * .041, .57 - i * .10, i % 2 ? p.teal : p.brass, 'tile', 'dressed'), riseZ: .13 })));
  parts.push(craft(0, 1.77, .74, .196, .167, .078, p.ice, 'lamp', 'dressed'));
  return gorgeGroup('watch-survey-glass', { ...point, y: point.y + .93 }, fitted(point, parts, heading));
}

function guidance() {
  const yardPath = [stripeLane(at('yard', 0, -2), 5.6, 7.9, Math.PI, p.ice),
    stripeLane(at('practice', 0, 0), 5.9, 8.3, Math.PI, p.ice),
    ...[-1, 1].map(sign => stripeLane(at('watch', sign * 4, -3.24), 2.58, 4.84, Math.PI - sign * .54,
      sign < 0 ? p.ice : p.saffron))];
  const symbols = [-1, 1].map(side => {
    const mark = at('watch', side * 4.2, -4.45), tint = side < 0 ? p.ice : p.amber;
    const boxes = [...diamond(mark, .61, tint, .12), ...arrow(mark, 1.04, tint, Math.PI - side * .60)];
    return gorgeGroup(`route-cue-${side}`, mark, boxes, true);
  });
  return [...yardPath, ...symbols];
}

function catchRig(point: Position) {
  const boxes: CubeArt[] = [];
  for (const side of [-1, 1]) {
    const x = side * 3.24;
    boxes.push(craft(x, 0, 0, .55, .21, .66, p.shadow, 'stone', 'dressed'),
      craft(x, .19, -.11, .23, 1.80, .29, p.timber, 'timber', 'dressed'),
      beam({ x: x + side * .46, y: .17, z: -.64 }, { x, y: 1.83, z: -.10 }, .092, .104, p.reed));
  }
  for (let i = 0; i < 8; i++) {
    const x = (i - 3.5) * .72;
    boxes.push(beam({ x, y: 1.02, z: -.02 }, { x: x + .19, y: .37, z: .91 }, .065, .087, i % 2 ? p.linen : p.amber, 'cloth'));
  }
  for (let i = 0; i < 4; i++) boxes.push(beam({ x: -3.3, y: 1.19 - i * .22, z: i * .29 },
    { x: 3.3, y: 1.19 - i * .22, z: i * .29 }, .082, .088, i % 2 ? p.linen : p.amber, 'cloth'));
  return gorgeGroup('catch-shelf-sling', { ...point, y: point.y + .87 }, fitted(point, boxes));
}

function dispatchAwning() {
  const point = at('depot', -5.66, -1.63), frame = shadeRig('receiving-yard', point, 1.14, Math.PI, 0);
  return [frame, bench('dispatch', at('depot', -2.95, -.53), .88, p.ice, Math.PI),
    kiteRack('return-frames', at('depot', -5.2, 3.21), p.jade, -Math.PI * .51, 2),
    beacon('receiving-deck', at('depot', 6.7, 5.02), p.jade, 1.09)];
}

function recoveryTow() {
  const point = layout.towRamp, yaw = gorgeFacing(point, layout.dispatch);
  const frames = [-1, 1].flatMap(side => [craft(side * .75, .01, 0, .22, .20, 3.65, p.brass, 'tile', 'dressed'),
    craft(side * .95, .02, -1.28, .32, .58, .57, p.timber, 'timber'),
    craft(side * .95, .56, -1.28, .34, .16, .50, p.ice, 'lamp')]);
  return [gorgeGroup('catch-tow-rail', point, [...fitted(point, frames, yaw), ...arrow(point, 1.08, p.ice, yaw)]),
    stripeLane(at('recovery', 1.35, 2.58), 2.22, 4.25, yaw, p.ice),
    beacon('catch-tow-turn', at('recovery', -1.4, 2.7), p.ice, .84),
    beacon('catch-tow-station', at('recovery', 3.0, 6.9), p.ice, .91)];
}

export function gorgeLandmarks() {
  const links: Record<GorgeSurface, GorgeSurface> = { yard: 'practice', practice: 'watch', watch: 'windward',
    windward: 'notch', saddle: 'notch', recovery: 'depot', notch: 'depot', depot: 'yard' };
  const art: PropGroup[] = gorgeShelves.flatMap(([id, position]) => {
    const shelf = { ...position, id };
    return [...shelfStone(shelf, ground), ...retainingBand(shelf), ...shelfSafety(shelf, gorgeFacing(shelf, shelves[links[id]]))];
  });
  const finTops = layout.fins.map((fin, i) => {
    const foot = { ...fin, y: ground() }, height = fin.y - foot.y;
    const boxes = stoneFins(foot, fin.halfWidth * 1.91, fin.halfDepth * 1.93, height, 119 + i, .02);
    const atFin = { x: fin.x, y: fin.y, z: fin.z };
    boxes.push(...tussock(atFin, .95, 31 + i), craft(foot.x, fin.y - .26, foot.z, fin.halfWidth * .95,
      .25, fin.halfDepth * .99, p.cap, 'stone', 'dressed'));
    return { ...gorgeGroup(`split-saddle-fin-${i}`, { ...fin, y: foot.y + height * .47 }, boxes),
      cutaway: { width: fin.halfWidth * 2.32, depth: fin.halfDepth * 2.29, bottom: fin.y + .13 } };
  });
  return [...art, ...finTops, ...guidance(), ...routeRigs(), ...dispatchAwning(), ...recoveryTow(),
    shadeRig('practice-tenders', at('yard', -6.71, 2.6), 1.31, .10, 2),
    kiteRack('yard-dispatch', at('yard', 7.13, .83), p.jade, -Math.PI / 2, 4),
    bench('practice-west', at('yard', -6.91, -1.88), 1, p.ice, .2),
    bench('practice-east', at('yard', 6.20, -1.88), 1, p.amber, -.16),
    beacon('practice-left', at('practice', -5.11, -2.82), p.ice), beacon('practice-right', at('practice', 5.12, -2.82), p.ice),
    shadeRig('watch-tent', at('watch', 5.51, 3.6), 1.0, -.24, 0),
    surveyRig(at('watch', -5.4, -3.66), gorgeFacing(shelves.watch, shelves.notch)),
    bench('wind-reading', at('watch', 5.5, 1.3), .83, p.ice, -.13),
    catchRig(at('recovery', -1.3, -3.50)), beacon('catch-refuge', at('recovery', -5.4, 1.77), p.amber),
    shadeRig('rider-refuge', at('notch', 5.2, -2.64), 1.00, -.32, 1),
    bench('courier-records', at('notch', -5.5, -.75), .87, p.linen, .17),
    beacon('rider-notch', at('notch', -5.78, 4.09), p.linen, 1.34)];
}
