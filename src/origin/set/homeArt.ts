import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { colors, craft, pottery } from '../../free-roam/renderers/storybookKit';
import { originLayout } from './layout';

const plaster = 0xc18a71;
const mortar = 0x825c51;
const darkWood = 0x593e36;
const burntRose = 0x9e4f52;
const blue = 0x425c78;
const cream = 0xe8cb98;

function wallCourses(x: number, z: number, width: number, bottom = 0, top = 2.75) {
  const blocks: CubeArt[] = [];
  const count = Math.max(1, Math.ceil((top - bottom) / .40));
  const height = (top - bottom) / count;
  for (let row = 0; row < count; row++) {
    const joints = [-width / 2];
    for (let col = -.7 + row % 2 * .36; col < width / 2 - .17; col += .88) {
      if (col > -width / 2 + .2) joints.push(col);
    }
    joints.push(width / 2);
    for (let i = 1; i < joints.length; i++) {
      const a = joints[i - 1], b = joints[i];
      const tint = shade(plaster, .85 + hash(i, row, Math.floor(x * 100)) * .22);
      blocks.push(craft(x + (a + b) * .5, bottom + row * height, z, b - a - .018, height - .013, .24, tint, 'stone', 'dressed'));
    }
  }
  blocks.unshift(craft(x, bottom, z - .022, width, top - bottom, .24, mortar, 'stone'));
  return blocks;
}

function textile(): CubeArt[] {
  const result = [
    craft(-1.56, .004, -.24, 2.72, .022, 1.94, burntRose, 'cloth', 'dressed'),
    craft(-1.56, .026, -.24, 2.43, .012, 1.67, blue, 'cloth', 'dressed'),
    craft(-1.56, .039, -.24, 2.26, .010, 1.42, 0x34495b, 'cloth'),
  ];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      result.push(craft(-2.59 + i * .26, .04, -.24 + side * .77, .098, .010, .098, cream, 'cloth', 'dressed', Math.PI / 4));
    }
  }
  for (let i = 0; i < 5; i++) {
    result.push(craft(-1.56 + (i - 2) * .3, .050, -.24, i === 2 ? .48 : .12, .008, i === 2 ? .48 : .12,
      i === 2 ? burntRose : cream, 'cloth', 'dressed', Math.PI / 4));
  }
  return result;
}

function cotArt(x: number, z: number): CubeArt[] {
  const result = [
    craft(x, .005, z, 1.69, .011, 1.85, 0x775747, 'stone', 'dressed'),
    craft(x, .225, z, 1.4, .15, 1.69, darkWood, 'timber', 'dressed'),
    craft(x, .375, z, 1.34, .085, 1.66, 0xd5bd96, 'cloth', 'dressed'),
    craft(x, .449, z - .31, 1.33, .021, .99, blue, 'cloth', 'dressed'),
    craft(x, .445, z - .52, 1.09, .025, .345, cream, 'cloth', 'dressed'),
    craft(x, .417, z - .72, 1.4, .64, .121, darkWood, 'timber', 'dressed'),
    craft(x, .872, z - .652, 1.21, .104, .051, burntRose, 'cloth', 'dressed'),
    craft(x, .255, z + .84, 1.34, .085, .132, 0xac7354, 'timber', 'dressed'),
  ];
  for (const dx of [-.585, .585]) for (const dz of [-.70, .70]) {
    result.push(craft(x + dx, .018, z + dz, .15, .263, .154, darkWood, 'timber', 'dressed'));
  }
  return result;
}

function shelf(): CubeArt[] {
  return [
    craft(1.62, 1.19, -3.26, 1.63, .09, .43, darkWood, 'timber', 'dressed'),
    craft(.92, .99, -3.26, .12, .23, .37, darkWood, 'timber'),
    craft(2.26, .99, -3.26, .12, .23, .37, darkWood, 'timber'),
    ...pottery(1.12, 1.28, -3.23, .36, 0x437a7b),
    ...pottery(1.63, 1.28, -3.23, .48, 0xa5644f),
    ...pottery(2.08, 1.28, -3.23, .31, 0xd3a775),
    craft(2.32, .03, -3.12, .77, .48, .50, 0x765544, 'timber', 'dressed'),
    craft(2.32, .50, -3.12, .83, .13, .53, 0x916952, 'timber', 'dressed'),
    craft(2.32, .445, -2.843, .138, .091, .02, 0xbe8a4e, 'tile', 'dressed'),
    craft(2.73, 1.54, -3.38, .55, .95, .052, blue, 'cloth', 'dressed'),
    craft(2.73, 1.57, -3.35, .42, .047, .016, cream, 'cloth', 'dressed'),
    craft(2.73, 2.47, -3.35, .72, .044, .099, darkWood, 'timber', 'dressed'),
  ];
}

