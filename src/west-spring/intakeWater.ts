import { hash, shade, solidOutline, type CubeArt } from '../free-roam/renderers/cubeArt';
import type { Position } from '../free-roam/sim/types';
import { fallingWater } from './cliffArt';
import { intakeReservoir } from './intakeLayout';
import type { SurfaceArt } from './renderers/surfaceArt';
import { dressedWall, joinArchitecture } from './stonework/domestic';
import { piece, pigment, solid, type Architecture, type GroundHeight } from './stonework/masonry';

const outflows = [-60.39, -56.28];
const pipeZ = -14.79;
const tailLevel = 5.89;

function waterSurface(id: string, x: number, y: number, z: number, w: number, d: number): SurfaceArt {
  const boundary = solidOutline('dressed').flatMap(([fromX, fromZ], index, outline) => {
    const [toX, toZ] = outline[(index + 1) % outline.length];
    return Array.from({ length: 4 }, (_, n) => ({ x: fromX + (toX - fromX) * n / 4, z: fromZ + (toZ - fromZ) * n / 4 }));
  });
  const rings = [.01, .44, .73, .92, 1], colors = [0x238883, 0x299d91, 0x43b3a3, 0x77c4a5];
  const n = boundary.length, vertices: Position[] = [], indices: number[] = [], faceColors: number[] = [];
  for (const [band, radius] of rings.entries()) for (const [i, point] of boundary.entries()) {
    const r = radius + (band > 0 && band < rings.length - 1 ? .021 * Math.cos(i * .65 - band) : 0);
    vertices.push({ x: x + point.x * w * r, y: y + .003 * Math.sin(i * .77 + band), z: z + point.z * d * r });
  }
  for (let band = 0; band < rings.length - 1; band++) for (let i = 0; i < n; i++) {
    const a = band * n + i, b = band * n + (i + 1) % n;
    indices.push(a, b + n, a + n, a, b, b + n);
    const tone = shade(colors[band], .95 + hash(i, band, 26) * .10);
    faceColors.push(tone, shade(tone, .97 + .055 * hash(i, band, 68)));
  }
  return { id: `spring-${id}`, vertices, indices, faceColors, finish: 'water', castShadow: false, sortAt: { x, y, z } };
}

function headerWalls(ground: GroundHeight): Architecture {
  const { x, z, w, d, rim } = intakeReservoir;
  const boxes: CubeArt[] = [], blocks: CubeArt[] = [];
  for (const side of [-1, 1]) {
    const edgeX = x + side * (w * .475);
    const floor = Math.min(...[-.5, 0, .5].map((t) => ground(edgeX, z + d * t))) - .15;
    const sideWall = piece(edgeX, floor, z, .63, rim - floor, d - .23, pigment.body, 'brick');
    blocks.push(sideWall);
    boxes.push(sideWall, piece(edgeX, rim - .13, z, .76, .19, d + .11, pigment.cap, 'stone', 'dressed'),
      piece(edgeX + side * .29, rim - .27, z, .08, .13, d - .18, pigment.glaze, 'tile'));
  }
  const northZ = z - d * .485;
  const back = piece(x, 11.07, northZ, w + .02, rim - 11.07, .64, pigment.body, 'brick');
  const waterNoLand = piece(x, 10.45, z, w - .52, rim - 10.44, d - .52, pigment.glaze, 'tile');
  boxes.push(back, piece(x, rim - .12, northZ, w + .14, .21, .79, pigment.cap, 'stone', 'dressed'),
    piece(x, rim - .30, northZ - .345, w - .31, .12, .068, pigment.glaze, 'tile'));
  return { art: [{ id: 'spring-intake-header-masonry', x, y: rim, z, boxes }],
    solids: [solid('intake-header-water', waterNoLand), solid('intake-header-north', back),
      ...blocks.map((body, i) => solid(`intake-header-side-${i}`, body))] };
}

function spillway(): Architecture {
  const x = (outflows[0] + outflows[1]) / 2, z = pipeZ, bottom = 5.55, crest = 14.32;
  const wall = dressedWall({ id: 'intake-twin-spillway', x, z, axis: 'x', width: 11.26, depth: 1.29,
    floor: bottom, crest, color: 0xd3a075,
    openings: outflows.map((value) => ({ at: value - x, width: 2.75, spring: 12.54, rise: 1.08 })) });
  const boxes: CubeArt[] = [piece(x, crest - .045, z, 11.81, .263, 1.69, pigment.cap, 'stone', 'dressed'),
    piece(x, crest - .363, z + .714, 10.98, .105, .09, pigment.glaze, 'tile')];
  for (const px of outflows) {
    boxes.push(piece(px, bottom - .023, z + .44, 3.15, .33, 1.65, pigment.ash, 'stone', 'dressed'),
      piece(px, 12.038, z - .12, 2.64, .227, 1.56, pigment.dark, 'stone', 'dressed'),
      piece(px, 12.263, z + .399, 2.46, .045, 1.07, 0x5bbfaf, 'water', 'dressed'),
      piece(px, bottom + .27, z + .83, 2.61, .045, 1.25, 0x5db5a6, 'water', 'dressed'));
    for (const side of [-1, 1]) {
      const at = px + side * 1.45;
      boxes.push(piece(at, bottom - .10, z + .50, .55, 12.43 - bottom, .93, pigment.pale, 'stone', 'dressed'),
        piece(at, 12.21, z + .55, .66, .18, 1.21, pigment.cap, 'stone', 'dressed'));
      for (let step = 0; step < 6; step++) {
        boxes.push(piece(px + side * (.19 + step * .178), 12.73 + step * .112, z + .669, .167, .208,
          .077, step % 2 ? pigment.glaze : pigment.pale, 'tile', 'dressed'));
      }
    }
  }
  for (const edge of [-1, 1]) {
    const px = x + edge * 4.52;
    boxes.push(piece(px, 9.82, z + .698, .38, 4.03, .098, pigment.glaze, 'tile'),
      piece(px, bottom - .05, z + .64, 1.09, 1.19, .96, pigment.body, 'brick', 'dressed'));
  }
  return joinArchitecture([wall, { art: [{ id: 'spring-intake-spillway-framing', x, y: 11.8, z, boxes }], solids: [] }]);
}

export function buildIntakeWater(ground: GroundHeight) {
  const { x, z, w, d, level } = intakeReservoir;
  const structure = joinArchitecture([headerWalls(ground), spillway()]);
  const foams = outflows.map((left, bank) => waterSurface(`intake-tailrace-water-${bank}`, left, tailLevel, pipeZ + 1.55, 3.26, 2.19));
  const sheets = outflows.map((left, i) => fallingWater({ x: left, z: pipeZ + .48, low: tailLevel, high: 12.27, width: 2.32 }, 73 + i));
  const tailraceSolids = outflows.map((left, i) => solid(`intake-tailrace-water-${i}`,
    piece(left, 5.45, pipeZ + 1.55, 3.05, .79, 1.98, pigment.glaze, 'tile')));
  return { ...structure, solids: [...structure.solids, ...tailraceSolids],
    surfaces: [waterSurface('intake-upper-reservoir', x, level, z, w - .44, d - .37), ...foams, ...sheets] };
}
