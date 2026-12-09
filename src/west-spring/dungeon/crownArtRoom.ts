import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import type { Tile } from '../../free-roam/renderers/groundArt';
import { craft, pottery, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Point, Position } from '../../free-roam/sim/types';
import { beam } from './orchardArtKit';
import { cornerLantern, crownGroup, crownPigments as p, positioned, shaleShelf } from './crownArtKit';

type Deck = { left: number; right: number; near: number; far: number };
type Floor = (x: number, z: number) => number;

export function crownFloor(bounds: Point, deck: Deck, floor: Floor): Tile[] {
  const edges = (bound: number, width: number, stops: number[]) => [...new Set([
    ...Array.from({ length: Math.floor(bound * 2 / width) + 1 }, (_, i) => -bound + i * width), ...stops, bound,
  ])].sort((a, b) => a - b);
  const xs = edges(bounds.x, 2.04, [deck.left, deck.right]), zs = edges(bounds.z, 1.91, [deck.far, deck.near]);
  const tiles: Tile[] = [];
  for (let i = 1; i < zs.length; i++) for (let j = 1; j < xs.length; j++) {
    const x = (xs[j - 1] + xs[j]) * .5, z = (zs[i - 1] + zs[i]) * .5;
    const under = x > deck.left && x < deck.right && z > deck.far && z < deck.near;
    const dry = Math.abs(x) > 11.38 && Math.abs(x) < 15.62 || z > 8.73;
    const color = shade(under ? p.ink : dry ? p.patina : z < -11 ? p.shadow : p.slate, .89 + hash(i, j, 322) * .23);
    const at = (px: number, pz: number) => ({ x: px, z: pz, y: under ? -1.08 : floor(x, z) });
    tiles.push({ corners: [at(xs[j - 1], zs[i - 1]), at(xs[j - 1], zs[i]), at(xs[j], zs[i]), at(xs[j], zs[i - 1])], color });
  }
  return tiles;
}

function stoneArc(origin: Position, span: number, height: number, finish: number, yaw: number) {
  const pieces: CubeArt[] = [];
  for (const side of [-1, 1]) {
    const x = side * span * .95;
    pieces.push(craft(x, 0, 0, 1.32, .38, 1.36, p.ink, 'stone', 'dressed'),
      craft(x, .37, 0, 1.10, height - .24, 1.09, p.slate, 'brick', 'dressed'),
      craft(x, height + .03, .03, 1.43, .29, 1.27, finish, 'tile', 'dressed'));
    for (let i = 0; i < 4; i++) {
      pieces.push(craft(x, .46 + i * height / 4.2, .53, .84 - i * .06, .16, .22, p.patina, 'brick', 'dressed'));
    }
  }
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * span * .207, y = height + 1.44 * Math.sqrt(1 - (x / span) ** 2);
    const slope = -.43 * x / span;
    pieces.push({ ...craft(x, y, 0, span * .277, .56, 1.10, shade(p.worn, .88 + i % 3 * .064),
      'brick', 'dressed'), riseX: slope },
    { ...craft(x, y - .156, .50, span * .257, .165, .17, finish, 'tile', 'dressed'), riseX: slope });
  }
  return positioned(origin, pieces, yaw);
}

function wallCuts(bounds: Point) {
  const art: PropGroup[] = [];
  for (const side of [-1, 1]) {
    const x = side * (bounds.x + 1.46);
    const base = { x, y: -.43, z: 0 };
    art.push({ ...crownGroup(`basalt-screen-${side}`, base, [craft(x, -.49, 0, 3.43, 11.8,
      bounds.z * 2 + 4.8, p.ink, 'stone', 'dressed')]), cutaway: { width: 78, depth: 72, bottom: 12.1 }, roof: true });
    for (let i = 0; i < 7; i++) {
      const z = -bounds.z + i * 6.03, rise = 8.10 + hash(i, side, 82) * 3.60;
      const at = { x: x + .34 * side, y: -.32, z }, pillar = shaleShelf(at, 4.96, 7.31, rise, side * 31 + i, Math.PI * .5);
      const near = x - 1.53 * side;
      pillar.push(craft(near, 4.23, z, .87, .58, 5.71, p.teal, 'tile', 'dressed'),
        craft(near, 4.83, z, .73, .17, 5.81, p.patina, 'stone', 'dressed'));
      if (i % 2 === 1) pillar.push(...cornerLantern({ x: near - .36 * side, z, y: 2.19 }, i === 3 ? p.frost : p.amber, .88));
      art.push(crownGroup(`shelf-face-${side}-${i}`, { ...at, y: 3.46 }, pillar));
    }
  }
  const rear = { x: 0, y: -.21, z: -bounds.z - 1.5 };
  const mass: CubeArt[] = [craft(0, -.51, rear.z + .10, bounds.x * 2 + 4.13, 12.7, 3.23, p.ink, 'stone', 'dressed')];
  for (let i = 0; i < 9; i++) {
    const x = (i - 4) * 4.30;
    mass.push(...shaleShelf({ x, y: -.29, z: rear.z + .35 }, 5.76, 4.69, 8.94 + hash(i, 29, 42) * 1.91, i + 31));
  }
  art.push(crownGroup('basalt-water-galleries', { ...rear, y: 4.38 }, mass));
  return art;
}

