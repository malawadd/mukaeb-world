import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import type { Tile } from '../../free-roam/renderers/groundArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Point, Position } from '../../free-roam/sim/types';
import type { SpringScenery } from '../rendererTypes';
import { archedOpening } from '../stonework/masonry';
import { beam, rock } from './orchardArtKit';
import { hollowGateBlocked, hollowLayout as layout, hollowSides } from './hollowLayout';

export const hollowStone = 0x6c636f, hollowFloor = 0x766970, hollowBrass = 0xc09a6c;
export const hollowTints = { west: 0x7dbdb4, east: 0xd9ad84 } as const;
export const hollowViolet = 0x8d6da8, hollowShade = 0x302f47, pale = 0xe1d8b2;
export const hollowGroup = (id: string, at: Position, boxes: readonly CubeArt[], groundEffect = false): PropGroup =>
  ({ id: `hollow-${id}`, ...at, boxes, groundEffect });
const base = (at: Point): Position => ({ ...at, y: 0 });

function flooring(): Tile[] {
  const tiles: Tile[] = [];
  for (let z = -20; z < 16; z += 2) for (let x = -13; x < 13; x += 2) {
    const center = Math.abs(x + 1) < 8.2;
    const color = shade(center ? z < 2 ? hollowStone : hollowFloor : 0x57535e, .85 + hash(x + 20, z + 30, 8) * .31);
    tiles.push({ corners: [{ x, z, y: 0 }, { x, z: z + 2, y: 0 }, { x: x + 2, z: z + 2, y: 0 }, { x: x + 2, z, y: 0 }], color });
  }
  return tiles;
}

function caveRim() {
  const banks: PropGroup[] = [];
  for (const side of [-1, 1]) for (let i = 0; i < 8; i++) {
    const x = side * (13.48 + .25 * hash(i, side + 3, 19)), z = -17.5 + i * 4.35;
    const h = 5.1 + 2.6 * hash(i, side + 7, 11);
    const pieces = rock(x, -.22, z, 2.65 + .92 * hash(i, 8, 31), h, 5.9, hollowStone, i + 10 * (side + 2));
    pieces.push(craft(x - side * .64, h * .48, z, .33, .13, 3.41, shade(hollowViolet, .84), 'stone', 'outcrop'));
    pieces.push(craft(x - side * .78, h * .32, z - .46, .25, .15, 2.96, 0x667d86, 'stone', 'outcrop'),
      craft(x - side * .63, h * .67, z + .8, .28, .21, 3.03, 0x8b716d, 'stone', 'outcrop'));
    banks.push(hollowGroup(`cave-wall-${side}-${i}`, { x, z, y: h * .5 }, pieces));
  }
  const far = [{ x: -8.4, z: -20 }, { x: 0, z: -21.45 }, { x: 8.4, z: -20 }].map((at, i) =>
    hollowGroup(`roost-rock-${i}`, { ...at, y: 3 }, rock(at.x, -.1, at.z, 9.2, 7.8 - i * .48, 2.91, hollowStone, i + 22)));
  return [...banks, ...far];
}

function gateStone() {
  const z = layout.wall.z;
  const spans = [{ x: -10.65, w: 4.7 }, { x: 0, w: 8.08 }, { x: 10.65, w: 4.7 }];
  return spans.map(({ x, w }, i) => {
    const boxes: CubeArt[] = [];
    for (let row = 0; row < 6; row++) {
      const width = w / 5;
      for (let n = 0; n < 5; n++) boxes.push(craft(x + (n - 2) * width, row * .62, z + .027 * (row % 3), width - .027,
        .607, .68 + .045 * (row % 2), shade(hollowStone, .87 + hash(i + row, n, 51) * .22), 'brick', 'dressed'));
    }
    boxes.push(craft(x, 3.74, z, w + .19, .20, .95, hollowViolet, 'tile', 'dressed'));
    return hollowGroup(`divider-${i}`, { x, z, y: 2 }, boxes);
  });
}

