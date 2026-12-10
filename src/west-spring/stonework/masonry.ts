import { box, finish, hash, shade, type CubeArt, type Finish, type Silhouette } from '../../free-roam/renderers/cubeArt';
import type { PropGroup } from '../../free-roam/renderers/storybookKit';

export type { PropGroup };
export type GroundHeight = (x: number, z: number) => number;
export type MasonrySolid = {
  id: string;
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
  color: number;
  kind: 'building' | 'wall' | 'roof';
};

export type Architecture = { art: readonly PropGroup[]; solids: readonly MasonrySolid[] };

export const pigment = {
  ash: 0xa57450,
  body: 0xd6a36d,
  cap: 0xf0c795,
  dark: 0x7a5b38,
  glaze: 0x126484,
  jade: 0x15a8a5,
  pale: 0xe8bd88,
  plank: 0x865837,
  reed: 0x6d8840,
};

export function piece(x: number, y: number, z: number, w: number, h: number, d: number, color: number,
  surface: Finish, shape?: Silhouette, yaw?: number): CubeArt {
  return finish(box(x, y, z, w, h, d, color, yaw), surface, shape);
}

export function solid(id: string, b: CubeArt, kind: MasonrySolid['kind'] = 'wall'): MasonrySolid {
  const { x, y, z, w, h, d, color } = b;
  return { id: `spring-${id}`, kind, x, y, z, w, h, d, color };
}

type Axis = 'x' | 'z';
type Span = { x: number; z: number; axis: Axis; width: number; depth: number };
type Arch = Span & { id: string; spring: number; rise: number; top: number; stones: number; pointed?: boolean };

function along(span: Span, offset = 0, setback = 0) {
  return span.axis === 'x' ? { x: span.x + offset, z: span.z + setback }
    : { x: span.x + setback, z: span.z + offset };
}

export function course(span: Span, y: number, offset: number, length: number, height: number,
  depth: number, color: number, finish: Finish, rise = 0, setback = 0): CubeArt {
  const { x, z } = along(span, offset, setback);
  const across = span.axis === 'x';
  const block = piece(x, y, z, across ? length : depth, height, across ? depth : length, color, finish);
  return rise ? { ...block, [across ? 'riseX' : 'riseZ']: rise } : block;
}

export function archedOpening(arch: Arch): Architecture {
  const { x, z, id, width, depth, spring, rise, top, stones, axis } = arch;
  const step = width / stones;
  const underside = (at: number) => {
    const edge = Math.abs(at * 2 - 1);
    const oval = Math.sqrt(Math.max(0, 1 - edge ** 2));
    const profile = arch.pointed ? .28 * oval + .72 * Math.sqrt(Math.max(0, 1 - edge)) : oval;
    return spring + rise * profile;
  };
  const boxes: CubeArt[] = [], solids: MasonrySolid[] = [];
  for (let index = 0; index < stones; index++) {
    const from = underside(index / stones), to = underside((index + 1) / stones);
    const mid = (from + to) / 2;
    const offset = (index + .5) * step - width / 2;
    const edge = index === Math.floor(stones / 2) ? pigment.cap
      : shade(pigment.pale, .95 + Math.floor(hash(index, 344) * 6) * .02);
    const slope = to - from, delta = Math.abs(slope);
    const depthOfBand = .34 + delta * .09;
    const bodyY = mid + depthOfBand - .08;
    const filler = top - delta - .035;
    boxes.push(course(arch, mid - .016, offset, step + .016, depthOfBand, depth + .13, edge, 'stone', to - from),
      course(arch, bodyY, offset, step + .021, top - delta / 2 - bodyY, depth, pigment.body, 'brick', slope),
      course(arch, filler, offset, step + .024, top - filler, depth - .018, pigment.body, 'brick'));
    solids.push(solid(`${id}-arch-${index}`, course(arch, Math.min(from, to), offset, step, top - Math.min(from, to),
      depth, pigment.body, 'brick')));
  }
  boxes.push(course(arch, top - .112, 0, width + .07, .112, depth + .10, pigment.ash, 'brick'));
  return {
    art: [{ id: `spring-${id}-arch`, x, y: spring, z, boxes,
      cutaway: { width: axis === 'x' ? width : depth, depth: axis === 'x' ? depth : width, bottom: spring } }],
    solids,
  };
}

export function pier(id: string, x: number, z: number, ground: GroundHeight, crest: number, w: number, d: number): Architecture {
  const floor = Math.min(ground(x - w / 2, z - d / 2), ground(x + w / 2, z + d / 2), ground(x, z)) - .17;
  const body = piece(x, floor, z, w, crest - floor, d, pigment.body, 'brick');
  const cap = piece(x, crest - .19, z, w + .20, .19, d + .21, pigment.cap, 'stone', 'dressed');
  const boxes: CubeArt[] = [body, cap,
    piece(x, floor + .22, z, w + .13, .32, d + .16, pigment.ash, 'stone', 'dressed'),
    piece(x, floor + .54, z, w + .13, .11, d + .16, pigment.cap, 'stone', 'dressed'),
    piece(x, crest - .36, z, w + .1, .15, d + .12, pigment.pale, 'stone')];
  return { art: [{ id: `spring-${id}`, x, y: floor, z, boxes }], solids: [solid(id, body)] };
}
