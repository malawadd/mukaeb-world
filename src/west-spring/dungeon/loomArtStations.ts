import { shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, pottery, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Point } from '../../free-roam/sim/types';
import { beam, beamAt, chevron } from './orchardArtKit';
import { diamond, enamelPlaque, floor, floorMark, localParts, loomColors as p, loomGroup } from './loomArtKit';
import { loomLayout } from './loomLayout';

export type LoomArtLayout = {
  shutter: Point; amber: Point; blue: Point; lift: Point; inspect: Point; polish: Point;
  diffuser: Point; reset: Point; head: Point; amberEye: Point; blueEye: Point;
};

export type Fixture = Point & { halfWidth: number; halfDepth: number; height: number };

export function loomFixtures(s: LoomArtLayout): Fixture[] {
  return [
    { ...s.head, halfWidth: .53, halfDepth: .90, height: 3.5 },
    { ...s.amberEye, halfWidth: .61, halfDepth: .76, height: 3.4 },
    { ...s.blueEye, halfWidth: 1.02, halfDepth: .41, height: 3.52 },
    { x: s.polish.x - .93, z: s.polish.z + .18, halfWidth: .47, halfDepth: .91, height: 1.41 },
    { x: s.inspect.x + .93, z: s.inspect.z + .29, halfWidth: .51, halfDepth: .94, height: 1.51 },
    { x: s.reset.x - .91, z: s.reset.z + .29, halfWidth: .47, halfDepth: .82, height: .83 },
    ...[-1, 1].map(side => ({ x: s.lift.x + side * 1.21, z: s.lift.z, halfWidth: .24, halfDepth: .56, height: 4.81 })),
  ];
}

function channeledBench(id: string, source: Point, tint: number, face: number, wide = 1.7, low = false) {
  const height = low ? .60 : 1.12, x = source.x + Math.sin(-face) * .93, z = source.z - Math.cos(face) * .29;
  const at = { x, z }, boxes: CubeArt[] = [];
  boxes.push(craft(0, .035, 0, wide, .16, 1.03, p.umber, 'stone', 'dressed'),
    craft(0, height - .13, 0, wide, .15, .97, p.teak, 'timber', 'dressed'),
    craft(0, height + .027, .45, wide - .16, .09, .098, tint, 'tile', 'dressed'));
  for (const side of [-1, 1]) boxes.push(craft(side * (wide * .5 - .15), .16, .02, .19,
    height - .30, .76, p.timber, 'timber', 'dressed'));
  boxes.push(craft(0, .36, -.08, wide - .28, .09, .70, p.timber, 'timber', 'dressed'));
  for (let k = 0; k < 4; k++) {
    const place = (k - 1.5) * .31;
    boxes.push(craft(place, height + .023, .13, .21, .047, .35, shade(tint, .80 + k * .12), 'tile', 'dressed', k * .21));
    if (k % 2 === 0) boxes.push(...pottery(place, .47, .13, .34, k ? p.honey : p.celadon));
  }
  if (id === 'polish') boxes.push(craft(-.21, height + .07, -.19, .61, .08, .39, p.cobalt, 'cloth', 'dressed'),
    craft(.38, height + .06, -.13, .15, .21, .18, p.mint, 'tile', 'dressed'));
  if (id === 'inspect') boxes.push(...enamelPlaque({ x: .53, z: -.18 }, p.honey, 0, height + .04, .33));
  return loomGroup(`bench-${id}`, at, localParts(at, boxes, face), height * .62);
}

