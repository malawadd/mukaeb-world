import { hash, shade, type CubeArt } from '../../../free-roam/renderers/cubeArt';
import { colors, craft, masonryBands, pottery } from '../../../free-roam/renderers/storybookKit';
import { tutorialLayout, type TutorialObstacle } from '../../sim/layout';

const pale = 0xe8c49a;
const gravel = 0xba8c62;
const clay = 0xab7557;
const ochre = 0xc58d55;
const stone = 0x9c7a66;
const shadeBlue = 0x35696f;
const teal = 0x4a9395;
const wood = 0x7b523a;

export function footprint(obstacle: TutorialObstacle) {
  return { x: (obstacle.minX + obstacle.maxX) * .5, z: (obstacle.minZ + obstacle.maxZ) * .5,
    w: obstacle.maxX - obstacle.minX, d: obstacle.maxZ - obstacle.minZ, h: obstacle.height };
}

function boundaryWall(obstacle: TutorialObstacle) {
  const { x, z, w, d, h } = footprint(obstacle);
  const side = d > w;
  const length = side ? d : w, thickness = side ? w : d;
  const pieces = [craft(x, 0, z, w, h - .1, d, stone, 'stone')];
  const count = Math.ceil(length / 1.08);
  const span = length / count;
  for (let index = 0; index < count; index++) {
    const offset = (index - (count - 1) * .5) * span;
    const px = x + (side ? 0 : offset), pz = z + (side ? offset : 0);
    const tint = shade(clay, 1 + hash(index, x, 11) * .22);
    pieces.push(craft(px, .20, pz, span - .021, .66, thickness + .03, tint, 'stone', 'dressed', side ? Math.PI / 2 : 0));
    pieces.push(craft(px, .884, pz, span - .016, .607, thickness + .02, shade(tint, 1.08), 'stone', 'dressed', side ? Math.PI / 2 : 0));
    pieces.push(craft(px, h - .147, pz, span - .024, .147, thickness + .19, pale, 'stone', 'dressed', side ? Math.PI / 2 : 0));
  }
  return pieces;
}

function gate(): CubeArt[] {
  const { minX, maxX, x, z } = tutorialLayout.gate;
  return [
    ...[minX - .33, maxX + .33].flatMap((post) => [
      craft(post, 0, z, .66, 3.08, .61, wood, 'timber', 'dressed'),
      craft(post, .01, z, .77, .60, .70, stone, 'stone', 'dressed'),
      craft(post, 2.49, z, .75, .18, .69, shadeBlue, 'tile', 'dressed'),
      craft(post, 2.68, z, .41, .39, .46, colors.lamp, 'lamp', 'dressed'),
    ]),
    craft(x, 3.16, z, 5.52, .29, .73, wood, 'timber', 'dressed'),
    craft(x, 3.43, z, 5.73, .15, .76, shadeBlue, 'tile', 'dressed'),
    craft(x, -.025, z, 4.16, .045, 1.33, pale, 'stone', 'dressed'),
  ];
}

function walkway(x: number, z: number, columns: number, rows: number, stepX: number, stepZ: number, seed: number) {
  return Array.from({ length: rows * columns }, (_, i) => {
    const col = i % columns, row = Math.floor(i / columns);
    const j = hash(col, row, seed);
    return craft(x + (col - (columns - 1) * .5) * stepX + (j - .5) * .13, -.012,
      z + (row - (rows - 1) * .5) * stepZ, stepX - .082, .034, stepZ - .105,
      shade((row + col * 3) % 6 === 0 ? clay : pale, .91 + j * .19), 'stone', 'dressed', (j - .5) * .10);
  });
}

function pads(): CubeArt[] {
  const { sparStart, sparFather, strikeStart, targets, magicStart } = tutorialLayout;
  const x = (sparStart.x + sparFather.x) * .5, z = sparStart.z;
  const parts = [
    ...walkway(2.4, 5.15, 3, 5, 1.04, .94, 39), ...walkway(-.10, 10.05, 4, 3, 1.28, 1.12, 42),
    ...walkway(0, 18.41, 3, 10, 1.02, .94, 42), ...walkway(-1.71, 5.05, 6, 2, 1.22, .83, 31),
    ...walkway(10.18, 8.56, 5, 2, 1.30, .93, 13),
    craft(x, -.040, z, 8.15, .050, 7.97, 0xc0845d, 'stone', 'dressed'),
    craft(strikeStart.x, -.019, (strikeStart.z + targets.dummy.z) * .5, 2.14, .043, 3.14, 0xd69a63, 'stone', 'dressed'),
    craft(magicStart.x, -.037, 8.35, 5.55, .049, 7.71, 0xd6aa80, 'stone', 'dressed'),
  ];
  for (const position of [
    { x, z, r: 3.18, count: 24, color: 0xf0c78b },
    { x: magicStart.x, z: 8.35, r: 2.20, count: 18, color: 0x5d928e },
  ]) {
    for (let i = 0; i < position.count; i++) {
      const tilt = i * Math.PI * 2 / position.count;
      parts.push(craft(position.x + Math.cos(tilt) * position.r, .019, position.z + Math.sin(tilt) * position.r,
        .082, .023, .64, position.color, 'tile', 'dressed', -tilt));
    }
  }
  for (const side of [-1, 1]) {
    const px = x + side * 3.56;
    parts.push(craft(px, .022, z, .048, .015, 4.04, 0xb47658, 'tile', 'dressed'));
    parts.push(craft(magicStart.x + side * 2.63, .022, 8.32, .20, .018, 6.38, shadeBlue, 'tile', 'dressed'));
  }
  return parts;
}

function vista() {
  const formations = [
    [-29, 16, 14, 12, 10], [-35, -6, 18, 16, 14], [-24, -24, 16, 11, 12],
    [8, -33, 18, 14, 10], [29, -16, 18, 12, 15], [40, 6, 19, 13, 11],
    [30, 28, 17, 15, 13], [-27, 33, 15, 15, 11], [13, 37, 16, 13, 8],
  ];
  const parts = [
    craft(0, -.48, 4.5, 112, .474, 104, 0xc49a75, 'stone'),
    craft(-1, -.095, 4.5, 35, .087, 41, 0xc8a37f, 'stone'),
    ...formations.flatMap(([x, z, w, d, h]) => masonryBands(x, -.075, z, w, d, h)),
  ];
  for (let i = 0; i < 32; i++) {
    const angle = i * 2.39996;
    const radius = 17.8 + hash(i, 65, 12) * 15.2;
    const x = Math.cos(angle) * radius, z = 5 + Math.sin(angle) * radius;
    const { bounds } = tutorialLayout;
    if (x > bounds.minX - .6 && x < bounds.maxX + .6 && z > bounds.minZ - .6 && z < bounds.maxZ + .6) continue;
    const size = .24 + hash(i, 66, 44) * 1.37;
    parts.push(craft(x, -.04, z, size, size * .77, size * .69, i % 4 ? gravel : shadeBlue, 'stone', 'outcrop', angle));
    if (i % 4 === 0) parts.push(...pottery(x + .86, 0, z - .2, .75, teal));
  }
  return parts;
}

export function homesteadGrounds() {
  const obstacles = tutorialLayout.obstacles.filter(({ id }) => id.startsWith('courtyard-'));
  const outerRoad = walkway(0, 27, 3, 9, 1.07, 1.09, 22);
  return [...vista(), ...pads(), ...outerRoad, ...obstacles.flatMap(boundaryWall), ...gate()];
}
