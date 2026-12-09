import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import { routeFlag } from '../charterOutposts';
import { paving } from '../courtPaths';
import { imprintApproach, imprintTurn, threadglassKeeper, threadglassPortal } from '../quest/threadglassQuest';
import type { QuestBook } from '../quest/questTypes';
import { archedOpening, piece, solid } from '../stonework/masonry';
import { springHeightAt as ground } from '../terrain';

const bronze = 0xb97946, clay = 0xad735e, slate = 0x52495b, ink = 0x34363c, chalk = 0xe5c8a5, olive = 0x78805d;
const x = threadglassPortal.x, z = threadglassPortal.z - 2.80, y = ground(x, z);
const archivolt = archedOpening({ id: 'threadglass-portal', x, z, axis: 'x', width: 3.56, depth: 1.4,
  spring: y + 3.05, rise: 1.13, top: y + 4.58, stones: 19 });
const core = piece(x, y - .10, z - .62, 3.72, 4.57, .55, ink, 'stone', 'dressed');
const wings = [-1, 1].map(sign => piece(x + sign * 2.48, y - .10, z, 1.46, 4.62, 1.51, clay, 'brick', 'dressed'));
const front = [core, ...wings, piece(x, y + 4.54, z, 6.77, .35, 1.84, slate, 'stone', 'dressed')];
for (const sign of [-1, 1]) {
  const jamb = x + sign * 2.48, lit = z + .86;
  front.push(piece(jamb, y + .32, lit, 1.57, .24, .27, chalk, 'stone', 'dressed'),
    piece(jamb, y + 3.18, lit, 1.56, .21, .22, bronze, 'tile', 'dressed'),
    piece(jamb, y + 3.22, lit + .15, .13, .51, .13, bronze, 'tile'),
    piece(jamb, y + 2.91, lit + .15, .39, .30, .35, 0xffc992, 'lamp', 'dressed'));
  for (let row = 0; row < 4; row++) front.push(piece(jamb, y + .82 + row * .34, lit - row * .02, 1.42 - row * .09,
    .13, .16, row % 2 ? clay : slate, 'stone', 'outcrop'));
}
for (let row = 0; row < 8; row++) {
  front.push(piece(x, y + .29 + row * .40, z - .30, 3.2, .09, .14, bronze, 'tile', 'dressed'));
}

const shop = { x: threadglassKeeper.x - .87, z: threadglassKeeper.z - 1.59 };
const shopFloor = ground(shop.x, shop.z);
const counter = piece(shop.x, shopFloor + .05, shop.z, 2.65, .84, 1.05, clay, 'brick', 'dressed');
const gear = [counter, piece(shop.x, shopFloor + .89, shop.z, 2.87, .14, 1.19, chalk, 'stone', 'dressed'),
  piece(shop.x - .83, shopFloor + 1.03, shop.z - .07, .70, .43, .75, slate, 'stone', 'dressed'),
  piece(shop.x + .53, shopFloor + 1.04, shop.z, .65, .11, .45, 0xbec1a0, 'cloth', 'dressed'),
  piece(shop.x + .9, shopFloor + 1.04, shop.z - .25, .23, .36, .20, bronze, 'tile', 'dressed')];

const weights = { x: 103.75, z: -3.22 };
const weighFloor = ground(weights.x, weights.z);
const weighBench = piece(weights.x, weighFloor + .025, weights.z, 1.91, .76, .72, clay, 'brick', 'dressed');
const weightRack = [weighBench, piece(weights.x, weighFloor + .78, weights.z, 2.06, .14, .83, chalk, 'stone', 'dressed'),
  ...[-1, 1].map(side => piece(weights.x + side * .74, weighFloor + .94, weights.z + .22, .16, 1.36, .16, slate, 'timber', 'dressed')),
  piece(weights.x, weighFloor + 2.30, weights.z + .17, 1.71, .17, .27, slate, 'timber', 'dressed'),
  ...[-.48, 0, .48].map((dx, i) => piece(weights.x + dx, weighFloor + .94, weights.z, .28, .22 + i * .08, .29, bronze, 'tile', 'dressed'))];

export const threadglassHubSolids = [core, ...wings, counter, weighBench].map((part, i) => solid(`threadglass-hub-${i}`, part));
export const threadglassHubArt: readonly PropGroup[] = [...archivolt.art, { id: 'threadglass-hub-facade', x, y, z, boxes: front },
  { id: 'threadglass-imprint-shop', ...shop, y: shopFloor, boxes: gear },
  { id: 'threadglass-market-weights', ...weights, y: weighFloor, boxes: weightRack },
  routeFlag('threadglass-imprint-turn', imprintTurn.x - .96, imprintTurn.z - .60, olive, .92),
  routeFlag('threadglass-door-flag', threadglassPortal.x + 1.75, threadglassPortal.z -.63, bronze, 1.03),
  ...paving('threadglass-printed-walk', [imprintTurn, threadglassKeeper, imprintApproach, threadglassPortal], 1.67, .029, .89)
    .map(group => ({ ...group, boxes: group.boxes.map((item, i) => i % 5 === 0 ? { ...item, color: bronze } : item) })),
];

export function threadglassAftermath(book: QuestBook): PropGroup[] {
  if (!book.flags.threadglassResolved) return [];
  const market = !!book.flags.threadglassMarket, x = market ? weights.x : shop.x - .4, z = market ? weights.z -.31 : shop.z + .22;
  const y = market ? weighFloor + .95 : shopFloor + 1.05;
  return [{ id: 'threadglass-certified-edition', x, y, z, boxes: [-.32, 0, .32].flatMap((dx, i) => [
    craft(x + dx, y + .05 * i, z, .28, .08, .40, market ? bronze : chalk, 'tile', 'dressed'),
    craft(x + dx, y + .084 + .05 * i, z, .12, .019, .20, market ? slate : olive, 'tile', 'dressed'),
  ]) }];
}
