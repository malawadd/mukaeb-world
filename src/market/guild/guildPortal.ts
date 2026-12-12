import { placeBoxes, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft } from '../../free-roam/renderers/storybookKit';
import { guildCourtDoor, guildEntrance, guildHall } from './guildLayout';

export const guildStone = {
  bronze: 0xb26734, gold: 0xffbd51, grit: 0xb36f50, rose: 0xd49a6a, ivory: 0xffdfae,
  cream: 0xffefcb, lapis: 0x214570, deep: 0x15374d, glass: 0x22a4aa, jade: 0x14777b,
};
const { bronze, gold, grit, rose, ivory, cream, lapis, deep, glass, jade } = guildStone;
export const southCut = { ...guildHall, w: 18.2, z: -20.7, d: 21.4 };

// Inset the lower course so the cutaway leaves only plinths, never floating details.
export function splitAt(boxes: readonly CubeArt[], height: number) {
  const base: CubeArt[] = [], upper: CubeArt[] = [];
  for (const piece of boxes) {
    const top = piece.y + piece.h;
    if (piece.y < height) base.push({ ...piece, h: Math.min(top, height) - piece.y });
    if (top > height) upper.push({ ...piece, y: Math.max(piece.y, height), h: top - Math.max(piece.y, height) });
  }
  return { base, upper };
}

// Each course is a solid voussoir with a stepped soffit and an enamel face.
export function arch(width: number, spring: number, peak: number, d: number, trim: number, steps: number) {
  const parts: CubeArt[] = [];
  const w = width / (steps * 2 + 1);
  for (let i = -steps; i <= steps; i++) {
    const reach = Math.abs(i) / steps;
    const t = 1 - reach;
    const y = spring + (peak - spring) * t ** .64;
    const x = w * i;
    parts.push(
      craft(x, y, 0, w, peak - y + .55, d, i % 2 ? ivory : cream, 'stone'),
      craft(x, y + .235, d / 2 + .033, w - .009, peak - y + .315, .06, trim, 'tile'),
      craft(x, y + .272, d / 2 + .081, w * .71, .129, .032, i % 2 ? gold : glass, 'tile'),
    );
  }
  return parts;
}

function watchTower(side: number) {
  const boxes: CubeArt[] = [];
  const x = guildHall.x + side * 6.49, z = -12.39;
  let y = 0;
  for (const [w, h, tone] of [
    [1.76, .45, grit], [1.70, .26, ivory], [1.55, 4.7, rose], [1.72, .22, ivory],
    [1.81, .28, jade], [1.95, .21, gold], [2.06, .34, lapis],
    [1.76, 1.21, ivory], [1.92, .18, bronze], [2.12, .26, lapis],
    [1.92, .31, jade], [1.57, .32, glass], [1.11, .28, jade], [.62, .19, gold], [.13, .59, bronze],
  ]) {
    boxes.push(craft(x, y, z, w, h, w, tone, h > 1 ? 'stone' : 'tile', 'dressed'));
    y += h;
  }
  for (const offset of [-.36, .36]) {
    boxes.push(
      craft(x + offset, 6.66, z + .92, .38, .89, .098, deep, 'tile'),
      craft(x + offset, 6.72, z + .99, .18, .57, .054, gold, 'lamp'),
      craft(x + offset, .73, z + .81, .14, 4.60, .12, ivory, 'stone'),
      craft(x + side * .92, 6.66, z + offset, .10, .89, .38, deep, 'tile'),
    );
  }
  boxes.push(craft(x, y, z, .36, .39, .36, gold, 'lamp', 'dressed', Math.PI / 4));
  return boxes;
}

