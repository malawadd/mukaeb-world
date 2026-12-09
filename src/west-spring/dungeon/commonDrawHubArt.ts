import { hash, shade } from '../../free-roam/renderers/cubeArt';
import { craft, pottery, type PropGroup } from '../../free-roam/renderers/storybookKit';
import { routeFlag } from '../charterOutposts';
import { paving } from '../courtPaths';
import { commonDrawKeeper, commonDrawPortal, weirMouth, weirTurn } from '../quest/commonDrawQuest';
import { threadglassKeeper } from '../quest/threadglassQuest';
import type { QuestBook } from '../quest/questTypes';
import { archedOpening, piece, solid } from '../stonework/masonry';
import { springHeightAt as ground } from '../terrain';

const buff = 0xd5b27a, rust = 0xaa7054, glaze = 0x33768e, light = 0xe9c78e, slate = 0x3d5358;
const { x } = commonDrawPortal, z = commonDrawPortal.z - 3.25, y = ground(x, z);
const opening = archedOpening({ id: 'common-draw-yard', x, z, axis: 'x', width: 4.15, depth: 1.61,
  spring: y + 3.58, rise: 1.64, top: y + 5.77, stones: 20 });
const headwall = piece(x, y - .12, z - .63, 4.23, 5.81, .51, slate, 'stone', 'dressed');
const towers = [-1, 1].map(side => piece(x + side * 3.02, y - .14, z, 1.88, 6.32, 2.13, rust, 'brick', 'dressed'));
const frontage = [headwall, ...towers, piece(x, y + 5.70, z, 8.17, .39, 2.24, buff, 'stone', 'dressed')];
for (const side of [-1, 1]) {
  const pier = x + side * 3.0;
  frontage.push(piece(pier, y + 2.69, z + 1.11, 1.86, .27, .40, glaze, 'tile', 'dressed'),
    piece(pier, y + .67, z + 1.27, 1.13, .47, .62, buff, 'stone', 'dressed'),
    piece(pier, y + 1.28, z + 1.31, .63, .23, .43, glaze, 'tile', 'dressed'));
  for (let course = 0; course < 6; course++) frontage.push(piece(pier, y + .23 + course * .87, z + 1.088,
    1.76, .12, .19, course % 2 ? light : buff, 'stone', 'dressed'));
}
for (let i = 0; i < 9; i++) frontage.push(piece(x + (i - 4) * .87, y + 6.07, z, .56,
  .46 + .26 * Number(i % 4 === 0), 2.05, i % 2 ? buff : light, 'stone', 'dressed'));

const jarBank = { x: 92.55, z: -5.24 }, bedBank = { x: 86.0, z: -9.55 };
const jetY = ground(jarBank.x, jarBank.z), bedY = ground(bedBank.x, bedBank.z);
const trough = piece(jarBank.x, jetY + .04, jarBank.z, 2.15, .31, 1.38, rust, 'brick', 'dressed');
const beds = piece(bedBank.x, bedY + .05, bedBank.z, 2.12, .33, 3.22, rust, 'brick', 'dressed');
const troughBoxes = [trough,
  ...[-1, 1].map(side => piece(jarBank.x, jetY + .35, jarBank.z + side * .64, 2.25, .24, .15, buff, 'stone', 'dressed')),
  ...[-1, 1].map(side => piece(jarBank.x + side * 1.04, jetY + .35, jarBank.z, .19, .23, 1.37, glaze, 'tile', 'dressed')),
  ...pottery(jarBank.x + 1.16, jetY, jarBank.z + 1.1, .80, 0xab754b),
  ...pottery(jarBank.x + 1.66, jetY, jarBank.z + .7, .69, 0x866444)];
const bedBoxes = [beds, piece(bedBank.x, bedY + .39, bedBank.z, 1.87, .075, 2.94, 0x6c5142, 'stone', 'dressed'),
  ...[-1, 1].map(side => piece(bedBank.x + side * 1.03, bedY + .32, bedBank.z, .22, .24, 3.29, light, 'stone', 'dressed'))];

export const commonDrawHubSolids = [headwall, ...towers, trough, beds].map((part, i) => solid(`common-draw-yard-${i}`, part));
export const commonDrawHubArt: readonly PropGroup[] = [...opening.art,
  { id: 'common-draw-headgate', x, y, z, boxes: frontage },
  { id: 'common-draw-public-trough', ...jarBank, y: jetY, boxes: troughBoxes },
  { id: 'common-draw-young-beds', ...bedBank, y: bedY, boxes: bedBoxes },
  routeFlag('common-draw-feeder-turn', weirTurn.x - 1.1, weirTurn.z - .94, glaze, 1.13),
  routeFlag('common-draw-steward', commonDrawKeeper.x + 1.27, commonDrawKeeper.z + .68, glaze, 1.13),
  routeFlag('common-draw-arch-track', weirMouth.x - 1.39, weirMouth.z - .59, glaze, 1.00),
  ...paving('common-draw-crest-walk', [threadglassKeeper, weirTurn, commonDrawKeeper, weirMouth, commonDrawPortal], 2.0, .029, .91)
    .map(group => ({ ...group, boxes: group.boxes.map((item, i) => i % 5 === 0 ? { ...item, color: glaze } : item) })),
];

export function commonDrawAftermath(book: QuestBook, tick: number, reduced: boolean): PropGroup[] {
  if (!book.flags.commonDrawResolved) return [];
  const water = [craft(jarBank.x, jetY + .43, jarBank.z, 1.92, .045, 1.05, 0x5ca8b2, 'water', 'dressed')];
  for (let i = 0; i < 4; i++) {
    const drift = reduced ? .1 : ((tick / 71 + i / 4) % 1) * .83;
    water.push(craft(jarBank.x - .55 + i * .37, jetY + .478, jarBank.z - .46 + drift, .19, .025, .11, 0xbae3d2, 'water'));
  }
  const plants = [craft(bedBank.x, bedY + .46, bedBank.z, .26, .034, 2.91, 0x52a49d, 'water', 'dressed')];
  for (let i = 0; i < 10; i++) {
    const row = i % 2 ? .56 : -.56, zz = bedBank.z + (Math.floor(i / 2) - 2) * .53;
    const stems = .25 + hash(i, 67) * .2, tint = shade(0x759650, .91 + hash(i, 43) * .2);
    plants.push(craft(bedBank.x + row, bedY + .44, zz, .13, stems, .11, tint, 'cloth', 'outcrop'),
      craft(bedBank.x + row, bedY + .42 + stems, zz, .29, .11, .23, tint, 'cloth', 'outcrop'));
  }
  return [{ id: 'common-draw-running-trough', ...jarBank, y: jetY, boxes: water },
    { id: 'common-draw-watered-beds', ...bedBank, y: bedY, boxes: plants }];
}
