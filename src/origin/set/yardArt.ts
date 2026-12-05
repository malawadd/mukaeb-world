import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { colors, craft, masonryBands, pottery } from '../../free-roam/renderers/storybookKit';
import { yardLayout } from './layout';

const wood = 0x8a624b;
const oldWood = 0x624f44;
const stone = 0xc69a71;
const glaze = 0x3b7c7b;

function steppedWall(x: number, z: number, length: number, rotate: boolean) {
  const count = Math.ceil(length / .64);
  const stride = length / count;
  const solids: CubeArt[] = [];
  for (let i = 0; i < count; i++) {
    const offset = (i - (count - 1) * .5) * stride;
    const px = x + (rotate ? 0 : offset), pz = z + (rotate ? offset : 0);
    const yaw = rotate ? Math.PI / 2 : 0;
    const tone = shade(stone, .88 + hash(Math.floor(px * 16), i, 211) * .27);
    solids.push(craft(px, 0, pz, stride - .009, .51, .31, tone, 'stone', 'dressed', yaw));
    solids.push(craft(px, .505, pz, stride - .015, .085, .39, 0xd1ae84, 'stone', 'dressed', yaw));
  }
  return solids;
}

function bench(): CubeArt[] {
  const { x, z, width, depth } = yardLayout.bench;
  return [
    craft(x, .009, z, 1.57, .011, .67, 0xaa8369, 'stone', 'dressed'),
    ...[-.54, .54].flatMap((offset) => [
      craft(x + offset, .018, z, .17, .361, .37, oldWood, 'timber', 'dressed'),
      craft(x + offset, .18, z - .17, .09, .55, .083, oldWood, 'timber', 'dressed'),
    ]),
    craft(x, .349, z, 1.35, .087, .36, oldWood, 'timber', 'dressed'),
    craft(x, .425, z -.128, width, .054, depth * .48, wood, 'timber', 'dressed'),
    craft(x, .425, z + .128, width, .054, depth * .48, 0xa57754, 'timber', 'dressed'),
    craft(x, .554, z -.17, 1.42, .157, .075, wood, 'timber', 'dressed'),
    craft(x + .46, .480, z + .012, .22, .047, .32, glaze, 'cloth', 'dressed'),
  ];
}

function gate(): CubeArt[] {
  const { gate: { x }, lanternHook: hook } = yardLayout;
  return [
    ...[x - .78, x + .78].flatMap((post) => [
      craft(post, 0, 7.89, .265, 2.31, .29, oldWood, 'timber', 'dressed'),
      craft(post, .021, 7.89, .39, .36, .41, 0xa17b65, 'stone', 'dressed'),
      craft(post, 1.99, 7.89, .312, .122, .34, glaze, 'tile', 'dressed'),
    ]),
    craft(x, 2.17, 7.89, 1.86, .173, .39, oldWood, 'timber', 'dressed'),
    craft(x, 2.31, 7.89, 1.96, .119, .44, wood, 'timber', 'dressed'),
    craft(x, .008, 7.89, 1.41, .033, .66, 0xc39b79, 'stone', 'dressed'),
    craft(hook.x, hook.y - .081, hook.z, .345, .08, .27, oldWood, 'timber', 'dressed'),
    craft(hook.x, 1.47, 7.903, .063, .095, .117, 0xd5a46d, 'tile', 'dressed'),
    craft(x - .43, 1.888, 7.70, .176, .29, .041, glaze, 'cloth', 'dressed'),
    craft(x + .43, 1.95, 7.68, .165, .227, .041, 0xb77158, 'cloth', 'dressed'),
  ];
}

function tidyPath(): CubeArt[] {
  return Array.from({ length: 10 }, (_, i) => {
    const z = 2.05 + i * .60;
    return craft(2.39 + Math.sin(i*.34) * .15, .004, z, .68 + hash(i, 2, 45) * .26, .012,
      .53, shade(stone, .925 + hash(i, 0, 67) * .18), 'stone', 'dressed', (.5 - hash(i, 4, 15)) * .20);
  });
}

function plants(): CubeArt[] {
  return [-2.63, 3.96].flatMap((x, side) => [
    ...pottery(x, 0, 5.09 + side * 1.08, .61, side ? 0xa95d51 : glaze),
    ...Array.from({ length: 5 }, (_, i) => {
      const dx = (i - 2) * .076;
      return craft(x + dx, .42, 5.09 + side * 1.08, .055, .29 + hash(i, side, 515) * .41, .057,
        i % 3 === 0 ? 0xa2a064 : 0x6e8960, 'cloth', 'dressed');
    }),
  ]);
}

function backdrop(): CubeArt[] {
  const mesas = [
    [-19, 18, 14, 9, 7.4], [-10, 23, 12, 9, 5.8], [6, 28, 16, 13, 5.8], [20, 21, 12, 10, 8.8],
    [24, -19, 15, 11, 8.1], [-22, -18, 15, 12, 9.5], [-6, -27, 12, 11, 5.5], [6, -29, 14, 12, 6.5],
  ];
  return [
    craft(0, -.68, 1.5, 83, .60, 76, 0xc39374, 'stone'),
    ...mesas.flatMap(([x, z, w, d, h]) => masonryBands(x, -.22, z, w, d, h)),
  ];
}

export function yardArt() {
  return [
    ...backdrop(),
    craft(.47, -.12, 4.9, 7.74, .12, 6.46, 0xc49a77, 'stone'),
    ...steppedWall(-3.35, 4.89, 6.5, true), ...steppedWall(4.35, 4.89, 6.5, true),
    ...steppedWall(-.73, 7.96, 5.22, false), ...steppedWall(3.91, 7.96, .95, false),
    ...gate(), ...bench(), ...tidyPath(), ...plants(),
    craft(-1.93, .008, 6.55, 1.62, .035, .59, 0x92705c, 'stone', 'dressed'),
    ...pottery(-2.12, .041, 6.51, .43, colors.glaze),
    ...pottery(-1.67, .041, 6.48, .34, colors.terra),
  ];
}
