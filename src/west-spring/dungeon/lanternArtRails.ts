import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Point, Position } from '../../free-roam/sim/types';
import { lanternRailFork, lanternRailLength, lanternRailPath, lanternRailSide, lanternRailStations as at,
  lanternRailTrack, type LanternRailBranch, type LanternRailPackage, type LanternRailStage } from './lanternRailLayout';
import { beam, chevron, inlay, rock } from './orchardArtKit';
import { braceBeam, glassGrowth, lanternColors as p, lanternGroup, lanternLens, type Fixture } from './lanternArtKit';

type Region = LanternRailStage | 'matron';
const flat = () => 0;
const steel = 0x725c59, sleeper = 0x6b5959, gravel = 0x635961;
export const lanternRailGauge = .83;
export const branchColor = (route: LanternRailBranch) => route === 'iron' ? p.amber : p.frost;

function boards(x: number, y: number, z: number, w: number, h: number, d: number, color: number, count: number) {
  const width = w / count;
  return Array.from({ length: count }, (_, i) => craft(x + (i - (count - 1) * .5) * width, y, z,
    width - .018, h, d, shade(color, .84 + hash(i, 51, 98) * .26), 'timber', 'dressed'));
}

function trackSegment(from: Position, to: Position, trim: number) {
  const yaw = Math.atan2(to.x - from.x, to.z - from.z);
  const boxes: CubeArt[] = [beam({ ...from, y: .026 }, { ...to, y: .026 }, 2.3, .02, gravel, 'stone')];
  for (const side of [-1, 1] as const) {
    const a = { ...lanternRailSide({ ...from, yaw }, side, lanternRailGauge), y: from.y + .104 };
    const b = { ...lanternRailSide({ ...to, yaw }, side, lanternRailGauge), y: to.y + .104 };
    boxes.push(beam(a, b, .155, .105, steel, 'tile'),
      beam({ ...a, y: a.y + .032 }, { ...b, y: b.y + .032 }, .091, .021, trim, 'tile'));
  }
  return boxes;
}

function trackBranch(room: LanternRailStage, route: LanternRailBranch) {
  const path = lanternRailPath(room, route), useShared = route === 'iron';
  const first = useShared ? 0 : 2, trim = route === 'iron' ? p.brass : p.teal;
  const boxes: CubeArt[] = [];
  for (let i = first; i < path.length - 1; i++) boxes.push(...trackSegment(path[i], path[i + 1], i < 2 ? p.copper : trim));
  const length = lanternRailLength(room, route);
  for (let d = first ? lanternRailFork + .66 : .18; d < length; d += .85) {
    const { x, y, z, yaw } = lanternRailTrack(room, route, d);
    boxes.push(craft(x, y - .027, z, 2.19, .079, .205, shade(sleeper, .87 + hash(Math.trunc(d * 13), 71, 3) * .31),
      'timber', 'dressed', yaw));
    if (d > lanternRailFork + 1 && Math.floor(d * 1.17) % 3 === 0) {
      for (const side of [-1, 1] as const) {
        const tip = lanternRailSide({ x, z, yaw }, side, 1.16);
        boxes.push(craft(tip.x, y + .008, tip.z, .22, .089, .18, branchColor(route), 'tile', 'dressed', yaw));
      }
    }
  }
  return lanternGroup(`${room}-${route}-rails`, { x: route === 'iron' ? 4 : -5, z: -.4 }, boxes, .058, true);
}

export function straightMatronRails() {
  const a = { x: 0, y: .038, z: 13.5 }, b = { x: 0, y: .038, z: -15.25 };
  const boxes = trackSegment(a, b, p.teal);
  for (let z = a.z; z >= b.z; z -= .81) boxes.push(craft(0, .016, z, 2.19, .067, .22, sleeper, 'timber', 'dressed'));
  return lanternGroup('matron-rails', { x: 0, z: -1.1 }, boxes, .026, true);
}

export function packageBoxes(kind: LanternRailPackage, x: number, y: number, z: number, scale = 1): CubeArt[] {
  const green = kind === 'rootstock', wide = green ? .87 : .80, high = green ? .46 : .59;
  const fill = green ? p.jade : p.brass, body = green ? p.cobalt : p.copper;
  const boxes = [craft(x, y, z, wide * scale, high * scale, .66 * scale, body, 'timber', 'dressed'),
    craft(x, y + high * scale, z, (wide + .07) * scale, .08 * scale, .73 * scale, p.cream, 'timber', 'dressed')];
  for (const side of [-1, 1]) boxes.push(craft(x + side * wide * .37 * scale, y + .087 * scale, z + .336 * scale,
    .075 * scale, high * .84 * scale, .045 * scale, fill, 'tile', 'dressed'));
  for (let i = 0; i < 3; i++) boxes.push(craft(x + (i - 1) * .21 * scale, y + (high + .08) * scale, z, .155 * scale,
    (green ? .19 + (i % 2) * .12 : .14) * scale, (green ? .28 : .37) * scale, fill, green ? 'cloth' : 'tile', 'outcrop', .21 * (i - 1)));
  return boxes;
}

