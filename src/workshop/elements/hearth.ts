import * as T from 'three';
import { blaze } from './flame';
import { polar, seed, Studio, tau, unlit, type XYZ } from './studio';

function timber(s: Studio, pos: XYZ, angle: number, slope: number, length: number, radius: number) {
  const log = s.group(pos);
  log.rotation.set(slope, angle, 0, 'YXZ');
  const bark = s.paint(0xd18c77, 'wood');
  s.drum([0, 0, 0], radius, radius * 1.06, length, 8, bark, log).rotation.x = Math.PI / 2;
  for (const sign of [-1, 1]) {
    [0x763928, 0xeaaa62, 0x995032, 0xe69248, 0x9a4827].forEach((color, i) => {
      const r = radius * (.94 - .19 * i);
      s.drum([0, 0, (length / 2 + .005 * i) * sign], r, r, .015, 8, color, log).rotation.x = Math.PI / 2;
    });
  }
  for (let i = 0; i < 9; i++) {
    const a = tau * i / 9, r = radius * .95;
    const color = i % 3 === 1 ? 0x3f2523 : i % 3 === 2 ? 0x965035 : 0x582c25;
    s.block([Math.cos(a) * r, Math.sin(a) * r, (seed(i) - .5) * .25], [.035, .075, length * (.5 + .36 * seed(i + 2))],
      color, log).rotation.z = a;
  }
}

export function campfire(s: Studio) {
  s.shadow([0, .008, 0], 1.86, 1.83, .42);
  s.drum([0, .058, 0], 1.48, 1.59, .11, 14, 0x532c28);
  s.drum([0, .129, 0], 1.13, 1.23, .05, 14, unlit(0xba2e08));
  const rocks = [0x98644c, 0xba805c, 0x734f48, 0xd09868, 0x856055];
  for (let i = 0; i < 14; i++) {
    const a = tau * i / 14, size = .32 + .21 * seed(i);
    const chunk = s.block(polar(a, size * .46, 1.57), [.69, size, .5 + .2 * seed(i + 12)],
      rocks[(i * 3) % 5], s.fixed, true);
    chunk.rotation.set((seed(i + 31) - .5) * .2, a, (seed(i + 5) - .5) * .23, 'YXZ');
  }
  for (let i = 0; i < 45; i++) {
    const a = tau * seed(i), r = .3 + .95 * seed(i + 82), size = .09 + .17 * seed(i + 41);
    const paint = i % 4 ? i % 3 ? 0x331e25 : 0x643024 : unlit(0xff7808);
    s.block(polar(a, .17, r), [size, size * .74, size * .86], paint, s.fixed, true).rotation.set(i, a, i + a);
  }
  for (const sign of [-1, 1]) {
    timber(s, [sign * .44, .365, 0], .09, -.02 * sign, 2.54, .225);
    timber(s, [0, .72, sign * .46], Math.PI * .5 + .13, .055 * sign, 2.56, .207);
  }
  for (let i = 0; i < 26; i++) {
    const a = i * 2.42, r = 1.84 + seed(i) * .24;
    const size = .05 + seed(i + 23) * .13;
    s.block(polar(a, size * .35, r), [size, size * .7, size * 1.16], rocks[i % 5], s.fixed, true).rotation.y = a;
  }
  blaze(s, .59, 2.48, 1.1);
}

export const gold = 0xf0ad48, trim = 0xffdc80, bronze = 0xa95028, teal = 0x16616b, ink = 0x17323c;

export function brazier(s: Studio) {
  s.shadow([0, .008, 0], 1.54, 1.54, .3);
  const copper = s.paint(0xffd79d, 'copper');
  const marble = s.paint(0xffefd9, 'marble');
  const courses: [number, number, number, number, number | T.Material][] = [
    [0, .17, 1.41, 1.51, marble], [.17, .23, 1.34, 1.41, bronze], [.23, .34, 1.24, 1.34, gold],
    [.34, .43, .84, 1.17, ink], [.43, .54, .7, .84, copper], [.54, .89, .65, .7, teal],
    [.89, .95, .78, .7, trim], [.95, 1.24, 1.29, .76, copper], [1.24, 1.33, 1.33, 1.29, gold],
    [1.33, 1.56, 1.4, 1.33, ink], [1.56, 1.63, 1.45, 1.4, gold], [1.63, 1.68, 1.4, 1.45, trim],
    [1.68, 1.7, 1.21, 1.26, 0x562b2d], [1.7, 1.71, 1, 1, unlit(0xf85b0d)],
  ];
  for (const [base, top, r1, r2, paint] of courses) {
    s.drum([0, (base + top) / 2, 0], r1, r2, top - base, 12, paint);
  }
  for (let i = 0; i < 12; i++) {
    const a = tau * (i + .5) / 12;
    const panel = s.group([0, 0, 0]);
    panel.rotation.y = a;
    s.block([0, .72, .663], [.092, .36, .068], gold, panel, true);
    s.block([0, 1.448, 1.316], [.16, .16, .052], gold, panel).rotation.z = Math.PI / 4;
    s.block([0, 1.448, 1.345], [.09, .09, .046], 0x49d4c6, panel).rotation.z = Math.PI / 4;
    for (const sign of [-1, 1]) {
      s.block([sign * .224, 1.448, 1.32], [.136, .04, .056], bronze, panel);
    }
    if (i % 2) continue;
    s.block([0, 1.73, 1.325], [.225, .26, .19], bronze, panel, true).rotation.x = .35;
    s.gem([0, 1.895, 1.38], [.16, .32, .14], gold, panel).rotation.x = .37;
    s.gem([0, 1.91, 1.49], [.079, .15, .058], 0x10bcb7, panel).rotation.x = .37;
  }
  for (const sign of [-1, 1]) {
    s.block([1.38 * sign, 1.42, 0], [.34, .26, .34], bronze, s.fixed, true);
    s.block([1.54 * sign, 1.42, 0], [.12, .19, .22], trim, s.fixed, true);
    const hoop = s.group([1.55 * sign, 1.42, 0], s.kit.root);
    s.mesh(new T.TorusGeometry(.315, .052, 6, 12), gold, [0, -.265, 0], hoop);
    s.motion.push(p => { hoop.rotation.x = Math.sin(tau * p * 2 + sign) * .19; });
  }
  blaze(s, 1.67, 1.78, 1.04);
}
