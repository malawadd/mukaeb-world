import { aqueductCourt, aqueductHead, aqueductSpans, aqueductWaterfall, archProfile, archRise,
  interpolateSpan, waterlineGauge } from '../sim/aqueductLayout';
import { groundHeight } from '../sim/terrain';
import type { Position } from '../sim/types';
import type { CubeArt, Finish } from './cubeArt';
import { colors as c, craft, pottery, type PropGroup } from './storybookKit';

type Span = typeof aqueductSpans[number];
const water = 0x229f9e, darkWater = 0x2d7a82, foam = 0x8addce;
const groundCanal = { x: aqueductWaterfall.x, start: aqueductWaterfall.z, end: 13.1 };

function across(point: Position, axis: Span['axis'], offset: number): Position {
  return axis === 'x' ? { ...point, z: point.z + offset } : { ...point, x: point.x + offset };
}

function course(at: Position, axis: Span['axis'], length: number, width: number, height: number,
  color: number, material: Finish, grade = 0): CubeArt {
  return { ...craft(at.x, at.y, at.z, axis === 'x' ? length : width, height, axis === 'z' ? length : width, color, material),
    riseX: axis === 'x' ? grade : 0, riseZ: axis === 'z' ? grade : 0 };
}

function pier(at: Span['footings'][number], index: number) {
  const { x, y, z, floor, clear } = at;
  if (!clear || y - floor < 2.65) return [];
  const foot = floor - .20, stem = y - 2.11 - foot;
  return [
    craft(x, foot, z, 1.75, .40, 1.81, c.grout, 'stone', 'dressed'),
    craft(x, foot + .23, z, 1.38, stem, 1.52, index % 3 ? c.sandstone : c.terra, 'brick', 'dressed'),
    craft(x, foot + stem * .46, z, 1.45, .13, 1.58, c.pale, 'stone'),
    craft(x, foot + stem - .21, z, 1.59, .34, 1.71, c.pale, 'stone', 'dressed'),
  ];
}

function arches(a: Position, b: Position, axis: Span['axis'], spanDepth: number, width: number): CubeArt[] {
  const result: CubeArt[] = [];
  const pieces = 12, height = archRise(width);
  for (let step = 0; step < pieces; step++) {
    const t = (step + .5) / pieces;
    const at = interpolateSpan(a, b, t);
    const high = at.y - .75, edge = high - .22 - height * (1 - archProfile(t));
    const direction = axis === 'x' ? Math.sign(b.x - a.x) : Math.sign(b.z - a.z);
    const grade = direction * ((b.y - a.y) / pieces + height * (archProfile((step + 1) / pieces) - archProfile(step / pieces)));
    result.push(course({ ...at, y: (edge + high) / 2 - .13 }, axis, width / pieces + .047, spanDepth,
      (high - edge) * .5 + .26, step % 3 === 1 ? c.sandstone : 0xba7956, 'brick', grade * .45));
    result.push(course({ ...at, y: edge - .29 }, axis, width / pieces + .075, spanDepth + .11, .32,
      step % 3 === 1 ? c.pale : 0xd5996c, 'stone', grade));
  }
  return result;
}

