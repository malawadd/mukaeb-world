import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import { routeFlag } from '../charterOutposts';
import { paving } from '../courtPaths';
import { marshFirstDrawBeds as pools } from '../quest/marshFirstDraw';
import { marshKeeper, marshPortal } from '../quest/marshQuest';
import type { FirstDrawRun } from '../quest/marshFirstDrawFlow';
import type { QuestBook } from '../quest/questTypes';
import { piece, solid } from '../stonework/masonry';
import { springHeightAt as ground } from '../terrain';
import { firstDrawBedArt, firstDrawBenchArt, firstDrawWater } from './marshFirstDrawArt';

const teal = 0x41897c, indigo = 0x314d51, ivory = 0xe7cfa2, clay = 0xb2724d, reed = 0x81904f;
const hub = { x: marshPortal.x, z: marshPortal.z - 2.5, y: ground(marshPortal.x, marshPortal.z) };
const gateMass = [-1, 1].map(side => piece(hub.x + side * 2.8, hub.y, hub.z, 1.53, 4.65, 1.39, clay, 'brick', 'dressed'));
const cap = piece(hub.x, hub.y + 4.4, hub.z, 7.0, .63, 1.55, ivory, 'stone', 'dressed');
const back = piece(hub.x, hub.y, hub.z - .65, 4.0, 4.6, .24, indigo, 'stone');
const beds = pools.flatMap(({ x, z }) => [-1, 1].map(side => piece(x + side * 1.35, ground(x, z), z,
  .27, .38, 2.20, ivory, 'stone', 'dressed')));
export const marshHubSolids = [...gateMass, cap, back, ...beds].map((item, index) => solid(`marsh-landing-${index}`, item));

function rail(x: number, z: number, y: number, tone: number, index: number) {
  return [piece(x, y, z, .105, .92 + index * .085, .107, tone, 'cloth', 'outcrop', index * .4),
    piece(x + .04, y + .89 + index * .085, z, .17, .21, .088, tone === reed ? 0xb6a46a : reed, 'cloth', 'dressed', -.3)];
}

const station: PropGroup[] = pools.map(({ x, z }, i) => {
  const y = ground(x, z);
  return { id: `marsh-hub-bed-${i}`, x, y, z, boxes: [piece(x, y, z, 2.45, .10, 2.05, clay, 'brick', 'dressed'),
    ...beds.slice(i * 2, i * 2 + 2), ...[-1, 1].map(side => piece(x, y, z + side * 1.03, 2.61, .39, .26, ivory, 'stone', 'dressed')),
    ...Array.from({ length: 6 }, (_, j) => rail(x - 1.08 + j * .25, z - .78, y + .12, j % 3 ? reed : 0xad9e56, j % 3)).flat(),
    piece(x, y + .38, z - 1.03, .79, .34, .36, teal, 'tile', 'dressed'),
  ] };
});

export const marshHubArt: PropGroup[] = [...station,
  routeFlag('marsh-west-bank', 89.23, 7.6, teal, .8), routeFlag('marsh-landing-bank', 89.84, 1.14, teal, .8),
  { id: 'marsh-entry-hub', ...hub, boxes: [...gateMass, cap, back,
  ...[-1, 1].flatMap(side => {
    const x = hub.x + side * 2.67;
    return [piece(x, hub.y + .32, hub.z, 1.9, .28, 1.59, ivory, 'stone', 'dressed'),
      piece(x - side * .29, hub.y + 1.1, hub.z + .59, .54, 2.91, .45, teal, 'tile', 'dressed'),
      piece(x - side * .62, hub.y + 3.19, hub.z + .70, .42, .63, .26, ivory, 'lamp', 'dressed'),
      piece(x, hub.y + 4.81, hub.z + .04, 1.91, .24, 1.81, teal, 'tile', 'dressed')];
  }),
  ...[-1, 0, 1].map((i) => piece(hub.x + i * .65, hub.y + 4.7, hub.z + .81, .44, .53, .12,
    i === 0 ? ivory : teal, 'tile', 'dressed', Math.PI * .25)),
] }, ...paving('marsh-approach', [{ x: 90.4, z: 9.3 }, { x: 90.4, z: 1.22 }, marshKeeper,
  { x: 98.6, z: .29 }, marshPortal], 2.04, .021, 1.18)];

export function marshAftermath(book: QuestBook, tick: number, reduced: boolean, run: FirstDrawRun | null = null): PropGroup[] {
  if (!book.flags.marshResolved) return [];
  const nursery = !!book.flags.marshNursery, { x, z } = pools[Number(!nursery)], y = ground(x, z);
  const commissioned = !!book.flags.firstDrawCommissioned;
  const progress = reduced ? 0 : tick / 60;
  const water = firstDrawWater(run, commissioned);
  const boxes = [craft(x, y + water.y, z, 2.37, .025, 1.90, water.color, 'tile', 'dressed'),
    craft(x - 1.56, y, z -.5, .12, 2.22, .12, indigo, 'timber'),
    craft(x - 1.16, y + 1.44, z -.5, .74, .52, .07, nursery ? teal : 0xb08f47, 'cloth', 'dressed'),
    ...firstDrawBenchArt(run, commissioned), ...firstDrawBedArt({ x, y, z }, nursery, run, commissioned, progress)];
  for (let i = 0; i < 7; i++) {
    const phase = progress * (commissioned ? .68 : 1.08) + i * .9;
    const shelter = run?.fault === 'shoal' ? .71 : 0;
    if (nursery) boxes.push(craft(x + shelter + .37 * Math.sin(phase), y + water.y + .047, z + .74 * Math.cos(phase), .063, .038, .2,
      i % 2 ? 0xebb864 : 0xbbe2b8, 'lamp', 'dressed', phase));
    else if (!commissioned) boxes.push(...rail(x - .51 + i % 3 * .34, z - .74 + Math.floor(i / 3) * .6, y + .23, reed, i % 3));
  }
  return [{ id: `first-light-${nursery ? 'nursery' : 'growers'}-open`, x, y, z, boxes }];
}
