import { placeBoxes, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { lantern } from '../../free-roam/renderers/spineKit';
import { colors, craft, pottery } from '../../free-roam/renderers/storybookKit';
import { guildAvenuePosts, guildCrossing, guildEntrance, guildParapets, guildWaypost } from './guildLayout';

const { pale, salt, sandstone, grout, oldTimber } = colors;
const indigo = 0x4e6877;
const bronze = 0xcfaa70;

function inlaidArrow(x: number, z: number, yaw: number): CubeArt[] {
  const parts: CubeArt[] = [];
  placeBoxes(parts, { x, z, y: .042, yaw }, [
    craft(0, 0, .08, .14, .014, .78, indigo, 'tile', 'dressed'),
    ...[-1, 1].map((side) => craft(side * .19, 0, -.21, .14, .014, .51, indigo, 'tile', 'dressed', side * .8)),
    craft(0, .016, -.37, .14, .01, .14, bronze, 'tile', 'dressed', Math.PI / 4),
  ]);
  return parts;
}

function approachInlay() {
  const forecourt = [2.65, 5.82, 8.91].flatMap((x) => inlaidArrow(x, guildCrossing.z, -Math.PI / 2));
  const avenue = [-5.45, -7.67, -9.77].flatMap((z) => inlaidArrow(guildEntrance.x, z, 0));
  const borders = [-1, 1].flatMap((side) => [
    ...Array.from({ length: 10 }, (_, i) => craft(.68 + i * .91, .036, guildCrossing.z + side * 1.98, .78, .018, .12,
      i % 3 === 0 ? bronze : indigo, 'tile', 'dressed')),
    ...Array.from({ length: 9 }, (_, i) => craft(guildEntrance.x + side * 2.36, .036, -3.05 - i * .93, .11, .018, .79,
      i % 3 === 0 ? bronze : indigo, 'tile', 'dressed')),
  ]);
  return [...forecourt, ...avenue, ...borders];
}

function parapet({ x, z, w, d }: (typeof guildParapets)[number]) {
  const length = Math.max(w, d);
  const count = Math.ceil(length / 2.3);
  const span = length - .68;
  const vertical = d > w;
  const boxes = [
    craft(x, 0, z, w, .53, d, sandstone, 'brick', 'dressed'),
    craft(x, .50, z, w + .12, .105, d + .12, pale, 'stone', 'dressed'),
    craft(x, .40, z, w + .053, .071, d + .053, indigo, 'tile', 'dressed'),
  ];
  for (let index = 0; index < count + 1; index++) {
    const offset = span * (index / count - .5);
    const px = x + (vertical ? 0 : offset);
    const pz = z + (vertical ? offset : 0);
    boxes.push(craft(px, 0, pz, .58, .69, .58, shade(sandstone, .92), 'brick', 'dressed'));
    boxes.push(craft(px, .65, pz, .66, .095, .66, salt, 'stone', 'dressed'));
  }
  return { x, z, boxes };
}

function waypost() {
  const { x, z } = guildWaypost;
  return [
    craft(x, 0, z, .5, .33, .49, grout, 'stone', 'dressed'),
    craft(x, .29, z, .19, 2.79, .18, oldTimber, 'timber', 'dressed'),
    craft(x, 2.37, z + .10, 1.68, .48, .17, indigo, 'timber', 'dressed'),
    craft(x, 2.8, z + .20, 1.64, .045, .047, bronze, 'tile', 'dressed'),
    craft(x, 2.58, z + .205, .74, .065, .041, salt, 'tile', 'dressed'),
    craft(x + .41, 2.57, z + .224, .23, .10, .048, salt, 'tile', 'dressed'),
    craft(x + .50, 2.57, z + .237, .12, .12, .04, bronze, 'tile', 'dressed'),
    ...pottery(x - .49, 0, z + .14, .46, indigo),
  ];
}

export const guildApproachLand = approachInlay();
export const guildApproachArchitecture = [
  ...guildParapets.map(parapet),
  { ...guildWaypost, boxes: waypost() },
  ...guildAvenuePosts.slice(1).map(({ x, z }) => ({ x, z, boxes: lantern(x, .01, z, .85, true) })),
];