function buildSpan(span: Span, index: number): PropGroup[] {
  const { axis, footings, id, length } = span;
  return footings.slice(1).flatMap((b, bay) => {
    const a = footings[bay], at = interpolateSpan(a, b, .5), bayLength = length / (footings.length - 1);
    const spanDepth = index === 0 ? 2.55 : 2.07;
    const width = spanDepth + .22, delta = axis === 'x' && b.x < a.x || axis === 'z' && b.z < a.z ? a.y - b.y : b.y - a.y;
    const boxes = [
      course({ ...at, y: at.y - .78 }, axis, bayLength + .042, spanDepth, .74, c.sandstone, 'brick', delta),
      course({ ...at, y: at.y - .16 }, axis, bayLength + .048, width, .14, c.pale, 'stone', delta),
      course({ ...at, y: at.y - .035 }, axis, bayLength + .052, width - .48, .062, water, 'water', delta),
    ];
    for (const side of [-1, 1]) {
      const rim = across(at, axis, side * (width / 2 - .105));
      boxes.push(course({ ...rim, y: rim.y - .045 }, axis, bayLength + .047, .23, .435, c.sandstone, 'brick', delta),
        course({ ...rim, y: rim.y + .33 }, axis, bayLength + .057, .32, .097, 0x408982, 'tile', delta));
    }
    const bottom = Math.min(a.y, b.y) - .85;
    const trim = { id: `${id}-water-${bay}`, ...at, boxes, cutaway: {
      width: axis === 'x' ? bayLength : width, depth: axis === 'z' ? bayLength : width, bottom,
    } };
    const masonry = arches(a, b, axis, spanDepth * .92, bayLength);
    if (bay === 0 && index === 0) masonry.push(...pier(a, 0));
    masonry.push(...pier(b, bay + 1));
    return [{ id: `${id}-arch-${bay}`, ...at, boxes: masonry, cutaway: trim.cutaway }, trim];
  });
}

function headworks(): PropGroup {
  const { x, z, y, w, d } = aqueductHead, ground = groundHeight(x, z);
  const boxes: CubeArt[] = [
    craft(x, ground - .16, z, w + .27, y - ground + .07, d + .24, c.terra, 'brick', 'dressed'),
    craft(x, y - .37, z, w, .52, d, c.sandstone, 'brick', 'dressed'),
    craft(x, y + .11, z, w - 1.25, .038, d - 1.26, darkWater, 'water'),
    craft(x - .19, y + .15, z + .19, w - 1.88, .025, d - 1.85, water, 'water'),
    craft(x, y + .16, z - d * .48, w, .39, .35, c.pale, 'stone'),
    craft(x, y + .16, z + d * .48, w, .36, .35, c.deepGlaze, 'tile'),
  ];
  for (const side of [-1, 1]) {
    const wing = x + side * 2.97;
    boxes.push(craft(wing, y + .17, z - 2.51, 1.6, 3.55, 1.56, c.sandstone, 'brick', 'dressed'),
      craft(wing, y + 3.57, z - 2.51, 1.87, .27, 1.83, c.pale, 'stone', 'dressed'));
  }
  boxes.push(craft(x, y + 2.88, z - 2.59, 6.12, .52, 1.48, c.terra, 'stone', 'dressed'),
    craft(x, y + 3.31, z - 2.59, 6.47, .20, 1.56, 0x3f827d, 'tile', 'dressed'),
    craft(x, y + .20, z - 2.27, 3.61, 2.38, .16, c.deepGlaze, 'tile'),
    craft(x, y + .2, z - 2.16, 2.54, 2.12, .10, water, 'water'));
  for (const fraction of [.12, .31, .56, .78, .95]) {
    const level = ground + (y - ground) * fraction;
    boxes.push(craft(x, level, z, w + .32, .18, d + .34, fraction === .95 ? c.pale : c.sandstone, 'stone', 'dressed'));
  }
  const gauge = { x: x - w / 2 - .13, z: waterlineGauge.z };
  boxes.push(craft(gauge.x, ground + .2, gauge.z, .10, 2.05, .64, c.deepGlaze, 'tile'));
  for (const [index, rise] of [.46, .80, 1.14, 1.48, 1.82].entries()) {
    boxes.push(craft(gauge.x - .059, ground + rise, gauge.z, .032, .058, index % 2 ? .36 : .5, c.pale, 'stone'));
  }
  return { id: 'aqueduct-headworks', x, y, z, boxes };
}