function ledgeShelves(bounds: Point, floor: Floor) {
  const groups: PropGroup[] = [];
  for (const side of [-1, 1]) {
    const x = side * 15.79, boxes: CubeArt[] = [];
    for (let i = 0; i < 6; i++) {
      const z = -13.68 + i * 4.91, y = floor(x, z);
      const span = 3.07 + i % 3 * .18;
      boxes.push(craft(x, y + 3.26, z, 3.13, .36, span, p.shadow, 'brick', 'dressed'),
        craft(x - side * 1.51, y + 3.60, z, .27, .19, span, p.copper, 'tile', 'dressed'),
        craft(x + side * 1.17, y + 1.31, z, .79, 2.18, span, p.slate, 'brick', 'dressed'),
        craft(x - side * .55, y + .19, z, .92, .23, span * .79, p.worn, 'stone', 'dressed'));
      if (i % 2 === 0) for (let k = 0; k < 3; k++) boxes.push(...pottery(x - side * .61, y + 3.64,
        z + (k - 1) * .72, .54 + .076 * (i % 3), k % 2 ? p.bronze : p.teal));
    }
    groups.push(crownGroup(`dry-storage-ledge-${side}`, { x, y: 2.79, z: -6.0 }, boxes));
  }
  for (const z of [-bounds.z + 4.13, 16.10]) {
    const at = { x: 0, y: .03, z }, arch = stoneArc(at, 14.84, z > 0 ? 6.43 : 7.92, p.teal, 0);
    const feet = arch.filter(piece => piece.y + piece.h <= 6.55);
    const crown = arch.filter(piece => piece.y + piece.h > 6.55);
    groups.push(crownGroup(`gallery-arch-path-${z}`, at, feet),
      { ...crownGroup(`gallery-arch-roof-${z}`, { ...at, y: 7.26 }, crown), roof: true,
        cutaway: { width: 54, depth: 46, bottom: 9.13 } });
  }
  return groups;
}

function inletChambers() {
  const chambers: PropGroup[] = [];
  for (const side of [-1, 1]) {
    const at = { x: side * 8.94, y: 0, z: -16.31 };
    const boxes = stoneArc(at, 3.76, 4.87, p.sea, 0);
    boxes.push(craft(at.x, -.14, at.z - .91, 5.98, 5.74, 1.41, p.ink, 'stone', 'dressed'),
      craft(at.x, .75, at.z + .59, 5.88, .19, 1.21, p.patina, 'brick', 'dressed'),
      craft(at.x, 5.88, at.z + .47, .48, .67, .39, p.amber, 'lamp', 'dressed'));
    chambers.push(crownGroup(`main-intake-mouth-${side}`, { ...at, y: 3.17 }, boxes));
  }
  return chambers;
}

function dryGuide(bounds: Point) {
  const groups: PropGroup[] = [];
  for (const side of [-1, 1]) {
    const x = side * 11.59, z = 0;
    const at = { x, y: 0, z }, boxes = [beam({ x, y: .035, z: -bounds.z + 4 }, { x, y: .035, z: 11.81 },
      .18, .051, p.gold, 'tile')];
    for (let i = 0; i < 8; i++) {
      const zz = -13.60 + i * 3.35;
      boxes.push(craft(x + side * .33, .039, zz, .52, .038, .116, i % 2 ? p.lime : p.chalk, 'tile'));
    }
    groups.push(crownGroup(`dry-gallery-inlay-${side}`, at, boxes, true));
  }
  return groups;
}

export function crownRoom(bounds: Point, deck: Deck, floor: Floor) {
  return { tiles: crownFloor(bounds, deck, floor), art: [...wallCuts(bounds), ...ledgeShelves(bounds, floor),
    ...inletChambers(), ...dryGuide(bounds)], interior: { background: 0x4b555d, fill: 0xdfe9e6, sun: 0xffcd97, tint: 0xc8d4d0 } };
}
