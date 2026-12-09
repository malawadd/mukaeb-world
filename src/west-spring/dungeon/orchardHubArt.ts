import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import { routeFlag } from '../charterOutposts';
import { orchardPortal } from '../quest/orchardQuest';
import type { QuestBook } from '../quest/questTypes';
import { archedOpening, piece, pier, solid } from '../stonework/masonry';
import { springHeightAt as ground } from '../terrain';

const soil = 0x7a664d, jade = 0x4c8672, clay = 0xc28756, cream = 0xe3b586, roots = 0x73543c;
const x = 51.55, z = orchardPortal.z, y = ground(x, z);
const arch = archedOpening({ x, z, axis: 'z', id: 'orchard-collar', depth: 1.3, width: 4.6,
  top: y + 5.97, spring: y + 3, rise: 1.73, stones: 19, pointed: true });
const walls = [-1, 1].map(side => pier(`orchard-collar-${side}`, x, z + side * 2.65, ground, y + 6.1, .84, 1.22));
const doorway = piece(x + .43, y + .02, z, .49, 4.92, 4.98, 0x454e3a, 'timber', 'dressed');
export const orchardHubSolids = [...walls.flatMap(wall => wall.solids), solid('orchard-collar-door', doorway)];

export const orchardHubArt: PropGroup[] = [...arch.art, ...walls.flatMap(wall => wall.art),
  routeFlag('orchard-collar-flag', 49.3, z + 2.94, jade, 1),
  { id: 'orchard-collar-gate', x, y, z, boxes: [doorway,
    piece(x, y + 5.43, z, 1.57, .38, 6.4, jade, 'tile', 'dressed'),
    piece(x - .29, y + 3.36, z, .32, .19, 4.66, clay, 'tile', 'dressed'),
    piece(x - .35, y + .82, z, .24, .17, 4.54, clay, 'tile', 'dressed'),
    ...Array.from({ length: 9 }, (_, index) => piece(x - .29, y + .14, z + (index - 4) * .48, .19,
      3.43 + (4 - Math.abs(index - 4)) * .15, .39, index % 2 ? 0x68705b : 0x575f4b, 'timber', 'dressed')),
    ...[-1, 1].flatMap(side => Array.from({ length: 6 }, (_, index) => {
      const pz = z + side * (2.42 + .25 * Math.sin(index));
      return craft(x - .55 + index * .105, y + .26 + index * .78, pz, .61, .93, .22, roots, 'timber', 'outcrop', side * .15);
    })),
    ...Array.from({ length: 11 }, (_, i) => {
      const px = 45.9 + i * .44, pz = z - Math.max(0, 4 - i) * .43;
      return piece(px, ground(px, pz) + .023, pz, .39, .047, .74, i % 3 ? jade : cream, 'tile', 'dressed');
    }),
    ...[-1, 1].map(side => piece(x - .77, y + 2.82, z + side * 2.57, .19, .40, .28, 0xcaf4a4, 'lamp', 'dressed')),
  ] },
];

export function orchardAftermath(book: QuestBook, tick: number, reduced: boolean): PropGroup[] {
  if (!book.flags.orchardResolved) return [];
  const growers = !!book.flags.orchardGrowers, x = growers ? 48.15 : 43.4, z = growers ? 25.17 : 25.38, y = ground(x, z);
  const boxes = [piece(x, y, z, 3.15, .28, 1.43, growers ? roots : cream, 'stone', 'dressed'),
    piece(x, y + .27, z, 2.72, .08, 1.08, soil, 'stone', 'dressed')];
  for (let i = 0; i < 7; i++) {
    const dx = (i - 3) * .38, phase = reduced ? 0 : Math.sin(tick * .051 + i * 1.3) * .065;
    if (growers) boxes.push(piece(x + dx, y + .35, z, .31, .16, .66, clay, 'tile', 'dressed'));
    boxes.push(piece(x + dx, y + .47, z, .116, .36, .12, roots, 'timber', 'dressed'),
      craft(x + dx + phase, y + .58, z, .39, .14, .32, i % 2 ? 0x8fba53 : 0x537f47, 'cloth', 'outcrop', i * .53));
  }
  return [{ id: 'orchard-tray-disposition', x, y, z, boxes }];
}
