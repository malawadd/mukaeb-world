import { pottery, type PropGroup } from '../../free-roam/renderers/storybookKit';
import { routeFlag } from '../charterOutposts';
import { paving } from '../courtPaths';
import { loomPortal, loomReturnWalk } from '../quest/loomQuest';
import type { QuestBook } from '../quest/questTypes';
import { archedOpening, piece, pier, solid } from '../stonework/masonry';
import { springHeightAt as ground } from '../terrain';

const amber = 0xdf9743, corn = 0xf6d98b, indigo = 0x35598b, glaze = 0x5e9ebe, stone = 0xe2bd87, cedar = 0x745338;
const { z } = loomPortal;
const x = 102.18, y = ground(x, z);
const door = piece(x + .26, y + .06, z, .48, 3.78, 4.36, 0x493e3c, 'timber', 'dressed');
const portal = archedOpening({ id: 'glass-loom-stair', axis: 'z', x, z, width: 4.28, depth: 1.34,
  top: y + 6.1, spring: y + 2.91, rise: 1.81, stones: 19, pointed: true });
const posts = [-1, 1].map(side => pier(`loom-base-${side}`, x, z + side * 2.64, ground, y + 5.42, 1.28, 1.34));
const returnTiles = paving('loom-return-way', [loomPortal, loomReturnWalk, { x: 95.5, z: 39.4 }], 1.64, .032, .67)
  .map(group => ({ ...group, boxes: group.boxes.map((tile, i) => i % 3 === 1 ? { ...tile, color: amber } : tile) }));

export const loomHubSolids = [...posts.flatMap(post => post.solids), solid('glass-loom-door', door)];
export const loomHubArt: PropGroup[] = [
  ...paving('kiln-service-cut', [{ x: 34.1, z: 46.9 }, { x: 34.1, z: 37.75 }, { x: 55.15, z: 37.75 }, { x: 55.15, z: 26.65 }], 3.35, .028, 2.2),
  ...returnTiles,
  routeFlag('loom-east-market', 33.0, 45.1, indigo, .79), routeFlag('loom-service-turn', 53.6, 37.5, indigo, .78),
  routeFlag('loom-stair', 98.65, 33.34, indigo, .93), routeFlag('loom-forecourt', 96.77, 38.68, amber, .66),
  ...portal.art, ...posts.flatMap(post => post.art),
  { id: 'loom-stair-landing', x, y, z, boxes: [door,
    piece(x + .17, y + .13, z, .27, 4.74, 4.82, 0x473e40, 'brick', 'dressed'),
    ...Array.from({ length: 10 }, (_, i) => piece(x - .28, y + .20, z + (i - 4.5) * .367, .28, 3.61, .32,
      i % 2 ? indigo : 0x61618b, 'timber', 'dressed')),
    ...[-1, 1].flatMap(side => [piece(x - .68, y + 2.35, z + side * .85, .10, .66, .67, side < 0 ? amber : glaze, 'lamp', 'dressed', side * .25),
      piece(x - .70, y + 3.51, z + side * 2.62, .19, .43, .50, corn, 'lamp', 'dressed')]),
    ...Array.from({ length: 15 }, (_, i) => {
      const px = 97.48 + i * .282, py = ground(px, z);
      return piece(px, py + .026, z, .241, .05, 2.53, i % 4 === 0 ? amber : i % 2 ? indigo : stone, 'tile', 'dressed');
    }),
    piece(x - .76, y + 4.76, z, .20, .23, 4.66, glaze, 'tile', 'dressed'),
  ] },
];

export function loomAftermath(book: QuestBook): PropGroup[] {
  if (!book.flags.loomResolved) return [];
  const exportLot = !!book.flags.loomPaired, x = exportLot ? 94.45 : 96.65, z = exportLot ? 42.69 : 40.13, y = ground(x, z);
  const repair = book.loomCheckpoint?.marks.blue ? indigo : amber;
  const lot = exportLot ? Array.from({ length: 5 }, (_, i) => {
    const px = x + (i - 2) * .54, scale = .66 + i % 2 * .12;
    return [...pottery(px, y + .74, z, scale, glaze),
      piece(px, y + .74 + scale * .42, z, scale * .79, scale * .084, scale * .77, amber, 'tile', 'outcrop')];
  }).flat() : Array.from({ length: 7 }, (_, i) => piece(x + (i % 3 - 1) * .51,
    y + .74 + Math.floor(i / 3) * .09, z + (i % 2 - .5) * .27, .47, .08, .51, repair, 'tile', 'dressed'));
  return [{ id: 'loom-issued-glaze', x, y, z, boxes: [piece(x, y + .03, z, 2.76, .63, 1.21, cedar, 'timber', 'dressed'),
    piece(x, y + .66, z, 2.94, .077, 1.42, stone, 'cloth', 'dressed'), ...lot] }];
}
