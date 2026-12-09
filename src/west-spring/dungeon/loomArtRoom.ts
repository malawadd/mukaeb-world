import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import type { Tile } from '../../free-roam/renderers/groundArt';
import { craft, pottery, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { SurfaceArt } from '../renderers/surfaceArt';
import type { Point } from '../../free-roam/sim/types';
import { beam, rock } from './orchardArtKit';
import { enamelPlaque, floorMark, localParts, loomColors as p, loomGroup } from './loomArtKit';

export function loomFloor(halfWidth: number, halfDepth: number): Tile[] {
  const tiles: Tile[] = [], width = halfWidth * 2 / 14, depth = halfDepth * 2 / 16;
  for (let row = 0; row < 16; row++) for (let column = 0; column < 14; column++) {
    const x = -halfWidth + column * width, z = -halfDepth + row * depth, y = 0;
    const forecourt = z >= 5.6, press = z <= -7, margin = column <= 1 || column >= 12;
    const path = forecourt && Math.abs(x + width * .5) < 3.9;
    const glaze = !forecourt && !press && Math.abs(x + width * .5) < 8.8;
    const tone = path ? p.cream : forecourt ? p.clay : margin ? p.grout : press ? p.plaster : glaze
      ? shade(p.cobalt, (row + column) % 4 === 0 ? 1.31 : 1.18) : p.chalk;
    const color = shade(tone, .93 + hash(row, column, 19) * .12);
    tiles.push({ corners: [{ x, y, z }, { x, y, z: z + depth }, { x: x + width, y, z: z + depth },
      { x: x + width, y, z }], color });
  }
  return tiles;
}

function pier(x: number, z: number, high: number, accent: number) {
  const boxes = [craft(x, -.12, z, 1.92, .38, 1.80, p.umber, 'stone', 'dressed'),
    craft(x, .25, z, 1.63, .25, 1.50, p.plaster, 'brick', 'dressed'),
    craft(x, high - .35, z, 1.62, .25, 1.56, accent, 'tile', 'dressed'),
    craft(x, high - .10, z, 1.94, .43, 1.85, p.chalk, 'stone', 'dressed')];
  for (let i = 0; i < 6; i++) {
    const step = (high - .76) / 6;
    boxes.push(craft(x, .50 + i * step, z, 1.43 - i * .021, step - .025, 1.38 - i * .024,
      shade(i % 2 ? p.plaster : p.clay, .92 + hash(i, Math.round(x), 2) * .12), 'brick', 'dressed'));
  }
  return boxes;
}

function arcade(at: Point, span: number, yaw: number, accent: number, tall: boolean): PropGroup[] {
  const spring = tall ? 4.05 : 3.10, rise = tall ? 3.25 : 1.80, arch: CubeArt[] = [];
  const width = span / 3.9;
  arch.push(...pier(-span, 0, spring, accent), ...pier(span, 0, spring, accent));
  const crown: CubeArt[] = [];
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * width * .80, y = spring + rise * Math.sqrt(Math.max(0, 1 - (x / span) ** 2));
    const slope = -x / span * rise * .56;
    crown.push({ ...craft(x, y, 0, width * .97, .43, 1.42, i === 4 ? p.cream : p.plaster, 'brick', 'dressed'), riseX: slope },
      { ...craft(x, y - .16, .63, width * .95, .15, .151, accent, 'tile', 'dressed'), riseX: slope });
  }
  return [loomGroup(`arcade-${at.x}-${at.z}`, at, localParts(at, arch, yaw), 2.2),
    { ...loomGroup(`arcade-${at.x}-${at.z}-roof`, at, localParts(at, crown, yaw), spring + rise * .47),
      roof: true, cutaway: { width: span * 2 + 3, depth: 28, bottom: spring + .7 } }];
}

function westDaylight(x: number, z: number) {
  const boxes: CubeArt[] = [craft(x, 0, z, .81, .97, 5.10, p.rock, 'stone', 'dressed'),
    craft(x + .08, .94, z, 1.34, .22, 5.38, p.cream, 'stone', 'dressed'),
    craft(x + .21, 6.59, z, .44, .30, 5.29, p.celadon, 'tile', 'dressed')];
  for (const side of [-1, 1]) {
    const frameZ = z + side * 2.43;
    boxes.push(craft(x + .04, 1.18, frameZ, 1.39, 5.49, .61, p.cream, 'brick', 'dressed'),
      craft(x + .66, 1.41, frameZ - side * .21, .17, 5.12, .16, p.honey, 'tile', 'dressed'));
    for (let i = 0; i < 3; i++) {
      const topZ = z + side * (2.12 - i * .72);
      boxes.push(craft(x + .27, 5.83 + i * .39, topZ, .52, .27, .94, shade(p.plaster, .94 + i * .05), 'brick', 'dressed'));
    }
  }
  return loomGroup('daylight-slit', { x, z }, boxes, 4.8);
}

