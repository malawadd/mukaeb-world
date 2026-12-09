import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft } from '../../free-roam/renderers/storybookKit';
import { kilnStations } from './kilnLayout';
import { vaultGroup } from './vaultStone';

export const kilnPigments = {
  coal: 0x3d3644, basalt: 0x594c59, ashen: 0x86727a, slip: 0xbb8b7e, chalk: 0xceae90,
  copper: 0xc68565, brass: 0xe9a36b, flame: 0xffa554, molten: 0xffbd64, mint: 0x94ead6, glaze: 0x569c9a,
};

const c = kilnPigments;

function throat(id: string, x: number, z: number, width: number, height: number) {
  const pieces: CubeArt[] = [craft(x, .0, z, width + 1.05, .64, 2.49, c.coal, 'stone', 'outcrop'),
    craft(x, .38, z, width, height, 2.26, c.basalt, 'brick', 'dressed'),
    craft(x, height + .28, z, width + .16, .29, 2.29, c.slip, 'stone', 'dressed'),
    craft(x, height + .55, z, width * .80, .44, 1.69, c.coal, 'stone', 'outcrop'),
    craft(x, height + .92, z - .34, .72, 1.16, .96, c.coal, 'stone', 'dressed'),
    craft(x, height + 1.98, z - .34, .94, .24, 1.04, c.slip, 'stone', 'outcrop')];
  const facadeZ = z + 1.16;
  pieces.push(craft(x, .6, facadeZ, width * .57, height * .60, .16, c.coal, 'stone', 'dressed'),
    craft(x, .72, facadeZ + .1, width * .35, height * .42, .13, 0x712e38, 'tile', 'dressed'),
    craft(x, .71, facadeZ + .21, width * .37, .27, .16, c.flame, 'lamp', 'dressed'));
  for (const side of [-1, 1]) {
    pieces.push(craft(x + side * width * .35, .45, facadeZ, width * .13, height * .53, .40, c.chalk, 'brick', 'dressed'),
      craft(x + side * width * .35, height * .65, facadeZ + .15, width * .17, .17, .46, c.copper, 'tile', 'outcrop'),
      craft(x + side * .44, height + .66, z - .32, .115, .53, .12, c.molten, 'lamp', 'dressed'));
  }
  const yAt = (t: number) => height * (.59 + .26 * Math.sqrt(Math.max(0, 1 - t ** 2)));
  for (let i = 0; i < 10; i++) {
    const t = -.9 + i * .2;
    pieces.push({ ...craft(x + t * width * .35, yAt(t), facadeZ, width * .071, .29, .39,
      i % 3 ? c.copper : c.chalk, 'stone', 'dressed'), riseX: yAt(t + .1) - yAt(t - .1) });
  }
  for (let i = -2; i <= 2; i++) {
    pieces.push(craft(x + i * width * .096, .82, facadeZ + .19, .068, height * .40, .11, c.coal, 'tile', 'dressed'));
  }
  return vaultGroup(`kiln-throat-${id}`, x, z, pieces, height * .53);
}

function cover(id: string, x: number, z: number) {
  const sign = Math.sign(x), boxes: CubeArt[] = [craft(x, .005, z, 2.74, .14, 2.72, c.chalk, 'stone', 'dressed'),
    craft(x, .14, z, 1.67, .02, 1.39, c.glaze, 'tile', 'dressed'),
    craft(x + sign * .88, .16, z, .56, 2.77, 2.37, c.basalt, 'brick', 'dressed'),
    craft(x + sign * .84, 2.89, z, .82, .22, 2.55, c.copper, 'stone', 'outcrop'),
    craft(x - sign * .77, 2.48, z, .39, .30, 2.31, c.coal, 'timber', 'dressed'),
    craft(x - sign * .74, 2.46, z + 1.08, .31, .31, .29, c.mint, 'lamp', 'outcrop')];
  for (const nz of [-1.12, 1.12]) {
    boxes.push(craft(x + sign * .61, .16, z + nz, 1.45, 1.07, .31, c.ashen, 'brick', 'dressed'),
      craft(x + sign * .61, 1.21, z + nz, 1.51, .15, .42, c.chalk, 'stone', 'dressed'));
  }
  for (let i = 0; i < 5; i++) {
    boxes.push({ ...craft(x + sign * (.81 - i * .342), 2.51 + i * .062, z, .40, .21, 2.35,
      shade(c.basalt, .97 + i * .06), 'stone', 'dressed'), riseX: .062 * sign });
  }
  return vaultGroup(`kiln-screen-${id}`, x, z, boxes, 1.1);
}

function workBench() {
  const { x, z } = kilnStations.prep;
  const boxes: CubeArt[] = [craft(x, .008, z, 2.35, .19, 1.62, c.coal, 'stone', 'dressed'),
    craft(x, .78, z, 2.22, .22, 1.35, c.chalk, 'stone', 'dressed')];
  for (const side of [-1, 1]) {
    boxes.push(craft(x + side * .87, .17, z, .23, .64, 1.01, c.ashen, 'timber', 'outcrop'),
      craft(x + side * .69, .49, z - .41, .21, .22, .29, c.copper, 'tile', 'dressed'));
  }
  for (let i = 0; i < 5; i++) {
    const ox = -.77 + i * .31, oz = z + (hash(i, 7) - .5) * .57;
    boxes.push(craft(ox, 1, oz, .215, .097 + (i % 3) * .05, .238, i % 3 === 1 ? c.glaze : c.copper, 'tile', 'outcrop'));
  }
  return vaultGroup('kiln-forming-bench', x, z, boxes, .49);
}