function forebay(): PropGroup {
  const { x, z, w, d } = aqueductCourt, y = groundHeight(x, z);
  const boxes = [craft(x, y - .06, z, w + .37, .17, d + .35, c.grout, 'stone', 'dressed'),
    craft(x, y + .11, z, w, .05, d, darkWater, 'water', 'dressed'),
    craft(x + .26, y + .166, z - .06, w * .88, .026, d * .87, water, 'water', 'dressed')];
  for (const side of [-1, 1]) {
    boxes.push(craft(x + side * w * .49, y + .075, z, .44, .20, d - .04, c.pale, 'stone', 'dressed'));
    boxes.push(craft(x + side * 2.97, y + .15, z + d * .40, .36, .55, .36, c.deepGlaze, 'tile', 'dressed'));
  }
  boxes.push(craft(x, y + .095, z + d * .49, w, .22, .36, c.sandstone, 'stone', 'dressed'),
    ...pottery(x + 3.8, y, z + d * .57, .74, c.glaze), ...pottery(x - 3.4, y, z + d * .60, .64, c.terra));
  return { id: 'aqueduct-court-forebay', x, y, z, boxes };
}

function lowerCanal(): PropGroup[] {
  const { x, start, end } = groundCanal, length = (end - start) / 6;
  return Array.from({ length: 6 }, (_, index) => {
    const z = start + (index + .5) * length;
    const a = groundHeight(x, z - length / 2), b = groundHeight(x, z + length / 2);
    const y = (a + b) / 2 + .10;
    const boxes = [course({ x, y: y - .04, z }, 'z', length + .04, 2.77, .13, darkWater, 'water', b - a),
      course({ x, y: y + .092, z }, 'z', length + .05, 2.13, .027, water, 'water', b - a)];
    for (const side of [-1, 1]) boxes.push(course({ x: x + side * 1.385, y: y - .095, z }, 'z', length + .05,
      .36, .31, index % 2 ? c.pale : c.sandstone, 'stone', b - a));
    return { id: `aqueduct-lower-canal-${index}`, x, y, z, boxes };
  });
}

function falls(): PropGroup {
  const { x, y, z } = aqueductWaterfall;
  const base = groundHeight(x, z), boxes = [
    craft(x, base + .09, z + .16, 2.49, y - base - .14, .36, darkWater, 'water'),
    craft(x, base + .09, z + .365, 1.80, y - base - .14, .094, water, 'water'),
    craft(x, base + .22, z + .63, 2.29, .054, 1.28, foam, 'water', 'dressed'),
  ];
  for (const side of [-1, 1]) boxes.push(craft(x + side * 1.64, base - .12, z - .44, .74, y - base + .14, 1.31,
    c.sandstone, 'brick', 'dressed'));
  return { id: 'aqueduct-falls', x, y: y * .5, z, boxes };
}

export const aqueductArt: readonly PropGroup[] = [...aqueductSpans.flatMap(buildSpan), headworks(), ...lowerCanal(), forebay(), falls()];

export function collectAqueductWater(parts: CubeArt[], time: number, visible: (x: number, z: number, range?: number, y?: number) => boolean) {
  for (const span of aqueductSpans) {
    const count = Math.max(2, Math.round(span.length / 5.8));
    for (let i = 0; i < count; i++) {
      const at = interpolateSpan(span.from, span.to, (i + (time * .22 + i * .39) % 1) / count);
      if (visible(at.x, at.z, 2.2, at.y)) parts.push(course({ ...at, y: at.y + .044 }, span.axis, .91, .19, .014, foam, 'water'));
    }
  }
  const { x, y, z } = aqueductWaterfall;
  if (!visible(x, z, 5.5, y * .5)) return;
  const base = groundHeight(x, z);
  for (let i = 0; i < 5; i++) {
    const progress = (time * .35 + i * .24) % 1;
    parts.push(craft(x + (i - 2) * .38, y - .43 - progress * (y - base - .54), z + .426,
      .055 + i % 3 * .045, .33, .019, foam, 'water'));
  }
}
