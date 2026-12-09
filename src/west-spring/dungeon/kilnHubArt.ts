import type { PropGroup } from '../../free-roam/renderers/storybookKit';
import { routeFlag } from '../charterOutposts';
import type { QuestBook } from '../quest/questTypes';
import { archedOpening, piece } from '../stonework/masonry';
import { springHeightAt as ground } from '../terrain';

const x = 89.5, z = 18.9, y = ground(x, z);
const copper = 0xae653e, ochre = 0xd7a16a, indigo = 0x454870;

export const ashglassHubArt: PropGroup[] = [routeFlag('ashglass-flag', 86.3, 23.3, copper, .96),
  ...archedOpening({ x, z, axis: 'x', id: 'ashglass-tile-arch', depth: .95, width: 4.5,
    top: y + 5.75, spring: y + 2.75, rise: 1.58, stones: 17, pointed: true }).art,
  { id: 'ashglass-door', x, y, z, boxes: [
    piece(x, y + .05, z - .08, 4.42, 4.56, .31, 0x66432d, 'timber', 'dressed'),
    piece(x, y + 4.4, z + .03, 4.5, .26, 1.22, indigo, 'tile', 'dressed'),
    ...Array.from({ length: 7 }, (_, i) => piece(x + (i - 3) * .55, y + .19, z + .11, .50, 4.12, .16,
      i % 2 ? 0x784b36 : 0x8d5b3e, 'timber', 'dressed')),
    ...[-1, 1].flatMap(side => [piece(x + side * 2.55, y + 2.9, z + .63, .31, .65, .34, 0xffa657, 'lamp'),
      piece(x + side * 2.55, y + 2.68, z + .63, .49, .24, .47, indigo, 'tile')]),
    piece(x, y + 2.68, z + .26, 4.15, .17, .16, copper, 'tile'),
    piece(x, y + .98, z + .26, 4.15, .17, .16, copper, 'tile'),
    piece(x, y + 1.91, z + .33, .56, .58, .23, ochre, 'tile', 'dressed'),
  ] },
];

export function ashglassAftermath(book: QuestBook): PropGroup[] {
  if (!book.flags.kilnResolved) return [];
  const market = book.flags.kilnMarket;
  const x = market ? 82.65 : -6.8, z = market ? 62.45 : 68.9, y = ground(x, z);
  return [{ id: 'ashglass-fired-lot', x, y, z, boxes: [
    piece(x, y - .05, z, 2.62, .37, 1.61, ochre, 'stone', 'dressed'),
    ...Array.from({ length: 6 }, (_, i) => piece(x + (i % 3 - 1) * .72, y + .33, z + (i < 3 ? -.35 : .35),
      .57, .17 + (i % 3) * .09, .59, market ? copper : indigo, 'tile', 'dressed')),
  ] }];
}
