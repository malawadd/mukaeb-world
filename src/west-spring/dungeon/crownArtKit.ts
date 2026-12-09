import { hash, placeBoxes, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Point, Position } from '../../free-roam/sim/types';
import { beam } from './orchardArtKit';

export const crownPigments = {
  ink: 0x323c47, shadow: 0x424451, slate: 0x565e67, worn: 0x737773, patina: 0x948c79, pale: 0xc5b597,
  bronze: 0x9c7451, copper: 0xbd8355, gold: 0xe1b574, timber: 0x705349, clay: 0x987268,
  grout: 0x353f49, teal: 0x326e73, sea: 0x579fa3, jade: 0x8dcebb, frost: 0xb4efdc,
  blue: 0x6eadd2, violet: 0x8585aa, lime: 0xc0d288, chalk: 0xf2d5ab, amber: 0xffcb78, peril: 0xee8261,
};

export function crownGroup(id: string, at: Position, boxes: readonly CubeArt[], groundEffect = false): PropGroup {
  return { id: `crown-${id}`, ...at, boxes, groundEffect };
}

export function positioned(at: Position, boxes: readonly CubeArt[], yaw = 0): CubeArt[] {
  const result: CubeArt[] = [];
  placeBoxes(result, { ...at, yaw }, boxes);
  return result;
}

export function markerDiamond(at: Position, radius: number, tint: number, width = .099) {
  const points = [{ x: -radius, z: 0 }, { x: 0, z: -radius }, { x: radius, z: 0 }, { x: 0, z: radius }];
  return points.map((point, index) => {
    const next = points[(index + 1) % 4];
    return beam({ x: at.x + point.x, y: at.y + .041, z: at.z + point.z },
      { x: at.x + next.x, y: at.y + .041, z: at.z + next.z }, width, .038, tint, 'lamp');
  });
}

export function arrowStroke(at: Position, yaw: number, size: number, tint: number, width = .093) {
  const arrows = [-1, 1].map(side => beam({ x: side * size * .50, y: .043, z: -size * .24 },
    { x: 0, y: .043, z: size * .49 }, width, .044, tint, 'lamp'));
  return positioned(at, arrows, yaw);
}

export function shaleShelf(at: Position, w: number, d: number, h: number, seed: number, yaw = 0) {
  const boxes: CubeArt[] = [];
  const floors = Math.max(4, Math.floor(h * .76)), step = h / floors;
  for (let i = 0; i < floors; i++) {
    const t = i / floors, shift = hash(i, seed, 41) - .5, scale = 1 - t * .30;
    const sw = w * scale * (.94 + shift * .205), sd = d * (.91 + hash(seed, i, 52) * .15), x = shift * w * .17;
    const pigment = i % 3 === 0 ? crownPigments.ink : i % 4 === 3 ? crownPigments.worn : crownPigments.slate;
    boxes.push({ ...craft(x, i * step, shift * d * .16, sw, step + .081, sd,
      shade(pigment, .88 + hash(seed, i, 52) * .17), 'stone', 'outcrop', shift * .178), riseX: shift * .25 });
    if (i % 2 === 1) boxes.push(craft(x, i * step + step * .83, shift * d * .16, sw * 1.04, .14,
      sd * 1.03, shade(crownPigments.patina, .81 + hash(i, seed, 63) * .17), 'stone', 'dressed', shift * .178));
  }
  return positioned(at, boxes, yaw);
}

export function cornerLantern(point: Position, color: number, size: number) {
  const h = size, p = crownPigments;
  return positioned(point, [craft(0, 0, 0, .71 * h, .13 * h, .63 * h, p.ink, 'stone', 'dressed'),
    craft(0, .12 * h, 0, .17 * h, 1.01 * h, .18 * h, p.timber, 'timber', 'dressed'),
    craft(0, 1.13 * h, 0, .64 * h, .17 * h, .58 * h, p.bronze, 'tile', 'dressed'),
    craft(0, 1.29 * h, 0, .48 * h, .47 * h, .46 * h, color, 'lamp', 'dressed'),
    craft(0, 1.73 * h, 0, .60 * h, .13 * h, .58 * h, p.ink, 'tile', 'dressed')]);
}
