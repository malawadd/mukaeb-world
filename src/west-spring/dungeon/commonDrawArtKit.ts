import { placeBoxes, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Point, Position } from '../../free-roam/sim/types';
import { beam } from './orchardArtKit';

export const drawPigment = {
  soot: 0x3a4750, grout: 0x627478, gravel: 0x7c8b88, limestone: 0xc5b694, chalk: 0xffedc5, pale: 0xe3c99b,
  ochre: 0xad855b, amber: 0xffc565, bronze: 0x9b664a, copper: 0xc98756, brass: 0xeacd83,
  jasper: 0xab665b, red: 0xd37d62, slate: 0x597580, ink: 0x315369, cerulean: 0x388fbc,
  aquamarine: 0x4abbb1, teal: 0x417c78, pool: 0x357879, glint: 0xbdf5e3, sky: 0x87bfda,
  olive: 0x698054, sage: 0x9ab582, leaf: 0xb4cd79, earth: 0x8a5e4b,
};

export function commonGroup(id: string, at: Position, boxes: readonly CubeArt[], groundEffect = false): PropGroup {
  return { id: `common-draw-${id}`, ...at, boxes, groundEffect };
}

export function commonPlaced(at: Position, boxes: readonly CubeArt[], yaw = 0) {
  const result: CubeArt[] = [];
  placeBoxes(result, { ...at, yaw }, boxes);
  return result;
}

export const commonAt = (point: Point, y = 0): Position => ({ ...point, y });

export function drawArrow(at: Position, heading: number, scale: number, tint: number) {
  const head = { x: 0, z: .58 * scale, y: .03 };
  return commonPlaced(at, [-1, 1].map(side => beam({ x: side * .46 * scale, z: -.12 * scale, y: .03 }, head,
    .135 * scale, .042, tint, 'lamp')), heading);
}

export function drawGroundRing(at: Position, radiusX: number, radiusZ: number, tone: number, line = .105, opacity = 1) {
  const pin = (i: number) => ({ x: at.x + Math.sin(i * Math.PI / 8) * radiusX,
    z: at.z + Math.cos(i * Math.PI / 8) * radiusZ, y: at.y });
  return Array.from({ length: 16 }, (_, i) => ({ ...beam(pin(i), pin(i + 1), line, .045, tone, 'lamp'), alpha: opacity }));
}

export function drawGear(center: Position, radius: number, phase: number, tone: number, bright: number, teeth = 12): CubeArt[] {
  const parts: CubeArt[] = [];
  const tip = (angle: number, r: number, depth = 0) => ({ x: center.x + Math.sin(angle) * r,
    y: center.y + Math.cos(angle) * r, z: center.z + depth });
  for (let i = 0; i < teeth; i++) {
    const bearing = phase + i * Math.PI * 2 / teeth, next = bearing + Math.PI * 2 / teeth;
    const rib = tip(bearing, radius * 1.045);
    parts.push(beam(tip(bearing, radius * .88), tip(next, radius * .88), radius * .182, radius * .198, shade(tone, i % 2 ? .89 : 1.13), 'tile'),
      { ...craft(rib.x, rib.y - radius * .081, rib.z, radius * .24, radius * .162, radius * .19, tone, 'tile', 'dressed'), riseX: Math.cos(bearing) * radius * .114 });
    if (i % 2 === 0) parts.push(beam({ ...center, z: center.z + .025 }, tip(bearing, radius * .79, .047),
      radius * .090, radius * .104, bright, 'tile'));
  }
  parts.push(craft(center.x, center.y - radius * .165, center.z, radius * .40, radius * .33, radius * .28, drawPigment.soot, 'tile', 'dressed'),
    craft(center.x, center.y - radius * .088, center.z + radius * .21, radius * .211, radius * .174, radius * .15,
      bright, 'lamp', 'dressed'));
  return parts;
}

export function drawLumen(at: Position, tint: number, scale = 1) {
  const p = drawPigment;
  return commonPlaced(at, [craft(0, -.02, 0, .57 * scale, .147 * scale, .51 * scale, p.soot, 'stone', 'dressed'),
    craft(0, .126 * scale, 0, .39 * scale, .58 * scale, .37 * scale, tint, 'lamp', 'dressed'),
    craft(0, .706 * scale, 0, .572 * scale, .136 * scale, .56 * scale, p.copper, 'tile', 'dressed'),
    ...[-1, 1].flatMap(side => [-1, 1].map(end => craft(side * .233 * scale, .124 * scale, end * .219 * scale,
      .067 * scale, .593 * scale, .067 * scale, p.bronze, 'tile', 'dressed')))]);
}
