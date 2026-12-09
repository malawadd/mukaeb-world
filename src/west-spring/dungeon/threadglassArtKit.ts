import { placeBoxes, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Point, Position } from '../../free-roam/sim/types';
import { beam } from './orchardArtKit';

export const threadglassPigment = {
  ink: 0x292633, shale: 0x4d465b, violet: 0x71627d, lavender: 0xa69bb7, plaster: 0xd1b9ab,
  dusk: 0x453d53, stone: 0x807181, copper: 0xb37251, polished: 0xe6a374, chalk: 0xffd9ac,
  felt: 0x535f40, olive: 0x748453, thread: 0xb1b57b, darkAmber: 0x995e34, darkTeal: 0x3d696a,
  amber: 0xffc170, teal: 0x89ead6, white: 0xffebdc, binding: 0x65514c,
};

export function threadglassGroup(id: string, at: Position, boxes: readonly CubeArt[], groundEffect = false): PropGroup {
  return { id: `threadglass-${id}`, ...at, boxes, groundEffect };
}

export function threadglassPlaced(at: Position, boxes: readonly CubeArt[], yaw = 0): CubeArt[] {
  const output: CubeArt[] = [];
  placeBoxes(output, { ...at, yaw }, boxes);
  return output;
}

export function threadglassPoint(at: Point, y = 0): Position {
  return { ...at, y };
}

export function archiveRing(at: Position, radiusX: number, radiusZ: number, color: number, width: number,
  segments = 12, alpha = 1): CubeArt[] {
  const point = (i: number) => ({ x: at.x + Math.sin(i * 2 * Math.PI / segments) * radiusX,
    z: at.z + Math.cos(i * 2 * Math.PI / segments) * radiusZ, y: at.y });
  return Array.from({ length: segments }, (_, i) => ({ ...beam(point(i), point(i + 1), width, .043, color, 'lamp'), alpha }));
}

export function archiveGlyph(at: Position, color: number, form: 'diamond' | 'bars', scale = 1, yaw = 0): CubeArt[] {
  const points = form === 'diamond' ? [{ x: -.39, z: 0 }, { x: 0, z: -.46 }, { x: .39, z: 0 }, { x: 0, z: .46 }] : [];
  const lines = points.map((a, i) => {
    const b = points[(i + 1) % points.length];
    return beam({ x: a.x * scale, z: a.z * scale, y: .022 }, { x: b.x * scale, z: b.z * scale, y: .022 }, .12 * scale, .045, color, 'lamp');
  });
  if (form === 'bars') for (const offset of [-.20, .20]) lines.push(craft(offset * scale, 0, 0, .125 * scale, .047, .84 * scale, color, 'lamp', 'dressed'));
  return threadglassPlaced(at, lines, yaw);
}
