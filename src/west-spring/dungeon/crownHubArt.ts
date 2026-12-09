import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import { paving } from '../courtPaths';
import { crownDesk, crownPortal } from '../quest/crownQuest';
import type { QuestBook } from '../quest/questTypes';
import { piece, solid } from '../stonework/masonry';
import { springHeightAt as ground } from '../terrain';

const teal = 0x397f86, dark = 0x573e3d, rock = 0xa46f54, ivory = 0xd6bd91, gold = 0xd7ab62;
const doorY = ground(crownPortal.x, crownPortal.z);
const door = { x: crownPortal.x, y: doorY, z: crownPortal.z - 2.45 };
const sides = [-1, 1].map(side => ({ x: door.x + side * 2.7, z: door.z, side }));
const columns = sides.map(side => piece(side.x, doorY, side.z, 1.72, 5.15, 1.7, rock, 'stone', 'dressed'));
const header = piece(door.x, doorY + 4.6, door.z, 6.65, 1.1, 1.45, rock, 'brick', 'dressed');
const back = piece(door.x, doorY + .04, door.z - .86, 3.1, 4.39, .42, dark, 'stone');
export const crownHubSolids = [...columns, header, back].map((item, i) => solid(`crown-gate-${i}`, item));

const gate: PropGroup = { id: 'crown-split-door', ...door, boxes: [...columns, header, back,
  ...sides.flatMap(({ x, z, side }) => [
    piece(x, doorY + .23, z, 2.06, .41, 1.97, dark, 'brick', 'dressed'),
    piece(x - side * .4, doorY + .65, z + .10, .68, 3.48, 1.93, teal, 'tile', 'dressed'),
    piece(x - side * .84, doorY + 3.85, z + .025, 1.36, .76, 1.72, teal, 'tile', 'dressed'),
    piece(x - side * .2, doorY + 2.75, z + 1.05, .21, .38, .25, gold, 'lamp', 'dressed'),
    piece(x, doorY + 5.24, z, 1.91, .33, 2.07, ivory, 'stone', 'dressed'),
  ]),
  piece(door.x, doorY + 5.17, door.z + .18, 1.32, 1.25, 1.7, dark, 'stone', 'dressed'),
  piece(door.x, doorY + 5.80, door.z + 1.10, .62, .30, .13, gold, 'tile', 'dressed', Math.PI / 4),
  piece(door.x, doorY + .022, door.z + 1.75, 3.65, .06, 2.68, teal, 'tile', 'dressed'),
] };

const troughs = [
  { id: 'public', color: teal, x: 93.4, z: 6.25 },
  { id: 'service', color: 0xb47745, x: 96.6, z: 6.25 },
] as const;

function holdingTank({ id, color, x, z }: typeof troughs[number]): PropGroup {
  const y = ground(x, z);
  return { id: `crown-hub-${id}-tank`, x, y, z, boxes: [
    piece(x, y, z, 2.57, .26, 3.25, dark, 'brick', 'dressed'),
    ...[-1, 1].flatMap(side => [piece(x + side * 1.16, y + .18, z, .26, .40, 3.20, ivory, 'stone', 'dressed'),
      piece(x, y + .18, z + side * 1.49, 2.43, .40, .27, ivory, 'stone', 'dressed')]),
    piece(x, y + .4, z - 1.61, 1.2, .32, .36, color, 'tile', 'dressed'),
    piece(x, y + .82, z - 1.61, .42, .48, .39, color, 'tile', 'dressed'),
    piece(x, y + .158, z, 1.55, .078, 2.52, color, 'tile', 'dressed'),
  ] };
}

export const crownHubArt: PropGroup[] = [gate, ...troughs.map(holdingTank), ...paving('crown-lock-road', [
  { x: 79, z: 13 }, { x: 88.9, z: 12.03 }, crownDesk, { x: 99.5, z: 8.4 }, crownPortal], 2.7, .018, 1.17)];

export function crownAftermath(book: QuestBook, tick: number, reduced: boolean): PropGroup[] {
  if (!book.flags.crownResolved) return [];
  const { id, color, x, z } = troughs[book.flags.crownPublic ? 0 : 1];
  const y = ground(x, z), ripple = reduced ? 0 : (tick / 60) % 1;
  const water = [craft(x, y + .41, z, 1.99, .049, 2.70, 0x52c3b6, 'tile', 'dressed'),
    craft(x, y + .38, z - 1.22, .34, .58, .36, 0x76c8bf, 'tile'),
    ...[0, .5, 1].map((offset, i) => craft(x, y + .464, z + ((ripple + offset / 2) % 1 - .5) * 2.43,
      .6 + (i % 2) * .71, .019, .055, 0xafdddd, 'lamp', 'dressed'))];
  const products = id === 'public' ? [-1, 0, 1].flatMap(row => [
    craft(x - 2.0, y, z + row * .83, .64, .28, .56, 0xa36a4d, 'brick', 'dressed'),
    craft(x - 2.0, y + .18, z + row * .83, .45, .48, .38, 0x779151, 'cloth', 'outcrop', row),
  ]) : [-1, 0, 1].map(row => craft(x + .27, y + .45, z + row * .74, .58, .24, .52, color, 'timber', 'dressed'));
  return [{ id: `crown-live-${id}-allocation`, x, y, z, boxes: [...water, ...products,
    craft(x + .94, y + .6, z - 1.44, .23, .33, .23, 0xf3b771, 'lamp', 'dressed')] }];
}
