import { placeBoxes, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { lantern, packedGoods, shadeCanopy } from '../../free-roam/renderers/spineKit';
import { colors, craft, pottery } from '../../free-roam/renderers/storybookKit';
import { guildDeskArt, guildDeskRugs } from './guildDeskArt';
import { guildHallArt, guildHallLand } from './guildHallArt';
import { guildCistern, guildEntrance, guildPitches, pitchFacing, type GuildPlace } from './guildLayout';

const { wood, oldTimber, salt } = colors;
const cerulean = 0x426f78;
const brass = 0xd6aa63;
const plum = 0x746782;

function stall({ x, z, pitch, color }: GuildPlace, index: number) {
  const facing = pitchFacing(pitch);
  const boxes: CubeArt[] = [];
  placeBoxes(boxes, { x, z, y: 0, yaw: facing < 0 ? Math.PI : 0 }, [
    ...shadeCanopy(0, 0, -1.54, 3.4, 2.27, color, 3.16),
    craft(0, 0, -1.34, 2.84, .76, .72, oldTimber, 'timber', 'dressed'),
    craft(0, .74, -1.34, 2.97, .125, .89, wood, 'timber', 'dressed'),
    craft(0, .24, -.958, 2.62, .47, .055, shade(color, .89), 'cloth', 'dressed'),
    craft(0, .58, -.93, 2.49, .029, .03, brass, 'tile'),
    craft(1.40, 1.58, -.49, .11, .78, .13, oldTimber, 'timber'),
    craft(1.40, 2.03, -.39, .69, .44, .106, shade(color, .66), 'timber', 'dressed'),
    ...Array.from({ length: index + 1 }, (_, mark) => craft(1.19 + mark % 3 * .2,
      2.26 - Math.floor(mark / 3) * .14, -.332, .078, .08, .03, brass, 'tile', 'dressed')),
    ...pottery(-1.54, .02, -1.03, .44, shade(color, 1.12)),
  ]);
  return { x, z: z - .79 * facing, boxes };
}

export function guildPennants(seconds: number) {
  const banners = [-1, 1].flatMap((side) => Array.from({ length: 4 }, (_, index) => {
    const x = guildEntrance.x + side * 3.44;
    const t = index * .19;
    const ripple = Math.sin(seconds * 2.3 - index * .51 + side);
    return craft(x, 4.81 - t, guildEntrance.z + .67 + ripple * (.03 + t * .17),
      .65 - t * .18, .19, .045, index === 1 ? brass : side > 0 ? plum : cerulean, 'cloth', 'dressed', ripple * .16);
  }));
  const { x, z } = guildCistern;
  const ripples = Array.from({ length: 4 }, (_, index) => {
    const travel = (seconds * .47 + index * .25) % 1;
    return craft(x + (index < 2 ? -.32 : .31), .34, z - .18 + travel * .34, .16 + travel * .31, .011,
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
  ...guildPitches.map(stall),
  ...[[-.2, -8.87], [18.64, -13.92], [23.37, -4.35], [30.8, -3.1], [31.39, -17.6]].map(([x, z]) =>
    ({ x, z, boxes: lantern(x, .02, z, .89, true) })),
  { x: 30.8, z: -3.1, boxes: packedGoods(30.8, .015, -3.1, cerulean) },
];
