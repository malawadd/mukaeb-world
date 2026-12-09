import { hash, placeBoxes, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Point, Position } from '../../free-roam/sim/types';
import { beam } from './orchardArtKit';

export const mothglassPalette = {
  basalt: 0x39343e, mortar: 0x68515a, redstone: 0x9f584a, rust: 0xc17459, clay: 0xd58d6b,
  sand: 0xe2a880, limestone: 0xe9c098, chalk: 0xffe3b9, copper: 0xa66b59, bronze: 0x784b49,
  gold: 0xefb575, ink: 0x274353, slate: 0x45667d, storm: 0x486f91, blue: 0x638fc0,
  glaze: 0x7eb5da, sky: 0x9bd7eb, ice: 0xcaf4f5, pearl: 0xfff0d6,
  mauve: 0xa89abf, rose: 0xe6a8ba, amber: 0xffbf69, amberPale: 0xffe0a1,
  soil: 0x594149, olive: 0x52634d, leaf: 0x709a70, spring: 0x9ade97, minted: 0xc6f5b7,
};

export function mothglassAt(point: Point, y = 0): Position {
  return { x: point.x, y, z: point.z };
}

export function mothglassGroup(id: string, at: Point, boxes: readonly CubeArt[], y = 0, groundEffect = false): PropGroup {
  return { id: `mothglass-${id}`, x: at.x, y, z: at.z, boxes, groundEffect };
}

export function mothglassPlaced(at: Position, parts: readonly CubeArt[], yaw = 0) {
  const world: CubeArt[] = [];
  placeBoxes(world, { ...at, yaw }, parts);
  return world;
}

export function mossTiles(x: number, z: number, seed: number, tint: number): CubeArt[] {
  return Array.from({ length: 5 }, (_, i) => {
    const u = hash(seed, i, 73), v = hash(i, seed, 93);
    return craft(x + (u - .5) * .55, .035, z + (v - .5) * .51, .20 + u * .16, .026, .13 + v * .19,
      shade(tint, .74 + hash(seed, i, 41) * .33), 'tile', 'outcrop', u * Math.PI * 1.7);
  });
}

export function glassLamp(x: number, y: number, z: number, size: number, tint: number, frame: number) {
  const p = mothglassPalette;
  const parts = [craft(0, 0, 0, .84, .15, .79, frame, 'tile', 'dressed'),
    craft(0, .12, 0, .65, .48, .59, tint, 'lamp', 'dressed'),
    craft(0, .59, 0, .82, .13, .75, frame, 'tile', 'dressed'),
    craft(0, .72, 0, .49, .12, .46, shade(frame, 1.09), 'tile', 'outcrop'),
    craft(0, .84, 0, .16, .13, .15, p.gold, 'tile', 'dressed')];
  for (const side of [-1, 1]) for (const end of [-1, 1]) {
    parts.push(craft(side * .31, .12, end * .27, .074, .49, .074, frame, 'timber', 'dressed'));
  }
  return mothglassPlaced({ x, y, z }, parts.map(part => ({ ...part, x: part.x * size, y: part.y * size,
    z: part.z * size, w: part.w * size, h: part.h * size, d: part.d * size })));
}

export function glassRail(from: Point, to: Point, tint: number) {
  const p = mothglassPalette;
  const a = mothglassAt(from, .07), b = mothglassAt(to, .07);
  const dx = to.x - from.x, dz = to.z - from.z, distance = Math.hypot(dx, dz);
  const boxes = [beam(a, b, .42, .094, p.mortar, 'brick'), beam(mothglassAt(from, .123), mothglassAt(to, .123),
    .19, .035, shade(tint, .64), 'tile')];
  const ties = Math.max(2, Math.floor(distance / 1.15));
  for (let i = 0; i <= ties; i++) {
    const fraction = i / ties;
    boxes.push(craft(from.x + dx * fraction, .10, from.z + dz * fraction, .52, .045, .075, p.copper,
      'tile', 'dressed', Math.atan2(dx, dz)));
  }
  return boxes;
}

export function glassDiamond(at: Point, y: number, size: number, tint: number) {
  return craft(at.x, y, at.z, size, .045, size, tint, 'lamp', 'dressed', Math.PI / 4);
}
