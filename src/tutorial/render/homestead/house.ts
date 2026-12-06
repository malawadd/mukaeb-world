import { hash, shade, type CubeArt } from '../../../free-roam/renderers/cubeArt';
import { craft } from '../../../free-roam/renderers/storybookKit';
import { tutorialLayout } from '../../sim/layout';

const sand = 0xd0a078;
const stone = 0x9f775c;
const lime = 0xe7bd93;
const clay = 0xab644b;
const timber = 0x684939;
const oak = 0x90654e;
const teal = 0x386d70;
const gold = 0xdaaa63;

const { house } = tutorialLayout;
const center = { x: (house.minX + house.maxX) * .5, z: (house.minZ + house.maxZ) * .5 };
const width = house.maxX - house.minX, depth = house.maxZ - house.minZ;

function masonry(from: number, to: number, lane: number, height: number, side = false, base = 0) {
  const yaw = side ? Math.PI / 2 : 0;
  const segment = (along: number, y: number, w: number, h: number, d: number, color: number) =>
    craft(side ? lane : along, y, side ? along : lane, w, h, d, color, 'stone', 'dressed', yaw);
  const pieces = [segment((from + to) / 2, base, to - from, height, house.thickness, stone)];
  const courses = Math.max(1, Math.ceil(height / .66));
  const rowHeight = height / courses;
  for (let row = 0; row < courses; row++) {
    let left = from;
    let block = 0;
    while (left < to - .027) {
      const length = (block === 0 && row % 2 ? .69 : 1.34) + hash(row, block, 140) * .28;
      const right = Math.min(to, left + length);
      const tint = shade(row === 0 && base === 0 ? stone : sand, .95 + hash(row, block, 62) * .20);
      pieces.push(segment((left + right) * .5, base + rowHeight * row, right - left - .022,
        rowHeight - .025, house.thickness + .022, tint));
      left = right;
      block++;
    }
  }
  return pieces;
}

function doorway(cutaway: boolean) {
  const { minX, maxX, z, height } = house.door;
  const x = (minX + maxX) / 2, span = maxX - minX;
  const pieces = [craft(x, -.034, z + .12, span + .49, .058, .71, lime, 'stone', 'dressed')];
  for (const side of [-1, 1]) {
    const edge = x + side * (span * .5 + .23);
    pieces.push(craft(edge, 0, z + .10, .43, cutaway ? .58 : height + .05, .69, stone, 'stone', 'dressed'));
    if (cutaway) continue;
    pieces.push(craft(edge, .22, z + .40, .32, height - .23, .14, timber, 'timber', 'dressed'));
    pieces.push(craft(edge, 3.31, z + .43, .56, .28, .32, oak, 'timber', 'dressed'));
    pieces.push(craft(edge + side * .31, 2.14, z + .49, .16, .65, .17, darkCopper, 'tile', 'dressed'));
    pieces.push(craft(edge + side * .31, 2.32, z + .55, .23, .27, .20, gold, 'lamp', 'dressed'));
  }
  if (cutaway) return pieces;
  pieces.push(craft(x, height, z + .12, span + 1.04, .36, .77, timber, 'timber', 'dressed'));
  pieces.push(craft(x, height + .32, z + .36, span + .67, .24, .32, teal, 'tile', 'dressed'));
  for (let i = -5; i <= 5; i++) {
    pieces.push(craft(x + i * .31, height + .399, z + .54, .127, .127, .034, i % 2 === 0 ? gold : lime, 'tile', 'dressed', .11 * i));
  }
  return pieces;
}

const darkCopper = 0x4e5552;

function shutter(x: number, z: number) {
  const y = 2.17;
  const pieces = [
    craft(x, y, z, 2.14, 1.55, .15, stone, 'stone', 'dressed'),
    craft(x, y + .12, z + .09, 1.81, 1.32, .075, 0x30494a, 'tile', 'dressed'),
    craft(x, y - .06, z + .12, 2.30, .15, .37, lime, 'stone', 'dressed'),
    craft(x, y + 1.44, z + .10, 2.20, .19, .31, teal, 'tile', 'dressed'),
  ];
  for (let i = -3; i <= 3; i++) pieces.push(craft(x + i * .24, y + .12, z + .17, .14, 1.35, .08,
    i % 2 === 0 ? teal : oak, 'timber', 'dressed'));
  return pieces;
}

