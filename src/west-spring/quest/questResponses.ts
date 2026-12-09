import { hash, placeBoxes, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Position } from '../../free-roam/sim/types';
import { springHeightAt } from '../terrain';
import { questWagon, type DepartureBook } from './questWagon';

type ResponseScene = {
  tick: number;
  player: Position;
  book: DepartureBook;
  village?: { mat: 'loom' | 'carried' | 'hung' | 'sold' };
};

const cedar = 0x78513c, bronze = 0xb77d47, honey = 0xe1bd7d, clay = 0xa86847;
const glazedTeal = 0x4b928a, basinBlue = 0x42868d, straw = 0xd6b97b, green = 0x719452;
const white = 0xebcf9d, dark = 0x4c5c53, lampColor = 0xffca73;

function display(id: string, x: number, z: number, parts: readonly CubeArt[], yaw = 0, base?: number): PropGroup {
  const y = base ?? springHeightAt(x, z);
  const boxes: CubeArt[] = [];
  placeBoxes(boxes, { x, y, z, yaw }, parts);
  return { id: `quest-response-${id}`, x, y, z, boxes };
}

function fittedBrake(): PropGroup {
  const footing = springHeightAt(-42.96, -6.81);
  return display('fitted-brake', -44.51, -6.81, [
    craft(0, 1.27, 0, .26, .63, .83, dark, 'tile', 'dressed'),
    craft(-.13, 1.34, 0, .18, .34, .65, bronze, 'tile', 'dressed'),
    craft(-.20, 1.23, 0, .22, .16, .71, honey, 'tile'),
    craft(-.22, 1.58, 0, .077, .28, .27, glazedTeal, 'tile'),
    ...[-.36, .36].map((dz) => craft(-.235, 1.60, dz, .08, .106, .11, honey, 'tile', 'dressed')),
  ], 0, footing);
}

function release(deep: boolean, tick: number, reduced: boolean): PropGroup[] {
  const x = deep ? -60.39 : -56.28, gate = deep ? glazedTeal : bronze;
  const board = display('release-selector', -52.74, -19.40, [
    craft(0, 1.54, 0, .18, .64, .78, cedar, 'timber', 'dressed'),
    craft(.10, 1.62, 0, .07, .48, .67, gate, 'tile', 'dressed'),
    craft(.14, 1.76, deep ? -.17 : .17, .06, .22, .24, lampColor, 'lamp', 'dressed'),
  ]);
  const sill = display(deep ? 'nursery-release' : 'town-release', x, -13.34, [
    craft(0, 0, 0, 2.44, .13, .90, gate, 'tile', 'dressed'),
    ...[-1.08, 1.08].map((offset) => craft(offset, .06, -.27, .21, .24, .72, gate, 'tile', 'dressed')),
  ], 0, 8.81);
  const stream = Array.from({ length: 5 }, (_, i) => {
    const z = -12.89 + i * .69, y = springHeightAt(x, z) + .044;
    const rise = springHeightAt(x, z + .347) - springHeightAt(x, z - .347);
    const boxes: CubeArt[] = [{ ...craft(x, y, z, .80, .075, .72, basinBlue, 'water', 'dressed'), riseZ: rise }];
    const shift = reduced ? 0 : ((tick * .012 + i * .173) % 1 - .5) * .62;
    boxes.push(craft(x, y + .079 + shift * rise / .69, z + shift, .61, .021, .16, 0x9cdcd1, 'water'));
    return { id: `quest-response-${deep ? 'headrace' : 'bypass'}-${i}`, x, y, z, boxes };
  });
  return [board, sill, ...stream];
}