function floorMark(room: Region, id: string, point: Point, color: number, yaw = Math.PI, scale = .88) {
  const approach = { x: point.x - Math.sin(yaw) * 1.38, z: point.z - Math.cos(yaw) * 1.38 };
  return lanternGroup(`${room}-${id}-inlay`, point, [...inlay(point, flat, color, .9, 14), ...chevron(approach, yaw, flat, color, scale)], .022, true);
}

function stationStand(room: Region, id: string, point: Point, color: number) {
  const { x, z } = point;
  const boxes = [craft(x, .032, z, 1.55, .12, 1.06, p.slate, 'stone', 'dressed'), ...boards(x, .15, z, 1.31, .39, .87, p.wood, 4),
    craft(x, .54, z, 1.52, .12, .99, p.ochre, 'timber', 'dressed')];
  for (const side of [-1, 1]) boxes.push(craft(x + side * .51, .17, z + .44, .12, .39, .12, color, 'tile'));
  return [lanternGroup(`${room}-${id}-stand`, point, boxes, .37), floorMark(room, id, point, color)];
}

function switchCabin(room: LanternRailStage) {
  const { x, z } = at.switch, boxes = [craft(x, .01, z, 1.39, .15, 1.08, p.slate, 'stone', 'dressed'),
    craft(x, .16, z, .84, .65, .72, p.clay, 'timber', 'dressed'),
    craft(x, .75, z, .98, .15, .86, p.brass, 'tile', 'dressed'),
    craft(x, .16, z + .38, .42, .20, .07, p.amber, 'tile')];
  const board = { x: x + 1.20, z: z - .53 };
  boxes.push(craft(board.x, .013, board.z, .20, 2.48, .19, p.wood, 'timber', 'dressed'),
    craft(board.x, 2.10, board.z, 1.23, .46, .20, p.slate, 'tile', 'dressed'),
    craft(board.x - .34, 2.22, board.z + .11, .42, .12, .05, p.frost, 'lamp'),
    craft(board.x + .34, 2.22, board.z + .11, .42, .12, .05, p.amber, 'lamp'));
  return [lanternGroup(`${room}-switch-cabin`, at.switch, boxes, .63), floorMark(room, 'switch', at.switch, p.amber)];
}

function transferLever(room: LanternRailStage) {
  const { x, z } = at.balance;
  return [...stationStand(room, 'transfer', at.balance, p.copper), lanternGroup(`${room}-transfer-cradle`, at.balance, [
    craft(x, .65, z, 1.24, .087, .73, p.slate, 'tile'),
    craft(x - .34, .75, z, .56, .18, .52, p.copper, 'timber'), craft(x + .34, .75, z, .56, .18, .52, p.jade, 'timber'),
    beam({ x, y: .67, z: z + .31 }, { x, y: 1.27, z: z + .43 }, .10, .105, p.brass, 'tile'),
    craft(x, 1.26, z + .43, .30, .13, .16, p.amber, 'tile'),
  ], .82)];
}

function packingShelves() {
  const groups: PropGroup[] = [];
  for (const side of [-1, 1]) for (const [i, z] of [-9.5, .1, 9.65].entries()) {
    const x = side * 13.82, at = { x, z }, boxes: CubeArt[] = [];
    for (const dz of [-1.36, 1.36]) boxes.push(craft(x - side * .77, .04, z + dz, .38, 3.49, .36, p.wood, 'timber', 'dressed'),
      craft(x + side * .87, .02, z + dz, .35, 3.49, .35, p.wood, 'timber', 'dressed'));
    for (const h of [.48, 1.69, 3.24]) boxes.push(...boards(x, h, z, 1.98, .151, 3.16, p.wood, 5),
      craft(x - side * .99, h + .10, z, .10, .11, 3.20, p.copper, 'tile'));
    boxes.push(...braceBeam({ x, y: .67, z: z - 1.34 }, { x, y: 2.13, z: z + 1.31 }, .82, p.wood),
      ...packageBoxes(i % 2 ? 'rootstock' : 'seal', x, .65, z - .42, .97),
      ...packageBoxes(side === 1 ? 'rootstock' : 'seal', x, 1.84, z + .54, 1.04),
      ...lanternLens({ x: x - side * .55, y: 3.45, z }, p.amber, .75));
    groups.push(lanternGroup(`yard-packing-rack-${side}-${i}`, at, boxes, 1.86));
  }
  return groups;
}

