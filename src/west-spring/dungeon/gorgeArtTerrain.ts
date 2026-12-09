import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import type { Tile } from '../../free-roam/renderers/groundArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Point, Position } from '../../free-roam/sim/types';
import { fitted, gorgeColors as p, gorgeGroup, stoneFins, tussock } from './gorgeArtKit';
import type { ArtShelf } from './gorgeArtStructures';

export type Ground = (x: number, z: number) => number;

export function gorgeFloor(bounds: Point, ground: Ground): Tile[] {
  const width = 3.75, depth = 3.82, tiles: Tile[] = [];
  for (let z = -bounds.z; z < bounds.z - .01; z += depth) for (let x = -bounds.x; x < bounds.x - .01; x += width) {
    const east = Math.min(bounds.x, x + width), south = Math.min(bounds.z, z + depth);
    const channel = Math.abs(x - Math.sin(z * .07) * 6) < 4.9, shadow = Math.abs(x) > 34;
    const color = shade(channel ? 0xb79575 : shadow ? p.shale : p.sand,
      .91 + hash(Math.floor(x), Math.floor(z), 66) * .15 + (z > 22 ? .045 : 0));
    const corner = (px: number, pz: number) => ({ x: px, y: ground(px, pz), z: pz });
    tiles.push({ corners: [corner(x, z), corner(x, south), corner(east, south), corner(east, z)], color });
  }
  const farX = bounds.x + 42, farZ = bounds.z + 41, low = ground(0, 0) - .24;
  const margins = [[-farX, -farZ, -bounds.x, farZ], [bounds.x, -farZ, farX, farZ],
    [-bounds.x, -farZ, bounds.x, -bounds.z], [-bounds.x, bounds.z, bounds.x, farZ]];
  for (const [west, north, east, south] of margins) tiles.unshift({
    corners: [{ x: west, y: low, z: north }, { x: west, y: low, z: south },
      { x: east, y: low, z: south }, { x: east, y: low, z: north }], color: 0xb08b75,
  });
  return tiles;
}

export function shelfStone(shelf: ArtShelf, ground: Ground): PropGroup[] {
  const { x, y, z, halfWidth, halfDepth, id } = shelf, base = ground(x, z);
  const height = Math.max(.44, y - base), w = halfWidth * 2, d = halfDepth * 2;
  const apron = id === 'practice' || id === 'yard' || id === 'watch', walkway = id === 'yard' || id === 'depot';
  const top = walkway ? 0xd2a77b : id === 'saddle' ? 0xc18569 : id === 'windward' ? 0xd7ba96 : p.cap;
  const bed: CubeArt[] = [craft(x, base - .32, z, w * .67, height - .04, d * .71, p.wall, 'stone', 'outcrop'),
    craft(x, y - Math.min(height, 2.21), z, w * .96, Math.min(height, 1.94), d * .95, p.cut, 'stone', 'dressed'),
    craft(x, y - .243, z, w, .243, d, top, apron ? 'brick' : 'stone')];
  const strata = Math.min(7, Math.max(3, Math.ceil(height / 3.2)));
  for (let i = 0; i < strata; i++) {
    const q = (i + 1) / (strata + 1), lift = base + height * q;
    const breadth = w * (.66 + q * .22), loss = (hash(i, Math.floor(x), 143) - .50) * 1.52;
    bed.push({ ...craft(x + loss, lift, z + loss * .42, breadth, .34 + height * .024, d * (.71 + q * .21),
      shade(i % 2 ? p.wall : p.shale, .90 + q * .21), 'stone', 'outcrop', loss * .14), riseX: loss * .32 });
  }
  if (apron) {
    const slab = id === 'yard' ? 2.38 : 2.80;
    const n = Math.floor((w - 1.2) / slab), m = Math.floor((d - 1.5) / slab);
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const dx = (i - (n - 1) * .5) * slab, dz = (j - (m - 1) * .5) * slab;
      const craftColor = id === 'yard' && Math.abs(dx) < w * .29 && dz < 2.58
        ? (i + j) % 3 ? 0xe1ac64 : 0x617ba3 : (i + j) % 4 ? top : p.cut;
      const tint = shade(craftColor, .85 + hash(i, j, 453) * .28);
      bed.push(craft(x + dx, y + .003, z + dz, slab - .08, .048, slab - .075, tint, 'tile', 'dressed'));
    }
  }
  return [gorgeGroup(`shelf-stone-${id}`, { x: x - halfWidth, y: y - .25, z: z - halfDepth }, bed)];
}