function fittedShade(legacyHung: boolean): PropGroup {
  const reeds = Array.from({ length: 17 }, (_, i) => {
    const color = [5, 6, 10, 11].includes(i) ? glazedTeal : shade(straw, .92 + hash(i, 14) * .21);
    return craft((i - 8) * .152, 1.35, 0, .148, 1.47, .090, color, 'cloth', 'dressed');
  });
  return display('guest-shade', legacyHung ? -25.16 : -22.28, 35.30, [
    ...reeds, craft(0, 2.81, 0, 2.75, .14, .174, cedar, 'timber'),
    craft(0, 1.28, 0, 2.70, .083, .17, cedar, 'timber'),
    ...[-1.14, 1.14].map((dx) => craft(dx, 2.95, 0, .08, .30, .097, straw, 'cloth')),
  ]);
}

function soldShade(): PropGroup {
  const rolls = [-.42, 0, .42].flatMap((dz, i) => [
    craft(0, .87 + (i % 2) * .06, dz, 1.34, .235, .31, straw, 'cloth', 'outcrop'),
    ...[-.47, .47].map((x) => craft(x, .855 + (i % 2) * .06, dz, .10, .27, .33, i === 0 ? glazedTeal : bronze, 'cloth')),
  ]);
  return display('shade-lot', 21.79, 37.64, [craft(0, .26, 0, 1.24, .60, 1.51, cedar, 'timber', 'dressed'),
    ...rolls, craft(.125, .80, .79, .39, .22, .045, glazedTeal, 'tile')], Math.PI / 2);
}

function newRoots(nursery: boolean): PropGroup {
  const wood = nursery ? cedar : straw, stem = nursery ? glazedTeal : green;
  const parts = [craft(0, 0, 0, 2.91, .39, 1.72, wood, 'timber', 'dressed'),
    craft(0, .35, 0, 2.72, .082, 1.49, 0x705241, 'stone', 'dressed')];
  for (let n = 0; n < 10; n++) {
    const x = (n % 5 - 2) * .48, z = (Math.floor(n / 5) - .5) * .68;
    const height = .23 + hash(n, 63) * .29;
    parts.push(craft(x, .43, z, .074, height, .071, green, 'cloth'),
      craft(x + .11, .43 + height * .64, z, .28, .144, .27, shade(green, 1.10), 'cloth', 'outcrop', .83),
      craft(x - .11, .43 + height * .64, z, .24, .151, .208, shade(green, .93), 'cloth', 'outcrop', -.64));
  }
  parts.push(craft(1.01, .43, -.65, .079, .69, .080, cedar, 'timber'),
    craft(1.01, .95, -.65, .39, .19, .079, stem, 'tile', 'dressed'));
  return nursery ? display('nursery-mother-stock', 84.2, 28.92, parts, Math.PI / 2) :
    display('shared-herb-starts', 69.2, 36.0, parts);
}

function meal(shared: boolean): PropGroup {
  const top = shared ? glazedTeal : bronze;
  const dishes = [[-.97, -.53], [-.34, -.50], [.32, -.51], [.96, -.49], ...(
    shared ? [[-.69, .49], [0, .50], [.65, .49]] : [[-.98, .49], [0, .49], [.95, .49]])]
    .flatMap(([x, z], i) => [
      craft(x, .851, z, .32, .098, .30, i % 2 ? clay : top, 'tile', 'dressed'),
      craft(x, .945, z, .24, .038, .224, 0xc79d63, 'cloth', 'dressed'),
    ]);
  const table = [
    ...[-1.08, 1.08].map((x) => craft(x, 0, 0, .22, .78, .28, cedar, 'timber')),
    craft(0, .714, 0, 2.83, .129, 1.52, cedar, 'timber', 'dressed'),
    craft(0, .84, 0, 2.41, .033, 1.28, top, 'cloth', 'dressed'),
    craft(0, .88, 0, .64, .32, .53, clay, 'brick', 'dressed'),
    craft(0, 1.20, 0, .61, .076, .51, honey, 'tile', 'dressed'),
    craft(.34, .893, .14, .24, .056, .21, honey, 'cloth', 'dressed'),
    ...dishes,
  ];
  return shared ? display('guest-meal-served', -22.85, 49.56, table, Math.PI / 2)
    : display('caravan-meal-served', 12.40, 72.02, table);
}

