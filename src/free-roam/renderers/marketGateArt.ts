import { marketArch } from '../sim/marketGate';
import { colors, craft, groupArt } from './storybookKit';

const { deepGlaze, glaze, grout, pale, sandstone, terra, warmGlaze } = colors;
const signGold = 0xffd387;

export const marketGateArt = groupArt(marketArch.id, marketArch.x, marketArch.z, [
  ...[-1, 1].flatMap((side) => {
    const x = side * 1.67;
    return [
      craft(x, 0, 0, .68, .29, .72, grout, 'stone', 'dressed'),
      craft(x, .28, 0, .56, 2.14, .60, sandstone, 'stone', 'dressed'),
      craft(x, .55, 0, .59, .08, .62, pale, 'stone'),
      craft(x, 1.53, 0, .59, .12, .62, terra, 'brick'),
      craft(x, 2.35, 0, .60, .26, .63, deepGlaze, 'tile', 'dressed'),
      craft(x, 2.54, 0, .69, .17, .72, glaze, 'tile', 'dressed'),
    ];
  }),
  craft(0, 2.62, 0, 4.10, .40, .80, deepGlaze, 'tile', 'dressed'),
  craft(0, 2.96, 0, 3.99, .07, .80, warmGlaze, 'tile', 'dressed'),
  ...[-1, 1].flatMap((side) => [
    craft(0, 2.63, .415 * side, 1.24, .32, .035, glaze, 'tile'),
    craft(0, 2.83, .44 * side, .80, .052, .025, signGold, 'tile'),
    craft(0, 2.66, .44 * side, .57, .039, .025, signGold, 'tile'),
    ...[-.31, -.105, .105, .31].map((x) => craft(x, 2.745, .44 * side, .102, .09, .025, signGold, 'tile')),
  ]),
], marketArch.y);