function ceiling(): CubeArt[] {
  return [
    craft(0, 2.73, -.9, 7.19, .094, 5.48, 0xae8066, 'timber'),
    craft(0, 2.824, -.9, 7.26, .19, 5.52, 0xbd8b6c, 'brick', 'dressed'),
    craft(0, 2.72, 1.82, 7.23, .16, .235, 0x815946, 'timber', 'dressed'),
    ...[-3.16, -2.08, -1, .08, 1.16].map((z) => craft(0, 2.65, z, 7.08, .102, .134, darkWood, 'timber')),
  ];
}

export function homeArt(): CubeArt[] {
  const { cot, window, bedsideLamp: lamp } = originLayout;
  const left = window.x - window.width / 2, right = window.x + window.width / 2;
  const sill = window.y - window.height / 2, lintel = window.y + window.height / 2;
  const room = [
    craft(0, -.17, -.91, 7, .17, 5.25, 0xa7795c, 'brick'),
    ...wallCourses((-3.5 + left) / 2, -3.55, left + 3.5),
    ...wallCourses((right + 3.5) / 2, -3.55, 3.5 - right),
    ...wallCourses(window.x, -3.55, window.width, 0, sill),
    ...wallCourses(window.x, -3.55, window.width, lintel, 2.75),
    craft(window.x, sill - .05, -3.46, window.width + .21, .113, .405, 0xb07859, 'timber', 'dressed'),
    craft(window.x, lintel - .044, -3.48, window.width + .18, .098, .349, darkWood, 'timber', 'dressed'),
    craft(window.x, sill, -3.44, .078, window.height, .126, darkWood, 'timber'),
    craft(window.x, window.y - .035, -3.44, window.width, .075, .126, darkWood, 'timber'),
    ...[-3.5, 3.5].flatMap((x) => [
      craft(x, 0, -.96, .22, 2.73, 5.27, plaster, 'brick'),
      craft(x, .08, -.93, .30, .145, 5.28, 0x935d4b, 'stone', 'dressed'),
      craft(x, 2.71, -.93, .38, .105, 5.27, 0xc69973, 'stone', 'dressed'),
    ]),
    craft(0, 2.74, -3.55, 7.26, .104, .32, 0xc69973, 'stone', 'dressed'),
    ...ceiling(),
    ...[1.61, 3.19].flatMap((x) => [
      craft(x, 0, 1.7, .22, 2.31, .33, 0x986850, 'stone', 'dressed'),
      craft(x, 0, 1.7, .28, .168, .425, 0x715047, 'stone', 'dressed'),
      craft(x, 2.115, 1.7, .31, .115, .416, 0xcd9d73, 'stone', 'dressed'),
    ]),
    craft(2.4, 2.18, 1.7, 1.78, .154, .41, darkWood, 'timber', 'dressed'),
    craft(2.4, 2.323, 1.7, 1.87, .17, .44, 0xac734f, 'brick', 'dressed'),
    craft(2.4, .002, 1.7, 1.39, .022, .57, 0xc39670, 'stone', 'dressed'),
    ...textile(), ...cotArt(cot.x, cot.z), ...shelf(),
    craft(lamp.x, .019, lamp.z, .56, .66, .49, darkWood, 'timber', 'dressed'),
    craft(lamp.x, .66, lamp.z, .66, .07, .57, 0x98684a, 'timber', 'dressed'),
    craft(lamp.x, .41, lamp.z + .252, .26, .019, .04, 0xbd905e, 'timber', 'dressed'),
    ...pottery(-3.12, .014, -2.65, .62, colors.deepGlaze),
    ...pottery(-3.0, .014, -2.0, .36, colors.terra),
  ];
  return room;
}
