import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, pottery, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Position } from '../../free-roam/sim/types';
import { beam } from './orchardArtKit';
import { arrow, diamond, fitted, gorgeColors as p, gorgeGroup, laid } from './gorgeArtKit';

export type ArtShelf = Position & { halfWidth: number; halfDepth: number; id: string };

const placeColor = (id: string) => id === 'saddle' ? p.saffron : id === 'recovery' ? p.amber :
  id === 'notch' ? p.linen : id === 'yard' ? p.reed : p.jade;

function shelfInlay(shelf: ArtShelf, main: number) {
  const { halfWidth: w, halfDepth: d } = shelf, lines: CubeArt[] = [];
  for (const side of [-1, 1]) {
    const x = side * (w - .70);
    lines.push(laid({ x, z: -d + .52 }, { x, z: d - .52 }, .066, .14, main));
    for (let k = 0; k < 3; k++) {
      lines.push(laid({ x: x - .46, z: (k - 1) * d * .58 }, { x: x + .43, z: (k - 1) * d * .58 }, .075, .149, p.linen));
    }
  }
  return fitted(shelf, lines);
}

export function shelfSafety(shelf: ArtShelf, heading: number) {
  if (shelf.id === 'yard') return [];
  const tint = placeColor(shelf.id);
  const margin = Math.min(shelf.halfWidth, shelf.halfDepth), set = [
    ...shelfInlay(shelf, tint), ...diamond(shelf, Math.min(2.6, margin * .47), tint, .16),
    ...arrow(shelf, Math.min(2.2, margin * .43), p.linen, heading, .20),
  ];
  return [gorgeGroup(`landing-inlay-${shelf.id}`, shelf, set, true)];
}

function weavePanel(vary: number, z: number, width: number, high: number, kind: number) {
  const dark = kind === 0 ? p.teal : kind === 1 ? p.saffron : p.reed;
  const pieces = [craft(vary, high, z, width, .102, .492, dark, 'cloth', 'dressed'),
    craft(vary, high + .082, z + .196, width, .042, .092, p.linen, 'cloth', 'dressed')];
  for (const v of [-1, 1]) {
    pieces.push(craft(vary + v * width * .37, high + .084, z, .063, .042, .415, p.linen, 'cloth', 'dressed'));
  }
  return pieces;
}

export function shadeRig(id: string, at: Position, scale: number, yaw: number, kind = 0) {
  const width = 2.0 * scale, depth = 1.12 * scale, high = 2.71 * scale, art: CubeArt[] = [];
  for (const side of [-1, 1]) for (const edge of [-1, 1]) {
    const x = side * width, z = edge * depth;
    art.push(craft(x, 0, z, .48, .19, .45, p.shadow, 'stone', 'dressed'),
      craft(x, .17, z, .17 * scale, high + edge * .29 - .16, .193 * scale, p.timber, 'timber', 'dressed'),
      craft(x, high + edge * .29 - .20, z, .25 * scale, .23, .29 * scale, p.brass, 'timber', 'dressed'));
    art.push(beam({ x, y: high + edge * .29 - .70, z }, { x: x - side * .75, y: high + edge * .29, z }, .105,
      .115, p.timber));
  }
  for (const x of [-width, width]) art.push(beam({ x, y: high - .27, z: -depth },
    { x, y: high + .31, z: depth }, .21, .16, p.teal));
  for (let i = 0; i < 7; i++) {
    const ratio = i / 6;
    art.push(...weavePanel(0, depth * (ratio * 2 - 1), width * 2.11, high + (ratio - .5) * .58, i % 3 ? kind : 2));
  }
  const crates = [-1, 1].flatMap(sign => [craft(sign * 1.38 * scale, .02, .61 * scale, .75, .62, .63,
    p.timber, 'timber', 'dressed'), craft(sign * 1.38 * scale, .63, .61 * scale, .81, .13, .66, p.reed, 'timber', 'dressed')]);
  art.push(...crates, ...pottery(.65, 0, -.69 * scale, .63, p.teal), ...pottery(1.35 * scale, 0, -.46 * scale, .53, p.reed));
  const atHeight = { ...at, y: at.y + high * .52 };
  return gorgeGroup(`awning-${id}`, atHeight, fitted(at, art, yaw));
}

export function kiteRack(id: string, at: Position, tint: number, yaw: number, load = 3) {
  const boxes: CubeArt[] = [];
  for (const side of [-1, 1]) {
    boxes.push(craft(side * 1.53, 0, 0, .57, .20, 1.18, p.shadow, 'stone', 'dressed'),
      craft(side * 1.45, .17, 0, .18, 2.47, .19, p.timber, 'timber', 'dressed'),
      beam({ x: side * 1.45, y: 1.62, z: .02 }, { x: side * .64, y: 2.39, z: .02 }, .105, .12, p.brass));
  }
  boxes.push(craft(0, 2.37, 0, 3.21, .14, .21, p.teal, 'timber', 'dressed'));
  for (let i = 0; i < load; i++) {
    const x = (i - (load - 1) / 2) * .83, y = 1.29 - (i % 2) * .17;
    boxes.push({ ...craft(x, y, .09, .605, .62, .094, i % 2 ? p.linen : tint, 'cloth', 'dressed'), riseX: -.38 },
      craft(x, y + .35, .15, .046, .71, .071, p.timber, 'timber', 'dressed'),
      craft(x, y - .32, .11, .043, .44, .051, p.brass, 'cloth', 'dressed'));
  }
  return gorgeGroup(`kite-rack-${id}`, { ...at, y: at.y + 1.41 }, fitted(at, boxes, yaw));
}

export function beacon(id: string, at: Position, tint: number, scale = 1) {
  const h = 1.87 * scale, boxes = [craft(0, 0, 0, .62, .17, .68, p.shadow, 'stone', 'dressed'),
    craft(0, .17, 0, .23 * scale, h, .28 * scale, p.timber, 'timber', 'dressed'),
    craft(0, h + .11, 0, .79 * scale, .18, .62 * scale, p.reed, 'timber', 'dressed'),
    craft(0, h + .31, 0, .56 * scale, .34 * scale, .47 * scale, tint, 'lamp', 'dressed'),
    craft(0, h + .31 + .34 * scale, 0, .75 * scale, .131, .64 * scale, p.night, 'tile', 'dressed')];
  return gorgeGroup(`beacon-${id}`, { ...at, y: at.y + h }, fitted(at, boxes));
}

export function retainingBand(shelf: ArtShelf) {
  const { halfWidth: w, halfDepth: d } = shelf, boxes: CubeArt[] = [];
  if (shelf.id === 'recovery') return [];
  for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
    const z = (i - 1.5) * d * .51, noise = hash(i, Math.sign(shelf.x) + side, 49);
    boxes.push(craft(side * (w - .06), -.63, z, .32, .57, d * .50,
      shade(p.cap, .77 + noise * .28), 'brick', 'dressed'));
    if (!(i % 2)) boxes.push(craft(side * (w - .08), -.70, z - .33, .57, .16, d * .38, p.saffron, 'tile', 'dressed'));
  }
  return [gorgeGroup(`stone-course-${shelf.id}`, shelf, fitted(shelf, boxes))];
}
