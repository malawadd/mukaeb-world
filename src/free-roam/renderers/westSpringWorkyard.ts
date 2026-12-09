import { spineStructureSolids } from '../sim/spineStructures';
import { groundHeight } from '../sim/terrain';
import type { Point } from '../sim/types';
import { springEntryLintel, springEntryPiers } from '../sim/westSpringGateway';
import { spillwayLookout, spillwayWalk } from '../sim/westSpringRoutes';
import { hash, shade, type CubeArt } from './cubeArt';
import { colors as c, craft, pottery, type PropGroup } from './storybookKit';

const plaster = 0xd2a37c, dark = 0x705d4d, reedTile = 0x698344, olive = 0x708646;

function entry(): PropGroup[] {
  const beam = springEntryLintel;
  const posts = springEntryPiers.map((post) => {
    const { x, y, z, w, h, d, color, id } = post;
    return { id, x, y, z, boxes: [craft(x, y, z, w, h, d, color, 'brick'),
      craft(x, y + .21, z, w + .17, .43, d + .16, dark, 'stone', 'dressed'),
      craft(x, y + h - .82, z, w + .13, .20, d + .14, c.pale, 'stone', 'dressed'),
      craft(x, y + .75, z + .295, .23, 2.71, .04, c.glaze, 'tile'),
      craft(x, y + h - .36, z, w + .29, .31, d + .29, c.pale, 'stone', 'dressed')] };
  });
  const { id, x, y, z, w, h, d, color } = beam;
  const top = { id, x, y, z, cutaway: { width: w, depth: 2.4, bottom: y }, boxes: [
    craft(x, y, z, w, h, d, color, 'brick'), craft(x, y + h, z, w + .56, .18, d + .21, c.pale, 'stone', 'dressed'),
    craft(x, y + .025, z + .31, 3.31, .45, .14, c.deepGlaze, 'tile', 'dressed'),
    ...[-.54, 0, .54].map((dx, i) => craft(x + dx, y + .14 + i % 2 * .03, z + .39, .27, .19, .041, 0xa2b67b, 'tile')),
  ] };
  return [...posts, top];
}

function hall(): PropGroup[] {
  const { x, y, z, w, d, h } = spineStructureSolids.find(({ id }) => id === 'spine-spring-hall')!;
  const front = z + d * .5, east = x + w * .5;
  const sides = [-1, 1].flatMap((side) => [
    craft(x + side * 1.86, y + 1.75, front + .02, .72, 1.04, .075, dark, 'brick', 'dressed'),
    craft(x + side * 1.86, y + 1.67, front + .14, .94, .12, .28, c.glaze, 'tile'),
    ...[-.21, 0, .21].map((dx) => craft(x + side * 1.86 + dx, y + 1.76, front + .096, .07, 1.01, .067, c.oldTimber, 'timber')),
  ]);
  const shell = { id: 'spring-growers-hall', x, y: y + h / 2, z, boxes: [
    craft(x, y - .1, z, w, h, d, plaster, 'brick'), craft(x, y, z, w + .16, .26, d + .18, dark, 'stone'),
    craft(x, y + h - .42, z, w + .22, .36, d + .24, c.pale, 'stone', 'dressed'),
    craft(x, y + h - .13, z, w + .43, .26, d + .46, reedTile, 'tile', 'dressed'),
    craft(x, y + 4.11, z, w + .16, .15, d + .17, c.glaze, 'tile'),
    craft(x, y + .10, front + .035, 1.58, 2.78, .13, 0x424e3d, 'timber'),
    craft(x, y + 2.88, front + .12, 1.91, .18, .30, c.pale, 'stone'), ...sides,
    ...[-1.49, -.66, .22, 1.12].map((dz) => craft(east + .036, y + 2.9, z + dz, .081, .89, .45, dark, 'brick')),
  ] };
  const roof = { id: 'spring-growers-hall-awning', x, y: y + 2.98, z: front + .76,
    cutaway: { width: w, depth: 2.1, bottom: y + 2.94 }, boxes: [
      ...Array.from({ length: 8 }, (_, i) => craft(x + (i - 3.5) * .71, y + 3.02, front + .86, .7, .075, 1.76,
        i % 3 ? olive : 0xd3bd87, 'cloth')),
      craft(x, y + 2.91, front + 1.7, 5.75, .18, .13, c.oldTimber, 'timber'),
      craft(x, y + 2.78, front + 1.7, 5.74, .15, .075, c.glaze, 'cloth'),
    ] };
  const cornerX = x - 2.55, cornerZ = front + 1.65;
  const potsY = groundHeight(cornerX, cornerZ);
  return [shell, roof, { id: 'spring-pottery-wall', x: cornerX, y: potsY, z: cornerZ,
    boxes: [...pottery(cornerX, potsY, cornerZ, 1.12, c.warmGlaze), ...pottery(cornerX + .91, potsY, cornerZ + .10, .75, c.terra)] }];
}

function path(id: string, points: readonly Point[], width: number, accent: number): PropGroup[] {
  return points.slice(1).map((to, i) => {
    const from = points[i], dx = to.x - from.x, dz = to.z - from.z;
    const distance = Math.hypot(dx, dz), steps = Math.ceil(distance / .8);
    const yaw = Math.atan2(dx, dz);
    const at = (t: number) => ({ x: from.x + dx * t, z: from.z + dz * t });
    const center = at(.5);
    const boxes: CubeArt[] = [];
    for (let index = 0; index < steps; index++) {
      const { x, z } = at((index + .5) / steps), y = groundHeight(x, z);
      const span = distance / steps;
      boxes.push(craft(x, y + .021, z, width, .046, span + .085,
        shade(index % 4 ? 0xd1b590 : 0xe8c89a, .94 + hash(i, index, 27) * .11), 'stone', 'dressed', yaw));
      boxes.push(craft(x + Math.cos(yaw) * width * .44, y + .073, z - Math.sin(yaw) * width * .44,
        .12, .031, span + .07, accent, 'tile', undefined, yaw));
    }
    return { id: `${id}-${i}`, ...center, y: groundHeight(center.x, center.z), boxes };
  });
}

function overlook(): PropGroup {
  const { x, z } = spillwayLookout, y = groundHeight(x, z);
  const along = (offset: number) => ({ x: x + offset, y: groundHeight(x + offset, z + .98), z: z + .98 });
  return { id: 'spring-curve-lookout', x, y, z, boxes: [-1.2, -.6, 0, .6, 1.2].flatMap((step) => {
    const post = along(step);
    return [craft(post.x, post.y - .27, post.z, .57, .83, .49, plaster, 'stone', 'dressed'),
      craft(post.x, post.y + .54, post.z, .61, .13, .58, c.pale, 'stone', 'dressed')];
  }) };
}

export const westSpringWorkyard = [
  ...entry(), ...hall(),
  ...path('spring-packing-lane', [{ x: -128, z: 115 }, { x: -128, z: 105.4 }], 2.65, reedTile),
  ...path('spring-kitchen-lane', [{ x: -128, z: 108.2 }, { x: -126.0, z: 104.7 },
    { x: -125.48, z: 101.8 }, { x: -125, z: 98 }, { x: -125, z: 95.4 }], 1.48, c.glaze),
  ...path('spring-spillway-walk', spillwayWalk, 1.74, c.warmGlaze), overlook(),
];
