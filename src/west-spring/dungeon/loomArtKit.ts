import { placeBoxes, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Point } from '../../free-roam/sim/types';
import { beamAt, chevron } from './orchardArtKit';

export const loomColors = {
  rock: 0xaa775f, clay: 0xbb8164, brick: 0x996652, grout: 0x886d67, chalk: 0xe6caa0, cream: 0xf3e1bf,
  umber: 0x71524b, plaster: 0xdcb899, ink: 0x3f4848, timber: 0x79513e, teak: 0xa2704b,
  brass: 0xcb9c58, copper: 0xac6346, blackGlaze: 0x3b595c, mint: 0x91c5a6, celadon: 0x618d7f,
  cobalt: 0x355faa, sky: 0x87d5fb, honey: 0xd99b43, amber: 0xffda86, rose: 0xd08879,
  lens: 0xadcbbb, white: 0xfff5cb, rust: 0xb56760,
};

export const floor = () => 0;

export function loomGroup(id: string, at: Point, boxes: readonly CubeArt[], y = 0, groundEffect = false): PropGroup {
  return { id: `loom-${id}`, ...at, y, boxes, groundEffect };
}

export function localParts(at: Point, boxes: readonly CubeArt[], yaw = 0): CubeArt[] {
  const placed: CubeArt[] = [];
  placeBoxes(placed, { x: at.x, y: 0, z: at.z, yaw }, boxes);
  return placed;
}

export function diamond(at: Point, color: number, size: number, width = .071) {
  const corners = [{ x: at.x - size, z: at.z }, { x: at.x, z: at.z + size },
    { x: at.x + size, z: at.z }, { x: at.x, z: at.z - size }];
  return corners.map((part, index) => beamAt(part, corners[(index + 1) % corners.length], floor, width, color, 'tile', .034));
}

export function floorMark(id: string, at: Point, color: number, size: number, heading = 0) {
  return loomGroup(`mark-${id}`, at, [...diamond(at, color, size),
    ...chevron(at, heading, floor, color, size * .86)], 0, true);
}

export function enamelPlaque(at: Point, tint: number, yaw = 0, y = 2.5, scale = 1) {
  return localParts(at, [
    craft(0, y, 0, .92 * scale, .73 * scale, .12, loomColors.ink, 'tile', 'dressed'),
    craft(0, y + .08 * scale, .073, .73 * scale, .57 * scale, .055, tint, 'tile', 'dressed'),
    craft(0, y + .16 * scale, .111, .245 * scale, .24 * scale, .039, loomColors.cream, 'tile', 'dressed'),
    ...[-1, 1].map(sign => craft(sign * .26 * scale, y + .33 * scale, .119, .106 * scale,
      .10 * scale, .04, loomColors.cream, 'tile', 'dressed')),
  ], yaw);
}
