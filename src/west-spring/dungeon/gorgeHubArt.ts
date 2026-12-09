import { piece, pier, solid } from '../stonework/masonry';
import { paving } from '../courtPaths';
import { routeFlag } from '../charterOutposts';
import { springHeightAt as ground } from '../terrain';
import { gorgePortal } from '../quest/gorgeQuest';
import type { QuestBook } from '../quest/questTypes';
import { paintCitizen } from '../../free-roam/renderers/lifeArt';
import { paintWindframe } from '../../free-roam/renderers/vehicleArt';
import type { CubeArt } from '../../free-roam/renderers/cubeArt';
import type { PropGroup } from '../../free-roam/renderers/storybookKit';

const spruce = 0x684d3d, bronze = 0xc48f44, teal = 0x459aa2, milk = 0xecd29b, plum = 0x7b517e;
const { x, z } = gorgePortal;
const poles = [-1, 1].map(side => pier(`gorge-pier-${side}`, x + side * 2.84, z - 1.8, ground, 3.68, .65, .64));
export const gorgeHubSolids = poles.flatMap(pole => pole.solids);
export const gorgeHubArt: PropGroup[] = [
  ...paving('gorge-approach', [{ x: 77.8, z: 14.0 }, { x: 80.1, z: 12.3 }, { x, z }], 2.67, .024, 1.4),
  ...poles.flatMap(pole => pole.art), routeFlag('gorge-sock-west', x - 2.84, z - 1.8, teal, .76),
  routeFlag('gorge-sock-east', x + 2.84, z - 1.8, plum, .76),
  { id: 'gorge-hub-crossbar', x, y: ground(x, z), z, boxes: [
    piece(x, 3.45, z - 1.8, 6.02, .25, .40, spruce, 'timber', 'dressed'),
    ...[-1, 1].flatMap(side => [piece(x + side * 1.88, 2.9, z - 1.62, .075, .58, .09, bronze, 'tile'),
      piece(x + side * 1.88, 2.08, z - 1.55, .63, .81, .10, side < 0 ? teal : plum, 'cloth', 'dressed'),
      piece(x + side * 1.88, 2.55, z - 1.487, .45, .095, .021, milk, 'cloth'),
      piece(x + side * 1.29, .037, z - 1.28, 1.11, .065, .20, side < 0 ? teal : plum, 'tile', 'dressed')]),
  ] },
];

const expressLine = [[82, 13, 0], [88, 8, 6], [99, -5, 13], [101, -17, 17], [96, -45, 32]] as const;
const refugeLine = [[81, 13, 0], [84, 8, 4], [80, -5, 8], [78, -18, 13], [70, -27, 12]] as const;
const cableLine = [[82, 12, 0], [85, 9, 0], [83, -.5, 2], [78, -13, 4], [74, -27, 7]] as const;

function dispatch(tick: number, service: 'express' | 'refuge' | 'cable', reduced: boolean): PropGroup[] {
  const course = service === 'express' ? expressLine : service === 'cable' ? cableLine : refugeLine;
  const cargoTrim = service === 'express' ? teal : service === 'cable' ? bronze : plum;
  const time = tick / 60 % 58;
  if (time > 12) return [];
  const leg = Math.min(3, Math.floor(time / 3)), fraction = time / 3 - leg;
  const a = course[leg], b = course[leg + 1];
  const x = a[0] + (b[0] - a[0]) * fraction, z = a[1] + (b[1] - a[1]) * fraction;
  const y = ground(x, z) + a[2] + (b[2] - a[2]) * fraction;
  const pose = { x, y, z, yaw: Math.atan2(b[0] - a[0], b[1] - a[1]), speed: Math.hypot(b[0] - a[0], b[1] - a[1]) / 3 };
  const boxes: CubeArt[] = [];
  const liftAt = service === 'cable' ? 3.05 : .15;
  paintCitizen(boxes, pose, cargoTrim, 0xb48264, { wave: .12, stride: time < liftAt && !reduced ? Math.sin(time * 16) * .5 : 0 });
  if (time > liftAt) paintWindframe(boxes, pose, time, reduced);
  boxes.push(piece(x, y + .74, z, service === 'cable' ? 1.25 : .88, .42, .68, cargoTrim, 'timber', 'dressed', pose.yaw));
  return [{ id: 'gorge-live-dispatch', x, y, z, boxes }];
}

export function gorgeDispatchArt(book: QuestBook, tick: number, reduced: boolean): PropGroup[] {
  if (!book.flags.gorgeResolved) return [];
  const express = !!book.flags.gorgeExpress;
  const cable = !!book.flags.gorgeCable;
  const x = 80.82, z = 7.04, y = ground(x, z), trim = express ? teal : cable ? bronze : plum;
  const rack: PropGroup = { id: 'gorge-route-issued', x, y, z, boxes: [
    piece(x, y + .05, z, 1.79, .24, 1.04, spruce, 'timber', 'dressed'),
    piece(x, y + .34, z, 1.60, .39, .94, trim, 'timber', 'dressed'),
    piece(x, y + .73, z + .12, .075, 2.02, .077, spruce, 'timber'),
    ...[-1, 1].map(side => piece(x + side * .33, y + 2.12, z + .12, .51, .48, .06, express ? teal : cable ? bronze : milk, 'cloth', 'dressed')),
    ...(cable ? [-.49, .49].map(offset => piece(x + offset, y + .35, z, .10, .43, .98, milk, 'tile', 'dressed')) : []),
  ] };
  return [rack, ...dispatch(Math.max(0, tick - (book.gorgeDispatchedAt ?? 0)), express ? 'express' : cable ? 'cable' : 'refuge', reduced)];
}
