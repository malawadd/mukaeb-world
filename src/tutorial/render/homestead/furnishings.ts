import { hash, shade, type CubeArt } from '../../../free-roam/renderers/cubeArt';
import { craft, pottery } from '../../../free-roam/renderers/storybookKit';
import { tutorialLayout, type TutorialObstacle } from '../../sim/layout';
import { footprint } from './grounds';

const brown = 0x7d523f;
const oak = 0xa07853;
const brass = 0xe1b565;
const lime = 0xd8bb91;
const turquoise = 0x4f9390;
const teal = 0x37676c;
const rust = 0x9f594b;
const sage = 0x778d66;
const mortar = 0x876852;

function well(obstacle: TutorialObstacle) {
  const { x, z, w, d, h } = footprint(obstacle);
  const pieces = [craft(x, 0, z, w - .18, h - .26, d - .17, mortar, 'stone', 'dressed'),
    craft(x, .906, z, w - .74, .052, d - .71, 0x45999b, 'water', 'dressed')];
  for (const side of [-1, 1]) {
    pieces.push(craft(x + side * (w / 2 - .21), .80, z, .36, .30, d, lime, 'stone', 'dressed'));
    pieces.push(craft(x, .80, z + side * (d / 2 - .20), w, .30, .34, lime, 'stone', 'dressed'));
    for (let i = -2; i <= 2; i++) {
      const px = x + i * .44;
      pieces.push(craft(px, .28, z + side * (d / 2 - .071), .412, .27, .14,
        i % 2 ? rust : shade(mortar, 1.13), 'stone', 'dressed'));
    }
  }
  pieces.push(craft(x - .79, 1.08, z, .13, .072, d - .23, brown, 'timber', 'dressed'));
  pieces.push(craft(x + .34, .968, z - .24, .61, .014, .067, 0x86b4ab, 'water', 'dressed'));
  pieces.push(craft(x - .21, .970, z + .31, .41, .014, .091, 0x69aaa5, 'water', 'dressed'));
  return pieces;
}

function planter(obstacle: TutorialObstacle) {
  const { x, z, w, d, h } = footprint(obstacle);
  const parts = [craft(x, 0, z, w, h * .53, d, rust, 'brick', 'dressed'),
    craft(x, h * .48, z, w, .12, d, turquoise, 'tile', 'dressed'),
    craft(x, h * .60, z, w * .90, .023, d * .84, mortar, 'stone', 'dressed')];
  for (let i = 0; i < 16; i++) {
    const px = x + (hash(i, 5, 43) - .5) * (w - .39), pz = z + (hash(i, 9, 84) - .5) * (d - .31);
    const height = .22 + hash(i, 19, 71) * .22;
    parts.push(craft(px, h * .58, pz, .084, height, .079, shade(sage, .85 + hash(i, 16, 73) * .24), 'cloth', 'dressed'));
    if (i % 4 === 0) parts.push(craft(px, h * .58 + height, pz, .14, .095, .128, 0xe8aa53, 'cloth', 'dressed'));
  }
  return parts;
}

function forge(obstacle: TutorialObstacle) {
  const { x, z, w, d, h } = footprint(obstacle);
  const pieces = [craft(x, 0, z, w, .54, d, mortar, 'stone', 'dressed'),
    craft(x, .50, z, w, .14, d, lime, 'stone', 'dressed'),
    craft(x + .25, .63, z -.26, 1.19, h - .64, 1.11, 0x584b43, 'brick', 'dressed'),
    craft(x + .25, h - .16, z -.26, 1.10, .17, .99, rust, 'brick', 'dressed'),
    craft(x + .27, 1.04, z + .275, .58, .19, .053, 0xe68b45, 'lamp', 'dressed'),
    craft(x - .56, .66, z + .44, .39, .24, .35, brown, 'timber'),
    craft(x - .56, .91, z + .44, .70, .16, .36, 0x575958, 'tile', 'dressed'),
    craft(x - .30, .71, z + .71, .88, .073, .09, brass, 'tile', 'dressed', .24),
  ];
  return pieces;
}

function clayCover(obstacle: TutorialObstacle) {
  const { x, z, w, d, h } = footprint(obstacle);
  return [craft(x, 0, z, w, h, d, rust, 'brick', 'dressed'),
    craft(x, h * .21, z, w + .016, .10, d + .017, mortar, 'stone', 'dressed'),
    craft(x, h - .111, z, w + .036, .111, d + .055, lime, 'tile', 'dressed')];
}

function diningTable(obstacle: TutorialObstacle) {
  const { x, z, w, d, h } = footprint(obstacle);
  const pieces = [craft(x, h - .17, z, w, .17, d, oak, 'timber', 'dressed'),
    craft(x, h - .34, z, w - .32, .17, d - .19, brown, 'timber', 'dressed')];
  for (const side of [-1, 1]) for (const end of [-1, 1]) {
    pieces.push(craft(x + side * w * .39, 0, z + end * d * .36, .24, h - .11, .23, brown, 'timber', 'dressed'));
  }
  pieces.push(craft(x - .51, h, z, .65, .025, d - .10, rust, 'cloth', 'dressed'));
  pieces.push(craft(x + .39, h, z + .18, .48, .061, .34, brass, 'tile', 'dressed'));
  pieces.push(...pottery(x + .50, h, z - .28, .44, turquoise));
  return pieces;
}

