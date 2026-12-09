import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import { routeFlag } from '../charterOutposts';
import { paving } from '../courtPaths';
import { hollowFooting, hollowKeeper, hollowPortal } from '../quest/hollowBellQuest';
import type { QuestBook } from '../quest/questTypes';
import { archedOpening, piece, solid } from '../stonework/masonry';
import { springHeightAt as ground } from '../terrain';

const clay = 0xa2746e, stone = 0xd3a985, violet = 0x795991, shadow = 0x433b49, brass = 0xac7e4c;
const { x } = hollowPortal, z = hollowPortal.z + 2.4, y = ground(x, z);
const face = archedOpening({ id: 'hollow-portal', x, z, axis: 'x', width: 3.7, depth: 1.3,
  top: y + 5.5, spring: y + 2.7, rise: 1.51, stones: 17, pointed: true });
const piers = [-1, 1].map(side => piece(x + side * 2.45, y, z, 1.14, 4.0, 1.47, clay, 'brick', 'dressed'));
const door = piece(x, y, z + .48, 3.82, 4.58, .31, shadow, 'stone', 'dressed');
export const hollowHubSolids = [...piers, door].map((part, i) => solid(`hollow-arch-solid-${i}`, part));

export const hollowHubArt: PropGroup[] = [...face.art,
  { id: 'hollow-landing-gate', x, z, y, boxes: [...piers, door,
    piece(x, y + 4.39, z - .43, 3.76, .185, .28, violet, 'tile', 'dressed'),
    ...[-1, 1].flatMap(side => [piece(x + side * 2.41, y + 1.58, z - .68, .70, .86, .32, violet, 'tile', 'dressed'),
      piece(x + side * 2.39, y + 2.67, z - .85, .56, .34, .37, brass, 'tile', 'dressed'),
      piece(x + side * 2.39, y + 2.95, z - .85, .32, .43, .28, 0xffdfa5, 'lamp', 'dressed')]),
    ...Array.from({ length: 7 }, (_, i) => piece(x + (i - 3) * .46, y + .21, z + .31, .083, 2.49 + (3 - Math.abs(i - 3)) * .42,
      .091, brass, 'tile', 'dressed'))] },
  routeFlag('hollow-east-turn', hollowFooting.x - .27, hollowFooting.z - 1.0, violet, .88),
  routeFlag('hollow-plant-source', hollowKeeper.x + .99, hollowKeeper.z - .82, violet, 1.05),
  ...paving('hollow-violet-walk', [{ x: 99.3, z: 1.32 }, hollowFooting, hollowKeeper, { x: 106.85, z: 2.96 }, hollowPortal], 1.77, .026, .76)
    .map(group => ({ ...group, boxes: group.boxes.map((item, i) => i % 4 === 1 ? { ...item, color: violet } : item) })),
];

export function hollowAftermath(book: QuestBook, tick: number, reduced: boolean): PropGroup[] {
  if (!book.flags.hollowResolved) return [];
  const garden = !!book.flags.hollowGarden, x = garden ? 103.3 : 108.1, z = garden ? 4.85 : 3.45, y = ground(x, z);
  const boxes = [craft(x, y + .01, z, 2.05, .16, 1.32, stone, 'stone', 'dressed')];
  if (garden) for (let i = 0; i < 7; i++) {
    const dx = (i % 4 - 1.5) * .40, dz = (Math.floor(i / 4) - .5) * .60;
    const tilt = reduced ? 0 : Math.sin(tick * .052 + i * 1.6) * .11;
    const h = .36 + (i % 3) * .13;
    boxes.push(craft(x + dx, y + .12, z + dz, .13, h, .1, 0x799266, 'cloth', 'outcrop', tilt),
      craft(x + dx, y + .10 + h, z + dz, .34, .12, .29, i % 2 === 0 ? 0xdad1aa : 0xc5a6db, 'cloth', 'outcrop', tilt));
  } else for (const dx of [-.53, 0, .53]) boxes.push(craft(x + dx, y + .17, z, .44, .59, .52, clay, 'tile', 'outcrop'),
    craft(x + dx, y + .72, z, .45, .093, .53, violet, 'cloth', 'dressed'));
  return [{ id: 'hollow-finished-order', x, y, z, boxes }];
}
