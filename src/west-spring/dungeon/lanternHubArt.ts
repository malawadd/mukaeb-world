import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import { routeFlag } from '../charterOutposts';
import { lanternPortal } from '../quest/lanternQuest';
import type { QuestBook } from '../quest/questTypes';
import { archedOpening, piece, pier, solid } from '../stonework/masonry';
import { springHeightAt as ground } from '../terrain';

const stone = 0xc6956d, copper = 0xb56a44, ember = 0xf6b65d, rail = 0x56545a, glaze = 0x4c777c;
const x = 21.52, z = lanternPortal.z, y = ground(x, z);
const arch = archedOpening({ x, z, axis: 'z', id: 'lantern-spur-gate', width: 4.65, depth: 1.04,
  top: y + 6.45, spring: y + 3.44, rise: 1.65, stones: 19 });
const supports = [-1, 1].map(side => pier(`lantern-spur-${side}`, x, z + side * 2.75, ground, y + 6.1, .96, 1.15));
const shutter = piece(x + .39, y + .035, z, .42, 4.65, 4.88, 0x54483d, 'timber', 'dressed');
export const lanternHubSolids = [...supports.flatMap(support => support.solids), solid('lantern-metal-shutter', shutter)];

export const lanternHubArt: PropGroup[] = [...arch.art, ...supports.flatMap(support => support.art),
  routeFlag('lantern-freight-flag', 18.1, z - 2.65, copper, 1),
  routeFlag('lantern-arrival-flag', 15.84, 59.25, copper, 1),
  routeFlag('lantern-aisle-flag', 15.84, 49.75, copper, 1),
  routeFlag('lantern-turn-flag', 15.84, 55.25, copper, 1),
  { id: 'lantern-spur-shutter', x, y, z, boxes: [shutter,
    piece(x, y + 5.27, z, 1.46, .29, 5.51, copper, 'tile', 'dressed'),
    piece(x - .40, y + 3.65, z, .18, .13, 4.61, rail, 'tile', 'dressed'),
    piece(x - .38, y + 1.04, z, .18, .16, 4.61, rail, 'tile', 'dressed'),
    ...Array.from({ length: 9 }, (_, i) => piece(x - .04, y + .25, z + (i - 4) * .46, .39, 3.67, .40,
      i % 2 ? 0x885841 : 0x725342, 'timber', 'dressed')),
    ...[-1, 1].flatMap(side => [piece(x - .77, y + 3.78, z + side * 2.79, .19, .48, .22, ember, 'lamp', 'dressed'),
      piece(x - .74, y + 3.62, z + side * 2.79, .31, .14, .37, rail, 'tile', 'dressed')]),
    ...Array.from({ length: 10 }, (_, i) => {
      const px = 16.69 + i * .46;
      return piece(px, ground(px, z) + .02, z, .36, .10, 2.7, i % 2 ? stone : copper, 'stone', 'dressed');
    }),
    ...[-.87, .87].map(off => piece(18.82, ground(18.82, z + off) + .14, z + off, 4.54, .07, .078, rail, 'tile', 'dressed')),
  ] },
];

export function lanternFreightStacks(book: QuestBook): PropGroup[] {
  if (!book.flags.lanternResolved) return [];
  const crew = !!book.flags.lanternCrew, x = crew ? 19.62 : 19.77, z = crew ? 56.92 : 46.79, y = ground(x, z);
  const receipt = book.lanternCheckpoint;
  const integrity = receipt?.cargo.integrity ?? 50, kept = Math.max(2, Math.round(integrity / 20));
  const boxes = [piece(x, y + .04, z, 2.2, .09, 1.38, rail, 'timber', 'dressed')];
  for (let i = 0; i < kept; i++) {
    const px = x + .42 * (i % 3 - 1), py = y + .12 + Math.floor(i / 3) * .4, pz = z + (i % 2 - .5) * .32;
    boxes.push(craft(px, py, pz, .40, .39, .63, crew ? copper : glaze, 'timber', 'dressed'),
      craft(px, py + .32, pz, .41, .046, .64, stone, 'cloth', 'dressed'));
  }
  return [{ id: 'lantern-delivered-lot', x, y, z, boxes }];
}