function sideBays(halfWidth: number, halfDepth: number) {
  const art: PropGroup[] = [];
  for (const side of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      if (side < 0 && k === 2) continue;
      const x = side * (halfWidth + 1.05), z = -halfDepth + 3 + k * 5.8;
      const at = { x, z }, wallTint = side < 0 ? p.clay : p.rock;
      const blocks = rock(x, -.14, z, 3.10, 7.23 + hash(k, side, 33) * 1.50, 6.2, wallTint, k * 17 + side);
      const inside = x - side * 1.75;
      blocks.push(craft(inside, 0, z, .39, 1.39, 5.81, p.umber, 'brick', 'dressed'),
        craft(inside - side * .13, 1.37, z, .58, .16, 5.84, p.celadon, 'tile', 'dressed'));
      if (k % 2 === 0) {
        const apron = inside - side * .28;
        blocks.push(craft(apron, 2.2, z, .68, .16, 3.65, p.teak, 'timber', 'dressed'));
        for (let i = 0; i < 5; i++) blocks.push(...pottery(apron, 2.36, z + (i - 2) * .62, .32 + i % 3 * .09,
          [p.mint, p.rose, p.cream, p.celadon, p.honey][i]));
      }
      art.push(loomGroup(`side-bay-${side}-${k}`, at, blocks, 2.8));
    }
  }
  return art;
}

function pressFacade(halfDepth: number) {
  const z = -halfDepth + .1, art: PropGroup[] = [];
  for (const [index, x] of [-11.3, -7.6, -3.8, 0, 3.8, 7.6, 11.3].entries()) {
    const color = index % 3 === 0 ? p.clay : p.plaster;
    const boxes = rock(x, -.15, z - .8, 4.49, 8.73 + hash(index, 81, 37) * 1.5, 2.9, p.rock, 606 + index);
    boxes.push(craft(x, .1, z, 4.12, 5.53, .76, color, 'brick', 'dressed'),
      craft(x, .46, z + .63, 2.54, 3.83, .31, p.umber, 'stone', 'dressed'),
      craft(x, 4.25, z + .54, 3.27, .36, .58, p.chalk, 'brick', 'dressed'),
      craft(x, 4.65, z + .35, 4.21, .165, .43, p.celadon, 'tile', 'dressed'));
    if (index % 2) boxes.push(...enamelPlaque({ x, z: z + .802 }, index === 3 ? p.cobalt : p.celadon, 0, 3.10, 1.08));
    else for (let i = 0; i < 4; i++) boxes.push(...pottery(x + (i - 1.5) * .55, .62, z + .81, .39,
      i % 2 ? p.chalk : p.honey));
    art.push(loomGroup(`north-stone-bay-${index}`, { x, z }, boxes, 3.11));
  }
  return art;
}

function entrance(halfDepth: number) {
  const z = halfDepth + .38, at = { x: 0, z };
  const tread: CubeArt[] = [], inlay: CubeArt[] = [];
  for (let i = 0; i < 6; i++) {
    const depth = .61 + i * .14;
    tread.push(craft(0, -.28 + i * .035, z + i * .38, 5.6 - i * .21, .17, depth, p.plaster, 'stone', 'dressed'));
  }
  for (const side of [-1, 1]) {
    inlay.push(beam({ x: side * 2.88, y: .06, z: 7.9 }, { x: side * 2.88, y: .06, z }, .103, .054, p.celadon, 'tile'));
  }
  return [loomGroup('entrance-stair', at, tread), loomGroup('entrance-tiles', at, inlay, 0, true),
    ...arcade(at, 4.14, 0, p.celadon, true), floorMark('arrival', { x: 0, z: z - 2.31 }, p.celadon, .83, Math.PI)];
}

function daylightPool(): SurfaceArt {
  const y = .018;
  return { id: 'loom-daylight-parquet', ground: true, castShadow: false, doubleSided: true,
    vertices: [{ x: -12.8, y, z: -2.23 }, { x: -12.8, y, z: 2.11 }, { x: -6.1, y, z: .96 },
      { x: -.40, y, z: -2.16 }, { x: -6.18, y, z: -2.18 }],
    indices: [0, 1, 2, 0, 2, 4, 4, 2, 3], faceColors: [0xf9df9f, 0xffe6aa, 0xf2d29c] };
}

export function loomRoom(halfWidth: number, halfDepth: number) {
  const art = [...sideBays(halfWidth, halfDepth), ...pressFacade(halfDepth), ...entrance(halfDepth),
    westDaylight(-halfWidth - .16, 0), ...arcade({ x: 0, z: -halfDepth + .90 }, 4.48, 0, p.cobalt, true),
    ...arcade({ x: -halfWidth + .23, z: 0 }, 3.48, Math.PI * .5, p.honey, true)];
  return { art, tiles: loomFloor(halfWidth, halfDepth), surfaces: [daylightPool()],
    interior: { background: 0xd3dcd1, fill: 0xf2e5d8, sun: 0xffdeb0, tint: 0xffeed9 } };
}