function alcoveLights() {
  const sites = [{ x: -11.1, z: 8.4, direction: 1 }, { x: 11.1, z: 8.4, direction: -1 },
    { x: 0, z: 2.52, direction: 1 }, { x: -11.2, z: -12, direction: 1 }, { x: 11.2, z: -12, direction: -1 }];
  return sites.map(({ x, z, direction }, i) => {
    const tip = x + direction * .62;
    return hollowGroup(`lantern-${i}`, { x, z, y: 3.1 }, [
      craft(x, 2.78, z, .21, .72, .24, 0x694c47, 'timber', 'dressed'),
      craft(x + direction * .28, 3.39, z, .87, .13, .21, 0x8d604a, 'timber', 'dressed'),
      craft(tip, 3.11, z, .075, .35, .075, hollowBrass, 'tile'),
      craft(tip, 2.75, z, .30, .36, .28, 0xffd194, 'lamp'),
      ...[2.69, 3.1].map(y => craft(tip, y, z, .39, .07, .36, hollowBrass, 'tile', 'dressed')),
    ]);
  });
}

function footstones() {
  return Array.from({ length: 26 }, (_, i) => {
    const x = (hash(i, 11, 22) - .5) * 19.5, z = 13 - i * 1.14;
    return hollowGroup(`floor-slabs-${i}`, { x, z, y: .015 }, [
      { ...craft(x, .012, z, .67 + hash(i, 2, 15) * .92, .031, .53, shade(hollowFloor, 1.12), 'stone', 'outcrop'),
        yaw: (hash(i, 2, 61) - .5) * .3 },
      craft(x + .83, .012, z - .22, .25, .028, .32, shade(hollowViolet, .72), 'stone', 'outcrop'),
    ], true);
  });
}

function plinth(at: Point, width: number, tint: number, tall = false) {
  const { x, z } = at, h = tall ? 1.25 : .72;
  return [craft(x, .012, z, width + .24, .11, 1.04, hollowShade, 'stone', 'dressed'),
    craft(x, .11, z, width, h, .77, hollowStone, 'stone', 'dressed'),
    craft(x, h + .098, z, width + .18, .105, .95, tint, 'tile', 'dressed'),
    craft(x, .32, z + .401, .31, .18, .105, tint, 'lamp', 'dressed')];
}