function audit(repacked: boolean): PropGroup {
  const marker = repacked ? basinBlue : glazedTeal;
  const parts = [
    craft(0, 0, 0, 1.33, .54, .99, cedar, 'timber', 'dressed'),
    craft(0, .47, 0, 1.36, .09, 1.02, straw, 'timber'),
    craft(0, .29, .505, 1.36, .11, .027, marker, 'cloth'),
    craft(.24, .42, .530, .30, .23, .029, 0xead7a7, 'cloth'),
  ];
  for (let i = 0; i < 3; i++) parts.push(craft((i - 1) * .34, .56, .05, .29, .28, .32, i % 2 ? clay : marker, 'tile', 'dressed'));
  parts.push(repacked ? craft(0, .80, 0, 1.29, .107, .94, straw, 'timber', 'dressed')
    : craft(0, .49, -.75, 1.28, .112, .54, cedar, 'timber', 'dressed'));
  return repacked ? display('crockery-repacked', 17.69, 38.18, parts, -.12) :
    display('crockery-supervised', 21.31, 38.74, parts, .14);
}

function charter(book: DepartureBook): PropGroup {
  const { flags, marks } = book;
  const trade = flags.tradeCharter || (!flags.villageCharter && flags.contractFirst);
  const tone = trade ? 0xc88749 : glazedTeal;
  const board = [
    ...[-.78, .78].map((x) => craft(x, 0, 0, .15, 2.43, .18, cedar, 'timber')),
    craft(0, .98, 0, 1.52, 1.16, .16, cedar, 'timber', 'dressed'),
    craft(0, 1.10, -.097, 1.30, .92, .058, 0xcba76b, 'timber', 'dressed'),
  ];
  if (flags.manifestSigned) board.push(craft(0, 1.83, -.17, 1.28, .24, .084, tone, 'cloth'));
  if (flags.waterReady) board.push(craft(-.50, 1.44, -.16, .25, .24, .079, basinBlue, 'tile', 'dressed'));
  if (flags.freightCleared) board.push(craft(.50, 1.44, -.16, .25, .24, .079, green, 'tile', 'dressed'));
  for (let i = 0; i < Math.min(12, marks); i++) board.push(craft(-.48 + i % 6 * .18, 1.18 + Math.floor(i / 6) * .18,
    -.153, .122, .111, .061, honey, 'tile', 'dressed'));
  if (flags.charterSigned) board.push(craft(0, 2.11, -.12, 1.51, .24, .16, tone, 'tile', 'dressed'),
    craft(0, 2.12, -.24, .22, .23, .10, lampColor, 'lamp', 'dressed'));
  return display('charter-board', 3.68, 67.12, board);
}

export function questResponses(world: ResponseScene, reduced: boolean): PropGroup[] {
  const { book, tick, player } = world, { flags } = book, art: PropGroup[] = [];
  const within = (x: number, z: number) => Math.hypot(x - player.x, z - player.z) < 90;
  if (flags.brakeFitted && within(-44, -7)) art.push(fittedBrake());
  if ((flags.deepRelease || flags.townRelease) && within(-57, -19)) art.push(...release(!!flags.deepRelease, tick, reduced));
  if (flags.shadeHung && within(-22, 35)) art.push(fittedShade(world.village?.mat === 'hung'));
  if (flags.shadeSold && within(22, 37)) art.push(soldShade());
  if ((flags.rootsNursery || flags.rootsHerbs) && within(77, 31)) art.push(newRoots(!!flags.rootsNursery));
  if (flags.mealShared && within(-22, 49)) art.push(meal(true));
  if (flags.mealCaravan && within(12, 72)) art.push(meal(false));
  if ((flags.auditSupervised || flags.auditRepacked) && within(21, 39)) art.push(audit(!!flags.auditRepacked));
  if (flags.firstWelcome && within(3.6, 67)) art.push(charter(book));
  if (within(7, 124)) art.push(...questWagon(book, tick, reduced));
  return art;
}
