import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import { routeFlag } from '../charterOutposts';
import { archedOpening, piece, pier } from '../stonework/masonry';
import { springHeightAt } from '../terrain';
import { terraceGateLane } from '../quest/charterPaths';
import type { QuestBook } from '../quest/questTypes';

const gate = { x: 7.35, z: 63.5 };
const y = springHeightAt(gate.x, gate.z);
const sides = [-1, 1].map(side => pier(`undertow-entry-${side}`, gate.x + side * 3.14, gate.z, springHeightAt, y + 6.1, .83, 1.07));
const vaultArch = archedOpening({ ...gate, axis: 'x', id: 'undertow-gate', depth: 1.03, width: 5.46,
  top: y + 6.05, spring: y + 3.10, rise: 1.62, stones: 17, pointed: true });
const blue = 0x2e777c, cream = 0xe4b67f, copper = 0xc48349;

export const undertowHubArt: PropGroup[] = [...vaultArch.art, ...sides.flatMap(side => side.art),
  routeFlag('undertow-steward', -4.15, 70.3, blue, .90), routeFlag('undertow-door', 10.5, 65.8, copper, .92),
  { ...gate, y, id: 'spring-undertow-gate-fascia', boxes: [
    piece(gate.x, y, gate.z - .16, 5.17, 4.65, .28, 0x233e4e, 'timber', 'dressed'),
    piece(gate.x, y + 4.82, gate.z, 6.43, .26, 1.41, blue, 'tile', 'dressed'),
    piece(gate.x, y + 5.83, gate.z, 7.22, .38, 1.53, cream, 'stone', 'dressed'),
    ...Array.from({ length: 9 }, (_, i) => piece(gate.x + (i - 4) * .53, y + .17, gate.z + .015, .414, 3.3, .16,
      i % 2 ? 0x346f79 : 0x2c646a, 'timber', 'dressed')),
    piece(gate.x, y + 2.4, gate.z + .13, 4.83, .137, .18, copper, 'tile'),
    piece(gate.x, y + 1.0, gate.z + .13, 4.83, .14, .18, copper, 'tile'),
    ...[-1, 1].map(side => piece(gate.x + side * 2.70, y + 2.44, gate.z + .47, .20, .73, .20, 0x70ded3, 'lamp', 'dressed')),
  ] },
  { x: gate.x, z: 67.95, y: springHeightAt(gate.x, 67.95), id: 'undertow-entry-runner',
    boxes: [...Array.from({ length: 8 }, (_, i) => {
      const z = 70.5 - i * .68;
      return piece(gate.x, springHeightAt(gate.x, z) + .014, z, i === 7 ? 2.6 : 1.50, .044, .28,
        i % 3 ? 0x61a6a2 : 0xcfab75, 'tile', 'dressed');
    }), ...Array.from({ length: 6 }, (_, i) => {
      const x = 2.53 + i * .75;
      return piece(x, springHeightAt(x, terraceGateLane) + .019, terraceGateLane, .34, .041, .61,
        i % 3 ? 0x61a6a2 : 0xcfab75, 'tile', 'dressed');
    })] },
];

export function undertowAftermath(book: QuestBook, tick: number, reduced: boolean): PropGroup[] {
  if (!book.flags.vaultResolved) return [];
  const x = -5.27, z = 69.48, y = springHeightAt(x, z), nursery = book.flags.vaultNursery;
  const phase = reduced ? 0 : Math.sin(tick / 67), w = .61 - phase * .08;
  const boxes = [craft(x, y, z, 2.79, .17, 1.76, cream, 'stone', 'dressed'),
    craft(x, y + .17, z, 2.45, .068, 1.43, nursery ? 0x4ba199 : 0x7f814b, nursery ? 'water' : 'stone', 'dressed')];
  if (nursery) boxes.push(craft(x + phase * .65, y + .25, z, w, .44, .67, 0x5da4a3, 'tile', 'outcrop'),
    craft(x + phase * .65, y + .29, z + .44, .39, .33, .38, 0x81bdaf, 'tile', 'dressed'),
    craft(x + phase * .65, y + .58, z - .04, .24, .18, .45, 0xedb56c, 'lamp', 'outcrop'));
  else for (let i = 0; i < 7; i++) boxes.push(craft(x + (i - 3) * .34, y + .21, z, .26, .24 + i % 3 * .07,
    .69, i % 2 ? 0xa9bd62 : 0x557944, 'cloth', 'outcrop'));
  return [{ id: 'spring-undertow-yard-outcome', x, y, z, boxes }];
}
