import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import type { Tile } from '../../free-roam/renderers/groundArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Point, Position } from '../../free-roam/sim/types';
import type { SpringScenery } from '../rendererTypes';
import type { SurfaceArt } from '../renderers/surfaceArt';
import { beam, nurseryLantern, orchardGroup, orchardPigments as p, reedClump, rock, type OrchardChamber } from './orchardArtKit';

const caveThemes = {
  span: { floor: 0x726863, wall: 0x726d70, ridge: 0x998f7f, root: 0x695c52, sap: 0xd3a572,
    background: 0x233443, fill: 0xc5dbe9, sun: 0xf6d3a9, tint: 0xcbd2d6 },
  graft: { floor: 0x817360, wall: 0x8a7866, ridge: 0xb6a590, root: 0x74644b, sap: 0xb7e393,
    background: 0x334d46, fill: 0xcde3c7, sun: 0xffd599, tint: 0xe4dfbd },
  engine: { floor: 0x726058, wall: 0x795d55, ridge: 0xaf8b6e, root: 0x70564b, sap: 0xeeaa65,
    background: 0x3c303d, fill: 0xcabebd, sun: 0xffc082, tint: 0xe9c9ba },
} as const;

export function orchardFloor(room: OrchardChamber, height: SpringScenery['heightAt']): Tile[] {
  const xEdges = [-17, -15, -13, -11, -9, -7, -5, -3, -1.65, 0, 1.65, 3, 5, 6.5, 8, 9.7, 11.4, 13.2, 15, 17];
  const zEdges = [-17, -15, -13, -11, -9, -7.8, -6.5, -5, -3.2, -1.6, 0, 1.6, 3.2, 5, 6.5, 7.8, 9, 11, 13, 15, 17, 19, 21];
  const tiles: Tile[] = [];
  const at = (x: number, z: number) => ({ x, z, y: height(x, z) });
  for (let i = 1; i < zEdges.length; i++) for (let j = 1; j < xEdges.length; j++) {
    const a = xEdges[j - 1], b = xEdges[j], c = zEdges[i - 1], d = zEdges[i];
    const x = (a + b) * .5, z = (c + d) * .5;
    if (room === 'span' && Math.abs(z) < 3.2 && (x < 8 || x > 13.2)) continue;
    if (room === 'span' && Math.abs(z) <= 6.5 && Math.abs(x) < 1.65) continue;
    const main = Math.abs(x + Math.sin(z * .23) * .48) < 2.8;
    const outskirts = Math.abs(x) > 11.1 || z < -12;
    const causeway = room === 'span' && Math.abs(z) < 3.31 && x >= 8 && x <= 13.2;
    const floor = causeway ? 0x688a7d : caveThemes[room].floor;
    const color = shade(floor, (main ? 1.115 : outskirts ? .93 : 1) * (.9 + hash(j, i, 314) * .17));
    tiles.push({ corners: [at(a, c), at(a, d), at(b, d), at(b, c)], color });
  }
  return tiles;
}

function grottoWalls(room: OrchardChamber): PropGroup[] {
  const tint = caveThemes[room];
  const shelves: PropGroup[] = [], backing = shade(tint.wall, .62);
  const fadeBacking = (group: PropGroup) => ({ ...group, roof: true, cutaway: { width: 75, depth: 77, bottom: 11.2 } });
  for (const side of [-1, 1]) {
    shelves.push(fadeBacking(orchardGroup(`wall-root-rock-${side}`, { x: side * 18.87, z: .70 }, [
      craft(side * 18.87, -1.35, .70, 2.51, 12.23, 36.85, backing, 'stone', 'dressed'),
    ], 5.42)));
    for (let i = 0; i < 9; i++) {
      const z = -16 + i * 4.05, q = hash(side, i, 877);
      const x = side * (17.85 + q * .38);
      const h = 5.9 + hash(i, side, 471) * 4.2, w = 3.5 + q * 1.23;
      const y = room === 'span' && Math.abs(z) < 4 ? -1.62 : -.25;
      const blocks = rock(x, y, z, w, h, 5.15 + q * 1.1, tint.wall, i * 13 + side);
      blocks.push(...rock(x + side * .47, y + 3.55, z + 1.57, w * 1.12, h * .75, 3.75, tint.ridge, i + 12));
      if ((i + side) % 3 === 0) {
        const at = { x: side * 15.54, y: 2.94 + q * .92, z: z + .55 };
        const plate = craft(at.x + side * .16, at.y - .18, at.z, .34, .18, .86, p.basalt, 'stone', 'outcrop');
        blocks.push(plate, ...nurseryLantern(at, room === 'graft' ? p.fern : p.pale, .87));
      }
      shelves.push(orchardGroup(`wall-${side}-${i}`, { x, z }, blocks, 3.5));
    }
  }
  for (let i = 0; i < 8; i++) {
    const x = -15.6 + i * 4.47, z = -17.5 - hash(i, 7, 45) * .45;
    shelves.push(orchardGroup(`far-wall-${i}`, { x, z },
      rock(x, -.5, z, 5.51, 7.3 + hash(i, 3, 47) * 3.7, 3.87, tint.ridge, i + 33), 4.1));
  }
  shelves.push(fadeBacking(orchardGroup('wall-rear-root-rock', { x: 0, z: -18.45 },
    [craft(0, -.65, -18.45, 35.5, 12.27, 1.65, backing, 'stone', 'dressed')], 5.8)));
  return shelves;
}