export function lensPillar(id: string, at: Point, face: number, tint: number, height: number) {
  const boxes: CubeArt[] = [craft(0, -.045, 0, 1.58, .24, 1.10, p.umber, 'stone', 'dressed'),
    craft(0, .191, 0, 1.28, .18, .95, p.plaster, 'brick', 'dressed'),
    craft(0, .37, -.17, 1.08, height + .35, .69, p.clay, 'brick', 'dressed'),
    craft(0, .89, .22, 1.15, .135, .72, p.celadon, 'tile', 'dressed'),
    craft(0, height - .64, .10, 1.46, 1.29, .70, p.ink, 'tile', 'dressed'),
    craft(0, height - .43, .46, 1.10, .85, .23, p.brass, 'tile', 'dressed'),
    craft(0, height - .34, .59, .82, .68, .165, tint, 'tile', 'dressed'),
    craft(0, height + .55, .11, 1.52, .18, .79, p.plaster, 'stone', 'dressed')];
  for (let k = 0; k < 5; k++) boxes.push(craft((k - 2) * .218, .57, .23, .103, .25, .11,
    shade(tint, .65 + k * .115), 'tile', 'dressed'));
  for (const side of [-1, 1]) boxes.push(craft(side * .51, height - .46, .70, .096, .89, .08,
    p.ink, 'tile', 'dressed'));
  return loomGroup(`lens-frame-${id}`, at, localParts(at, boxes, face), height * .84);
}

function pressMechanism(at: Point, face: number, id: string) {
  const bronze: CubeArt[] = [];
  for (const side of [-1, 1]) {
    const x = side * .83;
    bronze.push(craft(x, 0, .02, .61, .36, .88, p.umber, 'stone', 'dressed'),
      craft(x, .34, .02, .34, 3.49, .35, p.timber, 'timber', 'dressed'),
      craft(x, 3.20, .02, .46, .47, .50, p.copper, 'tile', 'dressed'),
      beam({ x: x * .66, y: .9, z: -.29 }, { x: x * 1.12, y: 1.7, z: -.64 }, .16, .17, p.copper, 'tile'));
  }
  bronze.push(craft(0, 3.70, 0, 2.21, .38, .76, p.teak, 'timber', 'dressed'),
    craft(0, .65, .16, 1.34, .28, 1.02, p.ink, 'tile', 'dressed'),
    craft(0, .92, .16, 1.23, .09, .92, p.brass, 'tile', 'dressed'),
    craft(0, .54, .70, 1.35, .17, .15, p.celadon, 'tile', 'dressed'));
  return loomGroup(`printing-jig-${id}`, at, localParts(at, bronze, face), 2.1);
}

function liftFrame(at: Point) {
  const boxes = [craft(at.x, -.11, at.z, 2.68, .19, 2.62, p.ink, 'tile', 'dressed'),
    craft(at.x, 4.65, at.z, 3.18, .24, .67, p.teak, 'timber', 'dressed'),
    craft(at.x, 4.89, at.z, 2.93, .16, .56, p.celadon, 'tile', 'dressed')];
  for (const side of [-1, 1]) {
    const x = at.x + side * 1.21;
    boxes.push(craft(x, 0, at.z, .58, .37, 1.20, p.umber, 'stone', 'dressed'),
      craft(x, .35, at.z, .36, 4.38, .33, p.timber, 'timber', 'dressed'),
      craft(x - side * .21, .42, at.z, .094, 4.30, .24, p.brass, 'tile', 'dressed'));
  }
  return loomGroup('freight-lift-frame', at, boxes, 2.35);
}

function smallStation(name: string, at: Point, tint: number, yaw: number, high: number) {
  const boxes = [craft(0, 0, .25, .67, .12, .48, p.umber, 'stone', 'dressed'),
    craft(0, .12, .31, .21, high - .23, .24, p.timber, 'timber', 'dressed'),
    craft(0, high - .18, .32, .55, .25, .47, p.ink, 'tile', 'dressed'),
    craft(0, high + .08, .31, .34, .09, .32, tint, 'tile', 'dressed')];
  return loomGroup(`small-control-${name}`, at, localParts(at, boxes, yaw), high * .63);
}

export function socketsArt(nodes: readonly Point[]): PropGroup[] {
  const art = nodes.map((at, i) => {
    const tint = at.z > 2 ? p.celadon : at.z < -2 ? p.cobalt : p.honey;
    const boxes = [craft(at.x, .018, at.z, 1.16, .041, 1.16, p.umber, 'tile', 'dressed'),
      ...diamond(at, tint, .73, .104)];
    for (const sign of [-1, 1]) boxes.push(craft(at.x + sign * .34, .048, at.z, .11, .07, .64,
      p.brass, 'tile', 'dressed'));
    return loomGroup(`mirror-socket-${i}`, at, boxes, 0, true);
  });
  for (const z of [...new Set(nodes.map(node => node.z))]) {
    const row = nodes.filter(node => node.z === z), start = row[0], end = row.at(-1);
    if (!start || !end || start.x === end.x) continue;
    const rails = [-1, 1].map(sign => beamAt({ x: start.x, z: z + sign * .24 }, { x: end.x, z: z + sign * .24 },
      floor, .066, p.teak, 'timber', .029));
    art.push(loomGroup(`optics-rail-${z}`, start, rails, 0, true));
  }
  return art;
}