export function distantWalls(bounds: Point, ground: Ground) {
  const art: PropGroup[] = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const at = { x: side * (bounds.x + 9.8), y: ground(0, 0) - 2.29, z: -bounds.z + 11.4 + i * 33.56 };
      const blocks = [craft(at.x, at.y, at.z, 20.94, 12.14 + i * 1.9, 36.17, p.shale, 'stone', 'dressed'),
        craft(at.x, at.y + 11.31, at.z, 21.4, .69, 36.4, p.cap, 'stone', 'dressed')];
      art.push({ ...gorgeGroup(`continuous-wall-foot-${side}-${i}`, { ...at, y: at.y + 7.04 }, blocks),
        cutaway: { width: 93, depth: 35, bottom: 60 } });
    }
    for (let i = 0; i < 9; i++) {
      const x = side * (bounds.x + 5.7 + hash(i, side, 31) * 3.7), z = -bounds.z + 5.2 + i * 14.6;
      const at = { x, z, y: ground(x, z) - 1.6 };
      const h = 27 + hash(i, side, 23) * 24 + (i < 4 ? 6 : 0);
      const hull = stoneFins(at, 14 + hash(i, side, 17) * 4, 17.79, h, i * 39 + side, side * (i % 3 - 1) * .155);
      art.push({ ...gorgeGroup(`canyon-wall-${side}-${i}`, { ...at, y: at.y + h * .47 }, hull),
        cutaway: { width: 84, depth: 25, bottom: 55 } });
    }
  }
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 26, z = -bounds.z - 8.1;
    const at = { x, z, y: ground(x, z) - 2.67 };
    art.push(gorgeGroup(`rear-continuous-cliff-${i}`, at, [craft(x, at.y, z, 30.2, 16.3 + (i % 2) * 5.96,
      10.4, p.wall, 'stone', 'dressed'), craft(x, at.y + 12.34, z + .38, 30.7, .87, 10.7, p.cut, 'stone', 'dressed')]));
  }
  for (let i = 0; i < 8; i++) {
    const x = (i - 3.5) * 14.2, z = -bounds.z - 6.26 - (i % 2) * 7.0;
    const height = 28.98 + hash(i, 11, 13) * 23.4;
    const at = { x, z, y: ground(x, z) };
    const bluff = stoneFins(at, 18.68, 15.74, height, 72 + i, Math.PI * .07 * (i % 3 - 1));
    art.push(gorgeGroup(`horizon-strata-${i}`, { ...at, y: at.y + height * .48 }, bluff));
  }
  return art;
}

export function screePockets(bounds: Point, ground: Ground) {
  const groups: PropGroup[] = [];
  for (const side of [-1, 1]) for (let i = 0; i < 10; i++) {
    const x = side * (bounds.x - 3.7 - hash(i, side, 315) * 10.25);
    const z = -bounds.z + 8 + i * 11.33;
    const at = { x, z, y: ground(x, z) }, boxes: CubeArt[] = [];
    for (let k = 0; k < 5; k++) {
      const xx = x - side * hash(i, k, 52) * 5.85, zz = z + hash(i, k, 82) * 4.9;
      const place = { x: xx, z: zz, y: ground(xx, zz) };
      if (k % 2 === 0) boxes.push(...tussock(place, 1.11 + hash(k, i, 69) * .63, i * 29 + k));
      else boxes.push(craft(xx, place.y -.11, zz, 1.6, .44 + hash(k, i, 22) * .58, .94,
        shade(p.shale, .86 + hash(i, k, 33) * .23), 'stone', 'outcrop', k * .8));
    }
    groups.push(gorgeGroup(`scree-${side}-${i}`, at, boxes));
  }
  return groups;
}

export function stripeLane(at: Position, width: number, length: number, yaw: number, tint: number) {
  const boxes = [-1, 1].flatMap(side => [craft(side * width * .5, .066, 0, .10, .04, length, tint, 'tile', 'dressed'),
    craft(side * width * .31, .067, -length * .48, width * .27, .049, .12, p.linen, 'tile', 'dressed')]);
  return gorgeGroup(`lane-${at.x}-${at.z}`, at, fitted(at, boxes, yaw), true);
}