function quietGallery() {
  const atBell = at.bell, { x, z } = atBell, bell = [craft(x, 0, z, 1.08, .13, 1.12, p.slate, 'stone', 'dressed'),
    ...[-1, 1].map(side => craft(x + side * .58, .13, z, .17, 2.26, .192, p.wood, 'timber', 'dressed')),
    craft(x, 2.36, z, 1.39, .18, .33, p.copper, 'tile', 'dressed'), craft(x, 1.94, z, .48, .49, .49, p.brass, 'tile', 'outcrop'),
    craft(x, 1.72, z, .63, .21, .59, p.copper, 'tile', 'dressed'), craft(x, 1.58, z, .09, .16, .08, p.brass, 'tile')];
  const ledges = [-1, 1].flatMap(side => [-14, -9.5, -4.7, .4].map((v, i) => {
    const point = { x: side * (i === 2 ? 13.97 : 13.02), z: v };
    const boxes = rock(point.x + side * .41, -.03, point.z, 2.66, 1.34 + i * .07, 3.65, 0x625a7d, 87 + i + side);
    boxes.push(...glassGrowth({ ...point, y: .88 }, 2.19 - i * .21, i % 2 ? p.teal : p.purple, 17 * i + side, 5));
    return lanternGroup(`gallery-mineral-ledge-${side}-${i}`, point, boxes, 1.16);
  }));
  return [lanternGroup('gallery-quiet-signal', atBell, bell, 1.23), floorMark('gallery', 'quiet-signal', atBell, p.frost),
    ...stationStand('gallery', 'siding', at.siding, p.jade),
    lanternGroup('gallery-siding-wedge', at.siding, [craft(at.siding.x, .66, at.siding.z, .51, .24, .36, p.jade, 'tile', 'outcrop')], .66), ...ledges];
}

export function railChamberArt(room: LanternRailStage): PropGroup[] {
  const fork = at.fork, arrows = [
    ...chevron({ x: -1.29, z: 3.78 }, -1.98, flat, p.frost), ...chevron({ x: 1.31, z: 3.81 }, 2.02, flat, p.amber),
    ...chevron({ x: -2.69, z: 3.04 }, -1.98, flat, p.frost), ...chevron({ x: 2.57, z: 2.86 }, 2.02, flat, p.amber),
  ];
  const dock = [...inlay(at.dock, flat, p.jade, 1.6, 19), ...chevron({ x: 0, z: -11.6 }, Math.PI, flat, p.jade, 1.12)];
  const common = [trackBranch(room, 'iron'), trackBranch(room, room === 'yard' ? 'bank' : 'quiet'), ...switchCabin(room), ...transferLever(room),
    lanternGroup(`${room}-fork-markers`, fork, arrows, .025, true), lanternGroup(`${room}-dispatch-inlay`, at.dock, dock, .03, true)];
  return room === 'yard' ? [...common, ...packingShelves(), ...stationStand(room, 'seal', at.seal, p.amber),
    ...stationStand(room, 'rootstock', at.rootstock, p.jade), ...stationStand(room, 'strap', at.strap, p.cream),
    ...stationStand(room, 'ballast', at.ballast, p.blue)] : [...common, ...quietGallery()];
}

const fixture = (point: Point, halfWidth: number, halfDepth: number, height: number): Fixture => ({ at: point, halfWidth, halfDepth, height });
export function railFixtures(room: LanternRailStage): Fixture[] {
  const common = [fixture(at.switch, .46, .39, .87), fixture({ x: at.switch.x + 1.2, z: at.switch.z - .53 }, .11, .11, 2.50),
    fixture(at.balance, .71, .50, .74)];
  if (room === 'yard') return [...common, ...[at.seal, at.rootstock, at.ballast, at.strap].map(point => fixture(point, .69, .50, .65)),
    ...[-1, 1].flatMap(side => [-9.5, .10, 9.65].map(z => fixture({ x: side * 13.82, z }, 1.02, 1.54, 3.45)))];
  return [...common, fixture(at.siding, .69, .50, .65), fixture(at.bell, .51, .52, 2.30),
    ...[-1, 1].flatMap(side => [-14, -9.50, -4.70, .40].map((z, i) => fixture({ x: side * (i === 2 ? 14.37 : 13.43), z }, 1.18, 1.53, 1.37)))];
}