function routeGlyphs(inspection: Point): PropGroup[] {
  const liftTurn = loomLayout.pins['lift-turn'], blueTurn = loomLayout.pins['blue-turn'];
  const lift = loomLayout.stations.lift;
  const arrows = [liftTurn, lift].map((at, i) => loomGroup(`gold-lift-arrows-${i}`, at,
    [1.06, 1.72].flatMap(z => chevron({ x: at.x, z: at.z + z }, Math.PI, () => .063, p.amber, .84)), 0, true));
  const blue = loomGroup('blue-turn-diamond', blueTurn, [
    ...diamond(blueTurn, p.sky, 1.10, .11), ...diamond(blueTurn, p.cobalt, 1.42, .103),
  ], 0, true);
  const inspect = loomGroup('inspect-glaze-stitches', inspection, [-1, 1].map(side =>
    craft(inspection.x + side * .19, .063, inspection.z + 1.09, .22, .018, 1.42, side < 0 ? p.amber : p.sky, 'tile', 'dressed')), 0, true);
  const panel = { x: inspection.x + 1.36, z: inspection.z + .66 };
  const sign = loomGroup('inspect-paired-tiles', panel, [craft(panel.x, .05, panel.z, .14, 2.25, .17, p.timber, 'timber'),
    craft(panel.x, 2.04, panel.z, 1.13, .53, .19, p.ink, 'timber', 'dressed'),
    ...[-1, 1].map(side => craft(panel.x + side * .233, 2.11, panel.z + .113, .31, .33, .08,
      side < 0 ? p.amber : p.sky, 'tile', 'dressed', side * .16))], 1.16);
  return [blue, inspect, sign, ...arrows];
}

export function loomStations(s: LoomArtLayout, opticalHeight: number) {
  return [lensPillar('head', s.head, Math.PI / 2, p.white, opticalHeight),
    lensPillar('amber', s.amberEye, -Math.PI / 2, p.honey, opticalHeight),
    lensPillar('blue', s.blueEye, 0, p.cobalt, opticalHeight),
    pressMechanism({ x: s.amberEye.x + 1.48, z: s.amberEye.z }, -Math.PI / 2, 'amber'),
    pressMechanism({ x: s.blueEye.x, z: s.blueEye.z - 1.56 }, 0, 'blue'),
    channeledBench('polish', s.polish, p.cobalt, Math.PI / 2), channeledBench('inspect', s.inspect, p.honey, -Math.PI / 2),
    channeledBench('reset', s.reset, p.celadon, Math.PI / 2, 1.52, true),
    smallStation('amber', s.amber, p.honey, -.22, 1.2), smallStation('blue', s.blue, p.cobalt, .22, 1.2),
    smallStation('shutter', s.shutter, p.brass, -Math.PI / 2, 1.32), liftFrame(s.lift),
    floorMark('shutter', s.shutter, p.honey, .64), floorMark('amber-press', s.amber, p.honey, .83, Math.PI / 3),
    floorMark('blue-press', s.blue, p.cobalt, .83, -.55), floorMark('freight-lift', s.lift, p.celadon, 1.22, Math.PI),
    floorMark('polish', s.polish, p.cobalt, .71, -Math.PI / 2), floorMark('inspect', s.inspect, p.honey, .71, .5),
    floorMark('reset', s.reset, p.celadon, .64, -Math.PI / 2), ...routeGlyphs(s.inspect),
    loomGroup('diffuser-tread', s.diffuser, [...diamond(s.diffuser, p.celadon, .88, .09),
      ...chevron(s.diffuser, Math.PI, floor, p.celadon, .8)], 0, true)];
}