function rootLine(points: readonly Position[], tone: number, width: number, iris: number, seed: number) {
  const boxes: CubeArt[] = [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], n = 1 - (i - 1) / points.length * .62;
    const color = shade(tone, .89 + hash(i, seed, 59) * .20);
    boxes.push(beam(a, b, width * n, width * n * .64, color));
    const drift = width * n * .09 * (seed % 2 ? -1 : 1);
    boxes.push(beam({ x: a.x + drift, y: a.y + width * n * .30, z: a.z + drift },
      { x: b.x + drift, y: b.y + width * n * .30, z: b.z + drift }, width * n * .28, .105, iris, 'timber'));
  }
  return boxes;
}

function rootCrown(room: OrchardChamber): PropGroup[] {
  const tint = caveThemes[room], art: PropGroup[] = [];
  for (let i = 0; i < 4; i++) {
    const side = i % 2 ? 1 : -1, z = i < 2 ? -6.5 : 4.95;
    const y = room === 'graft' ? 10.7 : room === 'span' ? 12.9 : 11.7;
    const width = room === 'graft' ? 2.85 : 1.83;
    const a = { x: side * 17.8, y: 1.65, z: z - side * 1.8 };
    const b = { x: side * 15.3, y: y - 4.4, z: z - .6 };
    const c = { x: side * 11.1, y: y - 1.35, z: z + 1.51 };
    const d = { x: side * 5.96, y, z: z + 3.0 };
    const e = { x: -side * 1.7, y: y + .15, z: z + 5.05 };
    const crown = rootLine([b, c, d, e, { x: -side * 5.7, y: y + .70, z: z + 4.66 }], tint.root, width, tint.sap, i);
    crown.push(...rootLine([c, { x: side * 8.4, y: y - .77, z: z - 2.6 },
      { x: side * 4.2, y: y - 1.29, z: z - 5.7 }], tint.root, width * .48, tint.sap, 36 + i));
    for (let n = 0; n < 4; n++) {
      const f = .17 + n * .23, u = c.x + (d.x - c.x) * f, v = c.z + (d.z - c.z) * f;
      const top = { x: u, y: c.y + (d.y - c.y) * f, z: v };
      const lower = { x: u - side * (.12 + n * .09), y: top.y - .75 - n * .20, z: v + .49 };
      crown.push(beam(top, lower, .12, .12, tint.root), craft(lower.x, lower.y - .09, lower.z,
        .24, .34, .20, room === 'graft' ? p.glow : p.pale, 'lamp', 'outcrop'));
    }
    art.push(orchardGroup(`root-flank-${i}`, { x: a.x, z: a.z }, rootLine([a, b], tint.root, width * 1.2, tint.sap, i), 3.2));
    art.push({ ...orchardGroup(`root-vault-${i}`, { x: d.x * .68, z: z + 2 }, crown, y), roof: true,
      cutaway: { width: 29, depth: 18, bottom: y - 2.3 } });
  }
  return art;
}

function runeGate(room: OrchardChamber): PropGroup {
  const z = -15.65, tint = caveThemes[room];
  const boxes = [craft(0, .02, z + .11, 4.23, 4.9, .35, shade(tint.floor, .50), 'stone', 'dressed')];
  for (const side of [-1, 1]) {
    const x = side * 2.30;
    boxes.push(craft(x, 0, z + .27, 1.41, .52, 1.56, tint.ridge, 'stone', 'dressed'),
      craft(x, .52, z, 1.02, 3.95, 1.07, tint.wall, 'brick', 'dressed'),
      craft(x, 1.35, z + .59, .15, 2.62, .10, tint.sap, 'lamp'));
    for (let y = 1.29; y < 4.47; y += .53) boxes.push(craft(x + side * .31, y, z + .57,
      .36, .125, .16, shade(tint.ridge, .85), 'tile'));
  }
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * .56;
    const y = 4.22 + 1.76 * Math.sqrt(Math.max(0, 1 - (x / 2.90) ** 2));
    boxes.push(craft(x, y, z + .04, .63, .41, .66, i % 2 ? tint.wall : tint.ridge, 'stone', 'dressed'));
  }
  return orchardGroup('far-portal', { x: 0, z }, boxes, 2.6);
}

function wallGardens(room: OrchardChamber) {
  return [-1, 1].flatMap(side => [-11.8, -6.3, 3.75, 9.0, 13.65].map((z, i) => {
    const x = side * (14.35 + hash(side, i, 78) * .93), shadeLift = i % 2 ? .16 : .43;
    const size = room === 'graft' ? 1.25 : .86, boxes = rock(x + side * .60, 0, z, 1.29 * size,
      .55 + shadeLift, 2.08 * size, caveThemes[room].ridge, i + side * 2);
    for (let n = 0; n < 4; n++) boxes.push(...reedClump(x + side * (.58 - n * .12), shadeLift,
      z + (n - 1.5) * .43, size * (.51 + hash(i, n, 47) * .71), i * n + side * 57, room !== 'engine' || n === 2));
    return orchardGroup(`wall-garden-${side}-${i}`, { x, z }, boxes, .8);
  }));
}