function grandGate() {
  const x = guildEntrance.x, z = -12.11;
  const parts = [...watchTower(-1), ...watchTower(1)];
  const front = .75;
  const local = arch(6, 4.57, 7.96, 1.21, lapis, 10);
  for (const side of [-1, 1]) {
    const cx = side * 3.67;
    local.push(
      craft(cx, 0, 0, 1.42, .64, 1.49, grit, 'stone', 'dressed'),
      craft(cx, .64, 0, 1.33, 7.87, 1.4, ivory, 'stone'),
      craft(cx, .89, front, 1.05, 7.24, .124, lapis, 'tile'),
      craft(cx + side * .39, .89, front + .09, .087, 7.24, .073, glass, 'tile'),
      craft(cx - side * .39, .89, front + .09, .087, 7.24, .073, gold, 'tile'),
      craft(cx, 3.94, front, 1.45, .23, .42, jade, 'tile'),
      craft(cx, 4.17, front, 1.55, .23, .5, cream, 'stone', 'dressed'),
      craft(cx, 4.40, front, 1.38, .13, .37, gold, 'tile'),
      craft(cx, 6.34, front + .24, 1.35, .11, .15, bronze, 'tile', 'dressed'),
    );
    for (let i = 0; i < 11; i++) {
      if (i === 5) continue;
      local.push(craft(cx, 1.08 + i * .642, front + .1, .38, .35, .11, i % 2 ? glass : gold, 'tile', 'dressed'));
    }
    for (const row of [0, 1, 2]) {
      local.push(craft(side * 2.07, 7.10 + row * .32, .736, 1.06 - row * .224, .13, .078, row === 1 ? glass : gold, 'tile'));
    }
    local.push(
      craft(side * 5, 1.14, .41, .98, 3.51, .14, deep, 'tile'),
      craft(side * 5, 1.22, .53, .53, 3.27, .16, jade, 'tile'),
      craft(side * 5, 4.63, .42, .70, .29, .14, deep, 'tile'),
      craft(side * 5, 2.13, .65, .14, 1.63, .104, gold, 'lamp'),
    );
  }
  local.push(
    craft(0, 8.51, 0, 8.89, .21, 1.69, gold, 'tile', 'dressed'),
    craft(0, 8.72, 0, 9.12, .41, 1.76, lapis, 'tile', 'dressed'),
    craft(0, 9.13, 0, 9.31, .25, 1.85, cream, 'stone', 'dressed'),
    craft(0, 9.38, 0, 5.38, .32, 1.59, jade, 'tile', 'dressed'),
    craft(0, 9.70, 0, 2.16, .25, 1.38, gold, 'tile', 'dressed'),
    craft(0, 7.85, .85, .69, .83, .35, gold, 'tile', 'dressed'),
    craft(0, 8.03, 1.07, .34, .45, .12, glass, 'tile', 'dressed'),
    craft(0, 7.0, .01, .075, .96, .075, bronze, 'timber'),
    craft(0, 6.03, 0, .58, .97, .58, gold, 'lamp', 'dressed'),
    ...[5.93, 7].map(y => craft(0, y, 0, .70, .12, .70, bronze, 'tile', 'dressed')),
    ...[-1, 1].flatMap(side => [
      craft(side * .25, 6.05, .305, .064, .95, .076, deep, 'tile'),
      craft(side * .25, 6.05, -.305, .064, .95, .076, deep, 'tile'),
    ]),
    craft(0, 6.45, 0, .65, .10, .65, bronze, 'tile', 'dressed'),
    craft(0, 5.78, 0, .34, .15, .34, jade, 'tile', 'dressed'),
  );
  for (let i = -5; i <= 5; i++) {
    local.push(craft(.70 * i, 8.79, .91, .34, .26, .09, i % 2 ? glass : ivory, 'tile', 'dressed'));
  }
  placeBoxes(parts, { x, y: 0, z, yaw: 0 }, local);
  const { base, upper } = splitAt(parts, 1.02);
  return [{ x, z, boxes: base }, { x, z, boxes: upper, cutaway: southCut }];
}

function eastDoor() {
  const parts: CubeArt[] = [];
  const frame = [...arch(3.8, 3.31, 5.03, .76, jade, 5),
    ...[-1, 1].flatMap(side => [
      craft(side * 2.25, 0, 0, .70, 5.58, .88, ivory, 'stone'),
      craft(side * 2.25, .65, .46, .31, 4.32, .12, lapis, 'tile'),
      craft(side * 2.25, 2.96, 0, .86, .21, 1.04, gold, 'tile'),
    ]),
    craft(0, 5.58, 0, 5.65, .19, 1.08, gold, 'tile'),
    craft(0, 5.77, 0, 5.94, .31, 1.21, lapis, 'tile'),
  ];
  placeBoxes(parts, { ...guildCourtDoor, y: 0, yaw: Math.PI / 2 }, frame);
  return { ...guildCourtDoor, boxes: parts, cutaway: { ...guildCourtDoor, w: 5.6, d: 5.33 } };
}

export const guildPortal = [...grandGate(), eastDoor()];
