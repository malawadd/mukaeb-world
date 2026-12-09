import { groundHeight } from '../sim/terrain';
import type { Position } from '../sim/types';
import type { CubeArt } from './cubeArt';
import { colors as c, craft, type PropGroup } from './storybookKit';

type Channel = { a: Position; b: Position; width: number };
type Visible = (x: number, z: number, radius?: number, y?: number) => boolean;

const kitchen = (x: number, z: number) => ({ x, z, y: groundHeight(x, z) + .038 });
const orchard = (x: number, z: number) => ({ x, z, y: 27.27 });
const lower: Channel[] = [
  { a: kitchen(-124.1, 94.7), b: kitchen(-124.1, 97.0), width: .62 },
  { a: kitchen(-124.1, 97.0), b: kitchen(-124.1, 99.7), width: .62 },
  { a: kitchen(-124.1, 95.28), b: kitchen(-122.84, 95.28), width: .32 },
  { a: kitchen(-124.1, 98.18), b: kitchen(-122.86, 98.18), width: .32 },
];
const upper: Channel[] = [
  { a: orchard(-132.59, 89.15), b: orchard(-128.19, 89.15), width: .26 },
  { a: orchard(-128.19, 89.15), b: orchard(-128.19, 91.45), width: .42 },
  { a: orchard(-128.19, 91.45), b: orchard(-131.67, 91.45), width: .47 },
  { a: orchard(-130.75, 91.45), b: orchard(-130.75, 87.52), width: .39 },
];

function sample({ a, b }: Channel, fraction: number): Position {
  return { x: a.x + (b.x - a.x) * fraction, z: a.z + (b.z - a.z) * fraction, y: a.y + (b.y - a.y) * fraction };
}

function strip(run: Channel, color: number, width: number, height: number, offset: number, wet: boolean): CubeArt {
  const { a, b } = run;
  const { x, y, z } = sample(run, .5);
  const across = a.z === b.z;
  const length = Math.hypot(a.x - b.x, a.z - b.z) + .038;
  const art = craft(x, y + offset, z, across ? length : width, height, across ? width : length, color, wet ? 'water' : 'stone');
  if (across) art.riseX = (b.y - a.y) * Math.sign(b.x - a.x);
  else art.riseZ = (b.y - a.y) * Math.sign(b.z - a.z);
  return art;
}

export const westSpringRills: readonly PropGroup[] = [...lower, ...upper.slice(1)].map((run, index) => {
  const at = sample(run, .5);
  return { id: `spring-stone-rill-${index}`, ...at, boxes: [
    strip(run, 0xd1af82, run.width + .26, .060, .030, false),
    strip(run, 0x465e50, run.width, .021, .092, false),
  ] };
});

export function collectWestSpringWater(parts: CubeArt[], flow: string | number | undefined, seconds: number, visible: Visible) {
  if (flow === 'kitchen' || flow === 'shared') fill(lower);
  if (flow === 'orchard' || flow === 'shared') fill(upper);

  function fill(branch: readonly Channel[]) {
    for (const run of branch) {
      const { x, y, z } = sample(run, .5);
      if (!visible(x, z, 4.5, y)) continue;
      parts.push(strip(run, 0x3aa79c, run.width * .91, .023, .111, true));
      for (const phase of [.19, .62]) {
        const ripple = sample(run, (seconds * .82 + phase) % 1);
        const across = run.a.z === run.b.z;
        parts.push(craft(ripple.x, ripple.y + .141, ripple.z, across ? .26 : run.width * .68,
          .015, across ? run.width * .68 : .26, 0xb8e6cc, 'water'));
      }
    }
  }
}

export function westSpringProduce(grade: string | number | undefined, units: string | number | undefined): PropGroup {
  const x = -126.17, z = 107.84, y = groundHeight(x, z) + .1;
  const boxes = [craft(x, y, z, 1.05, .36, .84, c.oldTimber, 'timber', 'dressed'),
    craft(x, y + .26, z, 1.08, .09, .88, grade === 'refined' ? c.ochre : 0x729454, 'cloth', 'dressed')];
  for (let i = 0; i < (typeof units === 'number' ? units : 1); i++) {
    const px = x - .275 + i % 2 * .47;
    const pz = z - .13 + Math.floor(i / 2) * .37;
    boxes.push(craft(px, y + .34, pz, .35, .19, .30, grade === 'refined' ? 0xd8944c : 0x68883d, 'cloth', 'outcrop'));
  }
  return { id: 'spring-harvest-crate', x, y, z, boxes };
}