function caveFalls(room: OrchardChamber) {
  if (room === 'engine') return [];
  const sides = room === 'span' ? [-1] : [-1, 1];
  return sides.map(side => {
    const x = side * 13.88, z = -12.71, water = room === 'span' ? p.cold : p.glow;
    const boxes: CubeArt[] = [];
    for (let step = 0; step < 5; step++) {
      const top = 6.98 - step * 1.48, toe = 5.52 - step * 1.48, lip = z + (step - 2) * .77;
      const color = caveThemes[room].wall;
      boxes.push(...rock(x + side * (.62 - step * .12), Math.max(-.14, toe - .74), lip - .34,
        2.66 + step * .20, 1.31, 2.05, color, step + side * 5),
        craft(x, top, lip - .22, .58 + step * .10, .057, .78, p.stream, 'water', 'outcrop'),
        craft(x, toe + .055, lip + .18, .55 + step * .10, 1.43, .12, shade(water, .84 + step * .026), 'water', 'dressed'));
      for (let n = 0; n < 4; n++) {
        const q = hash(step, n, 128), y = toe + .18 + q * 1.20;
        boxes.push({ ...craft(x + (n - 1.5) * .133, y, lip + .262, .047, .27 + .35 * q, .047,
          shade(water, .92 + q * .13), 'lamp', 'dressed'), alpha: .48 });
      }
    }
    const at = { x: x - side * .43, z: z + 2.19 };
    boxes.push(craft(at.x, -.038, at.z, 2.62, .084, 2.05, p.stream, 'water', 'outcrop'),
      craft(at.x, -.061, at.z, 3.19, .109, 2.46, p.sand, 'stone', 'outcrop'));
    return orchardGroup(`cave-spring-fall-${side}`, { x, z }, boxes, 2.75);
  });
}

function skylight(room: OrchardChamber) {
  if (room !== 'graft') return [];
  return [-6.1, 6.8].map((x, well) => {
    const z = well === 0 ? -2.7 : -6.8, ledge = 10.0 + well * .44, boxes: CubeArt[] = [];
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      const wx = x + Math.sin(a) * 2.46, wz = z + Math.cos(a) * 2.18;
      const tone = shade(p.sand, .87 + hash(i, 11, 64) * .21);
      boxes.push(craft(wx, ledge + hash(i, 7, 48) * .29, wz, .87, .43, 1.60, tone, 'stone', 'dressed', a + Math.PI / 2),
        craft(wx, ledge + .32, wz, .69, .18, 1.41, p.chalk, 'stone', 'dressed', a + Math.PI / 2));
    }
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      boxes.push({ ...craft(x + Math.sin(a) * .84, .03, z + Math.cos(a) * .68, 2.93, .015, .91,
        0xf0be8c, 'lamp', 'outcrop', a), alpha: .07 });
    }
    return { ...orchardGroup(`graft-skylight-${well}`, { x, z }, boxes, ledge), roof: true,
      cutaway: { width: 19, depth: 23, bottom: 8.4 } };
  });
}

export function orchardCave(room: OrchardChamber) {
  const { background, fill, sun, tint } = caveThemes[room];
  return { art: [...grottoWalls(room), ...rootCrown(room), ...wallGardens(room), ...caveFalls(room), ...skylight(room), runeGate(room)],
    interior: { background, fill, sun, tint },
    shades: [-1, 1].flatMap(side => [-10.75, 5.65].map(z => ({ x: side * 13, z,
      rx: 4.1, rz: 5.9, opacity: .22, height: 2.4, tint: 0x3a323a }))) };
}

export function siltSurface(a: Point, b: Point, y: number, span: boolean): SurfaceArt {
  const vertices: Position[] = [], indices: number[] = [], faceColors: number[] = [];
  for (let i = 0; i < 20; i++) {
    const x = a.x + i * (b.x - a.x) / 20, next = a.x + (i + 1) * (b.x - a.x) / 20, start = vertices.length;
    vertices.push({ x, y, z: a.z }, { x, y, z: b.z }, { x: next, y, z: b.z }, { x: next, y, z: a.z });
    indices.push(start, start + 1, start + 2, start, start + 2, start + 3);
    faceColors.push(shade(span ? p.stream : p.teal, .82 + hash(i, 13, 202) * .30),
      shade(span ? p.stream : p.teal, .81 + hash(i, 14, 202) * .31));
  }
  return { id: `orchard-silt-${a.x}-${a.z}`, vertices, indices, faceColors, finish: 'water', castShadow: false,
    ground: true, sortAt: { x: (a.x + b.x) * .5, y, z: (a.z + b.z) * .5 } };
}
