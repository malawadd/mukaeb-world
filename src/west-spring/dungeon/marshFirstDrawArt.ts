import { craft } from '../../free-roam/renderers/storybookKit';
import type { Position } from '../../free-roam/sim/types';
import { marshFirstDrawBench } from '../quest/marshFirstDraw';
import { firstDrawVerified, type FirstDrawRun } from '../quest/marshFirstDrawFlow';
import { springHeightAt } from '../terrain';

const oak = 0x735440, copper = 0xba8747, plaster = 0xe5d2a4;
const clear = 0x62bdad, mud = 0x9a764f, reed = 0x859d5a;

export function firstDrawWater(run: FirstDrawRun | null, commissioned: boolean) {
  const y = commissioned ? .31 : run ? .17 + run.level * .0026 : .246;
  const turbid = !!run && (run.fault === 'sediment' || run.branch === 'growers' && !run.bypass && run.disturbance > 0);
  const color = turbid ? mud : commissioned ? clear : 0x55a99b;
  return { y, color };
}

export function firstDrawBenchArt(run: FirstDrawRun | null, commissioned: boolean) {
  const { x, z: footing } = marshFirstDrawBench, z = footing + .59, y = springHeightAt(x, z);
  const open = commissioned || run?.gate === 'crack' ? 1 : run?.gate === 'wide' ? 2 : 0;
  const lamp = run?.fault ? 0xc17658 : commissioned || firstDrawVerified(run) ? 0x85ddae : 0xe5b763;
  const sample = firstDrawWater(run, commissioned).color;
  const levels = drawGauge(run?.level ?? (commissioned ? 64 : 18), sample, lamp);
  return [
    ...[-.57, .57].map(dx => craft(x + dx, y, z, .20, .64, .52, oak, 'timber', 'dressed')),
    craft(x, y + .64, z, 1.44, .13, .63, oak, 'timber', 'dressed'),
    craft(x + .26, y + .75, z, .48, .14, .39, plaster, 'stone', 'dressed'),
    craft(x + .26, y + .885, z, .34, .036, .29, sample, 'tile', 'dressed'),
    craft(x - .36, y + .76, z -.06, .26, .46, .23, copper, 'tile', 'dressed'),
    craft(x - .36, y + .91 + open * .13, z - .18, .29, .08, .19, lamp, 'lamp', 'dressed'),
    craft(x - .36, y + .78 + open * .12, z + .14, .45, .07, .13, plaster, 'timber', 'dressed', open * .39),
    ...levels,
  ];
}

function drawGauge(level: number, tint: number, lamp: number) {
  const x = 94.14, z = 3.49, y = springHeightAt(x, z);
  const height = Math.max(.05, level * .0096);
  return [craft(x, y, z, .61, .27, .50, plaster, 'stone', 'dressed'),
    craft(x, y + .25, z - .06, .35, 1.30, .21, oak, 'timber', 'dressed'),
    craft(x, y + .38, z + .09, .16, height, .17, tint, 'lamp', 'dressed'),
    ...[-1, 1].map(side => craft(x + side * .133, y + .33, z + .09, .083, 1.22, .22, copper, 'tile', 'dressed')),
    ...[.44, .86, 1.24].map(mark => craft(x + .12, y + mark, z + .212, .19, .041, .036, plaster, 'tile', 'dressed')),
    craft(x, y + 1.53, z + .04, .45, .14, .35, copper, 'tile', 'dressed'),
    craft(x, y + 1.67, z + .04, .22, .22, .22, lamp, 'lamp', 'dressed'),
  ];
}

export function firstDrawBedArt({ x, y, z }: Position, nursery: boolean, run: FirstDrawRun | null,
  commissioned: boolean, elapsed: number) {
  const { y: surface } = firstDrawWater(run, commissioned);
  const output = nursery && (commissioned || run?.baffled) ? [-.6, 0, .6].map((dx, i) =>
    craft(x + dx, y + .25, z - .15 + i * .11, .12, .21, .83, reed, 'cloth', 'dressed', .19))
    : commissioned ? [-.62, 0, .62].flatMap((dx, i) => [
      craft(x + dx, y + .29, z + .17, .49, .11, .72, oak, 'timber', 'dressed'),
      ...[-.18, .18].map(dz => craft(x + dx, y + .39, z + .17 + dz, .23, .18 + i * .055, .22, reed, 'cloth', 'outcrop')),
    ]) : [];
  if (!commissioned && (!run || run.gate === 'shut')) return output;
  const bypass = !!run?.bypass && !commissioned;
  const fast = run?.gate === 'wide' && !commissioned;
  const current = bypass && !!run?.silt ? 0xc2a578 : 0xb1e4ca;
  for (let i = 0; i < (fast ? 5 : 3); i++) {
    const downstream = ((elapsed * (fast ? 2.3 : .74) + i * .24) % 1 - .5) * 1.41;
    output.push(craft(x + (bypass ? .83 : (i % 3 - 1) * .49), y + surface + .036, z + downstream,
      fast ? .32 : .20, .018, .056, current, 'lamp', 'dressed', .21));
  }
  return output;
}