function twoWings() {
  return hollowSides.flatMap((side, index) => {
    const tint = hollowTints[side], floor = base(layout.samples[side]), pos = layout.gates[side];
    const plank = layout.shutters[side], bell = layout.bells[side], planter = layout.beds[side];
    const trail = Array.from({ length: 8 }, (_, i) => craft(pos.x + (floor.x - pos.x) * (1 - i / 8), .017,
      8.7 - i * .93, .33, .039, .55, shade(tint, .82 + hash(i, index, 27) * .14), 'tile', 'dressed'));
    const echo = [...plinth(floor, 1.29, tint, true), ...[-1, 1].map(sign => craft(floor.x + sign * .34, 1.43, floor.z,
      .24, .21, .37, hollowBrass, 'tile', 'dressed')), craft(floor.x, 1.40, floor.z, .30, .48, .17, tint, 'lamp', 'outcrop')];
    echo.push(craft(floor.x, .74, floor.z + .413, .76, .58, .035, pale, 'cloth', 'dressed'),
      craft(floor.x, 1.03, floor.z + .436, .57, .13, .027, tint, 'cloth', 'dressed'));
    for (let j = 0; j < 8; j++) {
      const pivot = (angle: number) => ({ x: floor.x + Math.cos(angle) * .81, y: 1.45 + Math.sin(angle) * 1.18, z: floor.z + .08 });
      echo.push(beam(pivot(j * Math.PI / 8), pivot((j + 1) * Math.PI / 8), .13, .14, j % 2 ? hollowBrass : tint, 'tile'));
    }
    const arch = archedOpening({ ...pos, id: `hollow-${side}-recess`, axis: 'x', width: 3.9, depth: .79,
      spring: 3.05, rise: .94, top: 4.26, stones: 15 });
    const frame = [craft(pos.x, 4.24, pos.z, 4.39, .17, 1.14, tint, 'tile', 'dressed'),
      ...[-1, 1].flatMap(sign => [craft(pos.x + sign * 1.95, .018, pos.z, .35, 3.57, .79, hollowBrass, 'tile', 'dressed'),
        craft(pos.x + sign * 1.96, 2.77, pos.z + .46, .235, .35, .24, tint, 'lamp', 'dressed')])];
    const bellFrame = [craft(bell.x, .12, bell.z, 1.44, .12, 1.29, hollowShade, 'stone'),
      ...[-1, 1].map(sign => craft(bell.x + sign * .51, .17, bell.z, .15, 1.97, .14, hollowBrass, 'timber')),
      craft(bell.x, 2.13, bell.z, 1.32, .15, .42, hollowBrass, 'tile', 'dressed')];
    const bedFrame = [craft(planter.x, .00, planter.z, 3.18, .24, 2.16, hollowStone, 'brick', 'dressed'),
      craft(planter.x, .24, planter.z, 2.94, .071, 1.9, hollowShade, 'stone', 'dressed'),
      craft(planter.x, .068, planter.z + 1.02, 3.26, .10, .17, tint, 'tile', 'dressed'),
      ...[-1, 1].map(sign => craft(planter.x + sign * 1.82, .031, planter.z - .91, .20, .94, .23, hollowBrass, 'timber'))];
    const braces = [...plinth(plank, .87, tint), beam({ x: plank.x, z: plank.z, y: .82 },
      { x: plank.x, z: plank.z + .43, y: 1.32 }, .12, .13, hollowBrass, 'tile')];
    return [...arch.art, hollowGroup(`${side}-echo`, floor, echo), hollowGroup(`${side}-route-paving`, base(pos), trail, true),
      hollowGroup(`${side}-gate`, { ...pos, y: 2.4 }, frame), hollowGroup(`${side}-bell-frame`, base(bell), bellFrame),
      hollowGroup(`${side}-shutter-wheel`, base(plank), braces), hollowGroup(`${side}-planter`, base(planter), bedFrame),
      hollowGroup(`${side}-catch`, base(layout.catches[side]), plinth(layout.catches[side], .89, pale))];
  });
}

function seepBeds() {
  return hollowSides.map((side, i) => {
    const x = (i === 0 ? -1 : 1) * 6.1, z = -15.65;
    const rim = [-1, 1].flatMap(sign => [craft(x + sign * 2.0, .013, z, .28, .235, 2.9, hollowStone, 'brick', 'dressed'),
      craft(x, .013, z + sign * 1.31, 4.0, .235, .28, hollowStone, 'brick', 'dressed')]);
    return hollowGroup(`${side}-seep-pond`, { x, z, y: .02 }, [...rim,
      craft(x, .11, z, 3.77, .015, 2.38, 0x527e8d, 'water', 'dressed'),
      beam({ x: x + .5, z: z - 2.36, y: 1.49 }, { x: x + .58, z: z - .76, y: .15 }, .23, .10, 0x96bdc8, 'water')]);
  });
}

export const hollowScenery: SpringScenery = {
  tiles: flooring(), art: [...caveRim(), ...gateStone(), ...twoWings(), ...seepBeds(), ...alcoveLights(), ...footstones(),
    hollowGroup('stock-table', base(layout.stock), plinth(layout.stock, 2.10, hollowViolet)),
    hollowGroup('seed-ledger', base(layout.returnDesk), plinth(layout.returnDesk, 2.16, pale))],
  heightAt: () => 0,
  blocked(at, radius) { return hollowGateBlocked('carry', at, radius); },
  interior: { background: 0x383446, fill: 0xbbafd7, sun: 0xffddb0, tint: 0xece4ec },
};