function ceramicTowers(side: -1 | 1, z: number) {
  const x = side * 12.8, pieces: CubeArt[] = [craft(x, -.012, z, 2.48, .24, 1.18, c.coal, 'stone', 'dressed')];
  for (const span of [-1, 1]) pieces.push(craft(x + span * .9, .170, z, .122, 2.07, .58, c.basalt, 'timber', 'dressed'));
  for (let row = 0; row < 3; row++) {
    const y = .16 + row * .72;
    pieces.push(craft(x, y, z, 1.94, .10, .65, c.chalk, 'timber', 'dressed'));
    for (let i = 0; i < 3; i++) {
      const u = x + (i - 1) * .49, h = .26 + hash(i+row*2, z, 991) * .21;
      const color = i === 1 ? c.glaze : i === 2 ? c.slip : c.copper;
      pieces.push(craft(u, y + .105, z, .34, h, .37, color, 'tile', 'outcrop'),
        craft(u, y + .11 + h, z, .25, .066, .29, shade(color, 1.19), 'tile', 'dressed'));
    }
  }
  return vaultGroup(`kiln-shelf-${side}-${z}`, x, z, pieces, 1.18);
}

function flueRunners(side: -1 | 1) {
  const tubes: CubeArt[] = [];
  for (let i = 0; i < 12; i++) {
    const x = side * (3.56 + i * .86), y = 4.65 + Math.sin(i / 14 * Math.PI) * 1.32;
    tubes.push({ ...craft(x, y, -10.65, .9, .62, .72, c.basalt, 'stone', 'outcrop'), riseX: side * Math.cos(i / 14 * Math.PI) * .29 },
      craft(x, y + .18, -10.23, .7, .19, .24, i % 3 === 0 ? c.brass : c.copper, 'tile', 'dressed'));
  }
  return vaultGroup(`kiln-rear-flue-${side}`, side * 8.3, -10.65, tubes, 5.3);
}

function coldFlue() {
  const pieces: CubeArt[] = [
    craft(0, .41, -13.77, 4.51, 5.49, .36, c.coal, 'stone', 'dressed'),
    craft(0, 2.30, -12.75, 3.79, .36, 2.34, c.ashen, 'stone', 'dressed'),
    craft(0, 2.64, -12.84, 2.68, .08, 1.87, c.glaze, 'tile', 'dressed'),
    craft(0, 5.26, -12.49, 3.71, .38, 1.77, c.copper, 'stone', 'outcrop'),
    craft(0, 5.56, -12.67, 2.38, .44, 1.49, c.ashen, 'stone', 'outcrop'),
    craft(0, 5.95, -12.76, 1.38, .51, 1.11, c.coal, 'tile', 'dressed'),
  ];
  for (const side of [-1, 1]) {
    pieces.push(craft(side * 1.78, .24, -12.60, .55, 4.91, 1.44, c.basalt, 'brick', 'dressed'),
      craft(side * 1.63, 2.75, -12.14, .12, 1.92, .40, c.mint, 'lamp', 'dressed'),
      craft(side * 1.32, 4.93, -12.48, 1.00, .39, 1.71, c.copper, 'tile', 'outcrop'));
  }
  return vaultGroup('kiln-cold-flue', 0, -12.7, pieces, 3.6);
}

function firedWalk() {
  const boxes: CubeArt[] = [];
  const path = [[-8.4, 8.7], [-11.2, 5.1], [-11.7, -.3], [-9.4, -5.35], [-5.0, -9.2],
    [0, -10.3], [5.0, -9.2], [9.4, -5.35], [11.7, -.3], [11.2, 5.1], [8.4, 8.7]];
  for (let i = 0; i < path.length - 1; i++) {
    const [x, z] = path[i]!, [u, v] = path[i + 1]!;
    const turn = Math.atan2(u - x, v - z), steps = Math.ceil(Math.hypot(u - x, v - z) * 1.27);
    for (let j = 0; j < steps; j++) {
      const t = (j + .5) / steps;
      boxes.push(craft(x + (u - x) * t, .005, z + (v - z) * t, .78, .019, .72,
        shade(j % 4 === 0 ? c.chalk : c.slip, .86 + hash(i, j, 71) * .27), 'tile', 'dressed', turn));
    }
  }
  for (const side of [-1, 1]) for (let i = 0; i < 5; i++) {
    const x = side * 1.61, z = 13.6 - i * .87;
    boxes.push(craft(x, .008, z, .22, .024, .61, i % 2 ? c.brass : c.slip, 'tile', 'dressed'));
  }
  for (const x of [-1.52, 1.52]) {
    boxes.push(craft(kilnStations.prep.x + x, .009, kilnStations.prep.z, .72, .018, 1.2, c.slip, 'tile', 'dressed'),
      craft(kilnStations.prep.x + x, .023, kilnStations.prep.z, .43, .012, .43, c.chalk, 'tile', 'dressed', Math.PI * .25));
  }
  return vaultGroup('kiln-paving-turns', 0, -1.06, boxes);
}

export function kilnWorkshop() {
  return [
    coldFlue(), throat('west', -4.9, -12.32, 4.53, 4.31), throat('east', 4.9, -12.32, 4.53, 4.31),
    cover('west', -9, 0), cover('east', 9, 0), workBench(), flueRunners(-1), flueRunners(1), firedWalk(),
    ...([-1, 1] as const).flatMap(side => [-7.6, 4.65, 9.3].map(z => ceramicTowers(side, z))),
  ];
}