function canopy(): CubeArt[] {
  const x = center.x, z = 2.81;
  const pieces: CubeArt[] = [craft(x, 4.95, 1.85, 12.77, .22, .26, timber, 'timber', 'dressed')];
  for (let beam = -3; beam <= 3; beam++) {
    pieces.push(craft(x + beam * 1.82, 4.72, 2.71, .28, .29, 2.27, oak, 'timber', 'dressed'));
    pieces.push(craft(x + beam * 1.82, 4.61, 1.99, .30, .51, .48, timber, 'timber', 'dressed'));
  }
  for (let stripe = -5; stripe <= 5; stripe++) {
    const tone = stripe % 2 ? 0x376f72 : 0xd9aa77;
    pieces.push(craft(x + stripe * 1.13, 5.01 - Math.abs(stripe) * .012, z, 1.119, .074, 2.13, tone, 'cloth'));
    pieces.push(craft(x + stripe * 1.13, 4.82, z + 1.04, 1.119, .23, .065, tone, 'cloth', 'dressed'));
  }
  return pieces;
}

function roof(): CubeArt[] {
  const y = house.height;
  const pieces = [craft(center.x, y, center.z, width + .53, .21, depth + .63, oak, 'timber', 'dressed'),
    craft(center.x, y + .20, center.z, width + .63, .26, depth + .72, clay, 'brick', 'dressed'),
    craft(center.x, y + .45, center.z, width - .22, .08, depth - .20, sand, 'stone', 'dressed')];
  for (const z of [house.maxZ + .06, house.minZ - .06]) {
    pieces.push(craft(center.x, y + .45, z, width + .30, .44, .31, clay, 'brick', 'dressed'));
    for (let i = -5; i <= 5; i++) {
      pieces.push(craft(center.x + i * 1.31, y + .90, z, .66, .11, .37, i % 3 === 0 ? teal : lime, 'tile', 'dressed'));
    }
  }
  for (const x of [house.minX, house.maxX]) pieces.push(craft(x, y + .45, center.z, .30, .39, depth, clay, 'brick', 'dressed'));
  pieces.push(craft(7.75, y + .46, -5.9, 1.28, 1.22, 1.31, clay, 'brick', 'dressed'));
  pieces.push(craft(7.75, y + 1.61, -5.9, 1.48, .19, 1.50, teal, 'tile', 'dressed'));
  for (const side of [-1, 1]) pieces.push(craft(7.75 + side * .31, y + 1.09, -5.223, .24, .32, .03, darkCopper, 'stone', 'dressed'));
  return pieces;
}

function interiorFloor(): CubeArt[] {
  const pieces = [craft(center.x, -.13, center.z, width, .13, depth, 0xaa8466, 'stone')];
  for (let col = 0; col < 10; col++) for (let row = 0; row < 8; row++) {
    const x = house.minX + .70 + col * 1.51, z = house.minZ + .73 + row * 1.47;
    pieces.push(craft(x, -.019, z, 1.45, .037, 1.405, shade(0xb69174, .92 + hash(col, row, 68) * .15), 'tile', 'dressed'));
  }
  return pieces;
}

export function homesteadHouse(cutaway: boolean) {
  const { door, maxX, minX, maxZ, minZ, height } = house;
  const wall = cutaway ? .66 : height;
  const porch = house.porch;
  const front = maxZ - house.thickness * .5;
  const facade = [...masonry(minX, door.minX, front, wall), ...masonry(door.maxX, maxX, front, wall), ...doorway(cutaway)];
  if (!cutaway) facade.push(...masonry(door.minX, door.maxX, front, height - door.height, false, door.height),
    ...shutter(-2.74, maxZ), ...shutter(7.03, maxZ));
  return {
    foundation: [...interiorFloor(), craft(center.x, -.072, (porch.minZ + porch.maxZ) * .5, porch.maxX - porch.minX, .07,
      porch.maxZ - porch.minZ, lime, 'stone', 'dressed')],
    west: masonry(minZ, maxZ, minX + house.thickness * .5, height, true),
    east: masonry(minZ, maxZ, maxX - house.thickness * .5, wall, true),
    north: masonry(minX, maxX, minZ + house.thickness * .5, wall), south: facade,
    cover: cutaway ? [] : [...roof(), ...canopy()],
  };
}