function bed(obstacle: TutorialObstacle) {
  const { x, z, w, d, h } = footprint(obstacle);
  const pieces = [craft(x, .15, z, w, .27, d, brown, 'timber', 'dressed'),
    craft(x, .42, z, w - .12, .24, d - .18, lime, 'cloth', 'dressed'),
    craft(x, .65, z + .26, w - .08, .12, d - .68, teal, 'cloth', 'dressed'),
    craft(x, 0, z - d * .46, w, h, .17, oak, 'timber', 'dressed'),
    craft(x, h - .122, z - d * .46, w + .11, .103, .23, brown, 'timber', 'dressed')];
  for (const side of [-1, 1]) {
    pieces.push(craft(x + side * .62, .65, z - .86, .86, .21, .49, 0xe7d1ad, 'cloth', 'dressed'));
    pieces.push(craft(x + side * 1.19, .77, z + .26, .078, .019, d - .79, brass, 'cloth'));
  }
  return pieces;
}

function shelves(obstacle: TutorialObstacle) {
  const { x, z, w, d, h } = footprint(obstacle);
  const pieces = [craft(x, .045, z, w, .78, d, brown, 'timber', 'dressed'),
    craft(x, .781, z, w + .06, .132, d + .07, oak, 'timber', 'dressed')];
  for (const side of [-1, 1]) {
    pieces.push(craft(x + side * (w * .44), .78, z, .17, h - .82, d * .83, brown, 'timber', 'dressed'));
    pieces.push(craft(x + side * .81, .237, z + d * .498, .95, .38, .023, oak, 'timber', 'dressed'));
    pieces.push(craft(x + side * .81, .43, z + d * .51, .18, .075, .078, brass, 'tile', 'dressed'));
    pieces.push(...pottery(x + side * .912, .913, z + .15, .65, side === 1 ? rust : turquoise));
  }
  pieces.push(craft(x, h - .102, z, w, .10, d * .84, oak, 'timber', 'dressed'));
  return pieces;
}

function floorTextile() {
  const x = -1.62, z = -4.34;
  const pieces = [craft(x, .019, z, 3.67, .016, 2.75, rust, 'cloth', 'dressed'),
    craft(x, .036, z, 3.38, .013, 2.47, teal, 'cloth', 'dressed')];
  for (const side of [-1, 1]) for (let index = -4; index <= 4; index++) {
    pieces.push(craft(x + index * .34, .048, z + side * 1.12, .128, .008, .115, brass, 'cloth', 'dressed', Math.PI / 4));
  }
  return pieces;
}

const bannerRows = [{ x: -12.86, z: 12.35, color: teal }, { x: 15.05, z: 12.35, color: rust }];

function yardPennants() {
  const pieces: CubeArt[] = [];
  for (const { x, z } of bannerRows) {
    for (const end of [-1, 1]) {
      pieces.push(craft(x, 1.55, z + end * 2.9, .18, 1.18, .205, brown, 'timber', 'dressed'));
      pieces.push(craft(x, 2.66, z + end * 2.9, .24, .112, .24, brass, 'tile', 'dressed'));
    }
    pieces.push(craft(x, 2.54, z, .044, .042, 5.8, brown, 'timber'));
  }
  return pieces;
}

export function homesteadPennantCloth() {
  return bannerRows.map(({ x, z, color }) => {
    const boxes: CubeArt[] = [];
    for (let i = -4; i <= 4; i++) {
      const stripe = i % 2 ? color : brass;
      boxes.push(craft(0, -.416 + Math.abs(i) * .014, i * .58, .054, .38, .34, stripe, 'cloth', 'dressed'));
      boxes.push(craft(0, -.520 + Math.abs(i) * .014, i * .58, .048, .11, .155, stripe, 'cloth', 'dressed'));
    }
    return { x, z, boxes };
  });
}

function raisedPlanting() {
  const pieces: CubeArt[] = [];
  for (const [x, z, color] of [[-12.85, 6.6, turquoise], [-12.85, 16.6, teal], [15.05, 11.2, rust], [15.05, 17.75, brass]]) {
    pieces.push(...pottery(x, 1.65, z, .80, color));
    for (let i = 0; i < 7; i++) {
      const angle = i * 2.3999;
      const radius = .10 + i * .015;
      const height = .26 + hash(i, z, 42) * .71;
      const px = x + Math.cos(angle) * radius, pz = z + Math.sin(angle) * radius;
      pieces.push(craft(px, 2.23, pz, .075, height, .078, shade(sage, .85 + hash(i, z, 51) * .35), 'cloth', 'dressed'));
      if (i % 3 === 0) pieces.push(craft(px, 2.15 + height, pz, .21, .122, .17, 0xdeac68, 'cloth', 'dressed'));
    }
  }
  return pieces;
}

const styles: Record<string, (obstacle: TutorialObstacle) => CubeArt[]> = {
  well, 'west-planter': planter, forge, 'clay-cover': clayCover,
  'home-table': diningTable, 'home-bed': bed, 'home-shelf': shelves,
};

export function homesteadFurnishings() {
  return [...floorTextile(), ...yardPennants(), ...raisedPlanting(),
    ...tutorialLayout.obstacles.flatMap((obstacle) => styles[obstacle.id]?.(obstacle) ?? [])];
}
