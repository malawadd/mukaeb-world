import { placeBoxes, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { paintCitizen } from '../../free-roam/renderers/lifeArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import { paintVehicle } from '../../free-roam/renderers/vehicleArt';
import { springHeightAt } from '../terrain';
import type { QuestBook } from './questTypes';

export type DepartureBook = QuestBook & { departedAt?: number };

const cedar = 0x774937, pale = 0xcd9d65, wheelIron = 0x544f49;
const teal = 0x498286, saffron = 0xc78246, brass = 0xd9b066, green = 0x87a350;
const speed = 2.75;
const way = [{ x: 3.1, z: 118.1 }, { x: 2.1, z: 123.2 }, { x: 1.8, z: 126 }, { x: 1.8, z: 137.2 }];
const route = way.slice(1).map((end, index) => {
  const start = way[index], x = end.x - start.x, z = end.z - start.z;
  return { start, x, z, length: Math.hypot(x, z), yaw: Math.atan2(x, z) };
});

function travel(distance: number) {
  for (const leg of route) {
    if (distance <= leg.length) {
      const t = distance / leg.length;
      return { x: leg.start.x + leg.x * t, z: leg.start.z + leg.z * t, yaw: leg.yaw };
    }
    distance -= leg.length;
  }
  return null;
}

function wheels(seconds: number, moving: boolean, reduced: boolean): CubeArt[] {
  const phase = moving && !reduced ? seconds * 5.7 : 0;
  const parts: CubeArt[] = [];
  for (const side of [-1, 1]) for (const z of [-1.13, .90]) {
    const x = side * 1.13;
    for (let n = -3; n <= 3; n++) {
      const y = n * .13;
      parts.push(craft(x, .46 + y - .061, z, .22, .128, 2 * Math.sqrt(.44 ** 2 - y ** 2), wheelIron, 'timber'));
    }
    for (let i = 0; i < 5; i++) {
      const angle = i * Math.PI * 2 / 5 + phase;
      parts.push(craft(x + side * .119, .45 + Math.sin(angle) * .30, z + Math.cos(angle) * .30,
        .055, .091, .096, pale, 'timber', 'dressed'));
    }
    parts.push(craft(x + side * .11, .416, z, .12, .14, .145, brass, 'tile', 'dressed'));
  }
  return parts;
}

function load(book: DepartureBook): CubeArt[] {
  if (book.flags.freightWater) return [
    craft(0, .88, -.46, .98, .71, .90, teal, 'timber', 'outcrop'),
    craft(0, 1.50, -.46, .82, .12, .79, pale, 'timber', 'dressed'),
    craft(0, 1.62, -.46, .23, .15, .22, brass, 'tile', 'dressed'),
    ...[-.71, -.19].map((z) => craft(0, 1.07, z, 1.05, .12, .13, brass, 'timber')),
  ];
  if (!book.flags.freightFruit) return [];
  return [
    craft(0, .87, -.62, 1.22, .41, 1.05, cedar, 'timber', 'dressed'),
    ...[-.38, 0, .38].flatMap((x, i) => [-.93, -.59, -.27].map((z) =>
      craft(x, 1.26, z, .24, .22, .25, i % 2 ? saffron : green, 'cloth', 'outcrop'))),
    craft(0, 1.35, -.62, .12, .12, 1.13, brass, 'cloth'),
  ];
}

function emptyBay(book: DepartureBook): PropGroup {
  const x = way[0].x + 1.9, z = way[0].z, y = springHeightAt(x, z);
  const accent = book.flags.tradeCharter ? saffron : teal;
  return { id: 'quest-response-cleared-wagon-bay', x, y, z, boxes: [
    craft(x, y, z, .19, 1.67, .19, cedar, 'timber'),
    craft(x + .34, y + 1.24, z, .71, .38, .101, accent, 'cloth'),
    craft(x + .29, y + 1.28, z + .061, .39, .073, .032, pale, 'cloth'),
    craft(x, y + 1.64, z, .27, .12, .27, brass, 'tile', 'dressed'),
  ] };
}

export function questWagon(book: DepartureBook, tick: number, reduced: boolean): PropGroup[] {
  const moving = !!book.flags.wagonDeparted;
  if (!book.flags.freightCleared && !moving) return [];
  const cue = moving ? [emptyBay(book)] : [];
  if (moving && book.departedAt === undefined) return cue;
  const seconds = moving ? Math.max(0, (tick - (book.departedAt ?? tick)) / 60) : 0;
  const at = travel(seconds * speed);
  if (!at) return cue;
  const { x, z, yaw } = at, y = springHeightAt(x, z);
  const accent = book.flags.tradeCharter ? saffron : teal;
  const boxes: CubeArt[] = [];
  placeBoxes(boxes, { x, y, z, yaw }, [
    craft(0, .61, .01, 1.94, .26, 3.18, cedar, 'timber', 'dressed'),
    craft(0, .83, .01, 1.81, .12, 3.12, pale, 'timber'),
    craft(0, .90, -.60, 1.74, .11, 1.35, accent, 'cloth', 'dressed'),
    craft(0, 1.02, .89, 1.39, .14, .47, cedar, 'timber'),
    ...[-1, 1].flatMap((side) => [
      craft(side * .94, .94, -.63, .11, .37, 1.95, pale, 'timber'),
      craft(side * .46, .59, 2.06, .13, .13, 1.89, cedar, 'timber'),
    ]),
    craft(0, .84, -1.52, 1.85, .37, .17, cedar, 'timber', 'dressed'),
    craft(.55, 1.18, -1.64, .27, .22, .13, 0xebb46d, 'lamp', 'dressed'),
    ...load(book), ...wheels(seconds, moving, reduced),
  ]);
  const hx = x + Math.sin(yaw) * 3.05, hz = z + Math.cos(yaw) * 3.05;
  paintVehicle(boxes, { x: hx, y: springHeightAt(hx, hz), z: hz, yaw, speed: moving ? speed : 0 },
    'horse', seconds, reduced, 0xa97c5d);
  if (moving) paintCitizen(boxes, { x: x + Math.sin(yaw) * .87, y: y + 1.01, z: z + Math.cos(yaw) * .87, yaw },
    0x64785c, 0xbd906d, { seated: true, stride: 0, wave: 0 });
  return [{ id: 'quest-response-charter-wagon', x, y, z, boxes }, ...cue];
}
