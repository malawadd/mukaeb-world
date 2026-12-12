import { shade } from '../../free-roam/renderers/cubeArt';
import { lantern, packedGoods } from '../../free-roam/renderers/spineKit';
import { colors, craft } from '../../free-roam/renderers/storybookKit';
import { guildDeskArt, guildDeskRugs } from './guildDeskArt';
import { guildHallArt, guildHallLand } from './guildHallArt';
import { guildCistern, guildFrieze, guildPitches, pitchFacing } from './guildLayout';

const { salt } = colors;
const cerulean = 0x426f78;
const brass = 0xd6aa63;
const plum = 0x746782;

export function guildPennants(seconds: number) {
  const banners = [-1, 1].flatMap((side) => Array.from({ length: 8 }, (_, index) => {
    const x = guildFrieze.x + side * 4.93;
    const t = index * .43;
    const ripple = Math.sin(seconds * 2.3 - index * .51 + side);
    return craft(x, 5.53 - t, guildFrieze.z + .32 + ripple * (.03 + t * .062),
      index < 6 ? 1.55 : index === 6 ? 1.15 : .67, .43, .052,
      index === 1 || index === 5 ? brass : side > 0 ? plum : cerulean, 'cloth', 'dressed', ripple * .12);
  }));
  const { x, z } = guildCistern;
  const ripples = Array.from({ length: 6 }, (_, index) => {
    const travel = (seconds * .67 + index * .5) % 1;
    return craft(x + (Math.floor(index / 2) - 1) * 1.24, .354, z - .1 + travel * .67, .19 + travel * .43, .011,
      .036, shade(0x8abfb1, 1 - travel * .24), 'water', 'dressed');
  });
  return [...banners, ...ripples];
}

export const guildLand = [
  ...guildHallLand,
  ...guildDeskRugs,
  ...guildPitches.flatMap(({ x, z, color, pitch }) => {
    const rug = z - .14 * pitchFacing(pitch);
    return [
      craft(x, .032, rug, 3.67, .014, 1.15, shade(color, .66), 'cloth', 'dressed'),
      craft(x, .048, rug, 3.49, .014, .98, color, 'cloth', 'dressed'),
      ...[-1, 1].map((side) => craft(x + side * 1.57, .064, rug, .047, .009, .82, salt, 'cloth')),
    ];
  }),
];

export const guildArchitecture = [
  ...guildHallArt,
  ...guildDeskArt,
  ...[[26.8, -4.35], [35.1, -17.6]].map(([x, z]) =>
    ({ x, z, boxes: lantern(x, .02, z, .89, true) })),
  { x: 34, z: -3.1, boxes: packedGoods(34, .015, -3.1, cerulean) },
];
