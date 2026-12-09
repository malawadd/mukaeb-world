import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { paintCitizen } from '../../free-roam/renderers/lifeArt';
import { craft, pottery, type PropGroup } from '../../free-roam/renderers/storybookKit';
import { routeFlag } from '../charterOutposts';
import { paving } from '../courtPaths';
import { mothglassKeeper, mothglassMouth, mothglassPortal } from '../quest/mothglassQuest';
import { mothglassProduction } from '../quest/mothglassProduction';
import type { QuestBook } from '../quest/questTypes';
import { archedOpening, piece, solid } from '../stonework/masonry';
import { springHeightAt as ground } from '../terrain';

const indigo = 0x4e619b, blue = 0x80a9d3, brass = 0xd59d46, dark = 0x2c3d4c, clay = 0xad7559, sand = 0xdcb488;
const { x } = mothglassPortal, z = mothglassPortal.z - 2.55, y = ground(x, z);
const arch = archedOpening({ id: 'mothglass-garden-arch', x, z, axis: 'x', width: 3.95, depth: 1.25,
  spring: y + 3.1, rise: 1.42, top: y + 4.77, stones: 17 });
const wall = piece(x, y - .21, z - .72, 4.28, 5.15, .44, dark, 'stone', 'dressed');
const towers = [-1, 1].map(side => piece(x + side * 2.58, y - .18, z, 1.13, 5.15, 1.48, clay, 'brick', 'dressed'));
const front: CubeArt[] = [wall, ...towers, piece(x, y + 4.71, z, 6.60, .27, 1.64, sand, 'stone', 'dressed')];
for (const side of [-1, 1]) {
  const pier = x + side * 2.58;
  for (let row = 0; row < 7; row++) front.push(piece(pier, y + .53 + row * .47, z + .76, 1.16, .18, .23,
    row % 2 ? indigo : blue, 'tile', 'dressed'));
  front.push(piece(pier, y + 3.92, z + .79, .48, .63, .36, indigo, 'tile', 'dressed'),
    piece(pier, y + 4.05, z + 1.02, .24, .41, .12, side < 0 ? blue : brass, 'lamp', 'dressed'));
}

const nursery = { x: 102.3, z: -8.65 };
const bench = { x: 99.6, z: -6.65 };
const ny = ground(nursery.x, nursery.z), by = ground(bench.x, bench.z);
const bank = piece(nursery.x, ny, nursery.z, 2.72, .42, 2.89, clay, 'brick', 'dressed');
const benchTop = piece(bench.x, by + .74, bench.z, 1.94, .18, .91, sand, 'timber', 'dressed');

export const mothglassHubSolids = [wall, ...towers, bank, benchTop].map((part, index) => solid(`mothglass-yard-${index}`, part));
export const mothglassHubArt: PropGroup[] = [...arch.art, { id: 'mothglass-indigo-frontage', x, y, z, boxes: front },
  ...paving('mothglass-indigo-walk', [mothglassKeeper, mothglassMouth, mothglassPortal], 1.95, .027, .74),
  routeFlag('mothglass-seed-steward', mothglassKeeper.x - .85, mothglassKeeper.z - .71, indigo, 1.06),
  routeFlag('mothglass-garden-entry', mothglassMouth.x + 1.12, mothglassMouth.z, indigo, .97),
  { id: 'mothglass-seed-yard', ...nursery, y: ny, boxes: [bank, piece(nursery.x, ny + .425, nursery.z, 2.48, .06, 2.66, 0x685648, 'stone', 'dressed'),
    ...[-1, 1].map(side => piece(nursery.x + side * 1.28, ny + .28, nursery.z, .22, .24, 2.94, indigo, 'tile', 'dressed'))] },
  { id: 'mothglass-seed-bench', ...bench, y: by, boxes: [benchTop, ...[-1, 1].map(side => piece(bench.x + side * .77, by, bench.z, .18, .74, .73, dark, 'timber', 'dressed')),
    ...pottery(bench.x - .55, by + .92, bench.z - .12, .49, indigo),
    piece(bench.x + .31, by + .93, bench.z, .59, .17, .54, brass, 'timber', 'dressed')] }];

function seedBed(dyes: boolean, completed: number) {
  const tint = dyes ? blue : 0xffbe63;
  const boxes: CubeArt[] = [];
  for (let i = 0; i < 12; i++) {
    const px = nursery.x + (i < 6 ? -.58 : .58), pz = nursery.z + (i % 6 - 2.5) * .40;
    const stem = .28 + hash(i, 92) * .21, leaf = shade(0x7d9b59, .88 + hash(i, 79) * .2);
    boxes.push(craft(px, ny + .46, pz, .09, stem, .10, leaf, 'cloth'),
      craft(px + .16, ny + .48 + stem * .44, pz + .07, .30, .10, .24, leaf, 'cloth', 'outcrop'),
      craft(px, ny + .44 + stem, pz, .24, .13, .24, tint, 'cloth', 'dressed'));
  }
  if (dyes) for (let i = 0; i < completed; i++) {
    boxes.push(craft(bench.x + .86 - i * .48, by + 1.92 - (i % 2) * .12, bench.z - .34,
      .39, .65, .08, i % 2 ? blue : indigo, 'cloth', 'dressed'));
  } else for (let i = 0; i < completed; i++) {
    boxes.push(...pottery(bench.x + .55 - i * .48, by + .97, bench.z + .13, .32, brass));
  }
  if (dyes) boxes.push(piece(bench.x, by + 2.61, bench.z - .34, 2.12, .093, .12, dark, 'timber', 'dressed'),
    ...[-1, 1].map(side => piece(bench.x + side * .96, by + .12, bench.z - .34, .10, 2.49, .12, dark, 'timber', 'dressed')));
  return [{ id: 'mothglass-issued-seed-stock', ...nursery, y: ny, boxes }];
}

export function mothglassAftermath(book: QuestBook, tick: number, reduced: boolean): PropGroup[] {
  const issue = mothglassProduction(book, tick);
  if (!issue) return [];
  const { dyers: dyes, route, completed } = issue;
  const progress = Math.max(0, Math.min(1, (route - .14) / .34, (1 - route) / .29));
  const dx = bench.x - nursery.x + .44, dz = bench.z - nursery.z - .34;
  const px = nursery.x + dx * progress + .38, pz = nursery.z + dz * progress + 1.78, py = ground(px, pz);
  const yaw = Math.atan2(dx, dz) + (route > .71 ? Math.PI : 0), walking = route > .14 && route < .48 || route > .71;
  const crew: CubeArt[] = [];
  paintCitizen(crew, { x: px, y: py, z: pz, yaw }, dyes ? indigo : 0x718854, 0xb4836e,
    { carrying: route < .52, working: !walking, wave: !walking && !reduced ? Math.sin(tick * .09) * .12 : 0,
      stride: walking && !reduced ? Math.sin(tick * .18) * .56 : 0 });
  return [...seedBed(dyes, completed), { id: 'mothglass-night-gardener', x: px, y: py, z: pz, boxes: crew }];
}
