import type { FrontierEnemy } from '../sim/field/frontier';
import type { WildlifeActor } from '../sim/field/wildlife';
import { box, finish, placeBoxes, shade, type CubeArt } from './cubeArt';

const charcoal = 0x303638;
const copper = 0xa45735;
const kiln = 0xc4784d;
const salt = 0xffdcac;
const teal = 0x307d79;
const ivory = 0xffefd1;
const coal = 0x1b2428;
const eye = 0xffce71;

function shell(x: number, y: number, z: number, w: number, h: number, d: number, color: number, yaw = 0) {
  return finish(box(x, y, z, w, h, d, color, yaw), 'stone', 'dressed');
}

function eyes(parts: CubeArt[], width: number, y: number, z: number, glow = eye) {
  for (const side of [-1, 1]) {
    const x = side * width;
    parts.push(box(x, y, z, .10, .13, .026, coal), finish(box(x + .014, y + .036, z + .022, .052, .065, .018, glow), 'lamp'));
  }
}

function paws(parts: CubeArt[], x: number, z: number, height: number, color: number, stride: number, width = .16) {
  for (const side of [-1, 1]) for (const end of [-1, 1]) {
    const step = stride * side * end;
    parts.push(box(side * x, Math.max(0, step * .09), end * z + step * .13, width, height, width * 1.25, shade(color, end > 0 ? 1 : .86)));
    if (height > .35) parts.push(box(side * x, .014 + Math.max(0, step * .09), end * z + step * .13 + .048, width * 1.1, height * .17, width * 1.43, shade(color, 1.28)));
  }
}

function skitter(parts: CubeArt[], movement: number, dangerous: boolean, lit: boolean) {
  const color = dangerous ? 0x844d38 : kiln, crown = lit ? 0xffb957 : dangerous ? 0xd7863f : 0xe59a68;
  const width = dangerous ? 1.34 : .7;
  parts.push(shell(0, .18, -.05, width, .38, dangerous ? 1.05 : .60, color));
  parts.push(shell(0, .50, -.11, width * .83, .15, dangerous ? .89 : .49, crown));
  parts.push(shell(0, .66, -.18, width * .55, dangerous ? .30 : .13, .36, dangerous ? 0xf2a444 : salt));
  parts.push(shell(0, .27, dangerous ? .54 : .32, width * .55, .28, .29, color));
  eyes(parts, width * .16, .39, dangerous ? .69 : .47, dangerous ? 0xffa163 : ivory);
  for (const side of [-1, 1]) for (let leg = -1; leg <= 1; leg++) {
    const x = side * width * .55, step = Math.sin(movement + leg * 1.3 + side);
    parts.push(box(x, .14 + step * .045, leg * .24, .26, .15, .14, color, side * leg * .38));
    parts.push(box(x + side * .14, .01 + step * .029, leg * .27, .13, .22, .13, shade(color, .76), side * leg * .24));
  }
}

function hound(parts: CubeArt[], stride: number, warned: boolean) {
  parts.push(shell(0, .55, -.02, .65, .56, 1.25, charcoal), shell(0, .69, .38, .60, .55, .57, 0x4c4946));
  parts.push(shell(0, .86, .68, .59, .54, .51, charcoal), shell(0, .91, .99, .46, .24, .39, copper));
  parts.push(shell(0, .80, -.86, .24, .20, .59, 0x4f4a44, stride * .21));
  for (const side of [-1, 1]) parts.push(shell(side * .181, 1.33, .62, .19, .40, .18, 0x594942));
  eyes(parts, .174, 1.15, .939, warned ? 0xff823e : eye);
  paws(parts, .233, .40, .63, 0x4d413d, stride, .19);
}

function lizard(parts: CubeArt[], stride: number) {
  parts.push(shell(0, .11, -.11, .50, .32, .82, teal), shell(0, .22, .37, .56, .29, .44, 0x4eaba7));
  parts.push(shell(0, .20, -.70, .25, .18, .52, teal, stride * .28),
    shell(0, .30, -.91, .46, .13, .48, 0x91a64f, stride * .24));
  paws(parts, .25, .25, .18, 0x398887, stride);
  eyes(parts, .17, .34, .597);
}

function hare(parts: CubeArt[], stride: number) {
  const lift = Math.max(0, stride * .17);
  parts.push(shell(0, .16 + lift, -.10, .51, .53, .70, 0xba805b),
    shell(0, .37 + lift, .25, .40, .43, .43, salt), shell(0, .26 + lift, -.47, .24, .24, .23, ivory));
  for (const side of [-1, 1]) {
    parts.push(shell(side * .14, .70 + lift, .16, .15, .59, .17, kiln, side * .15),
      box(side * .145, .83 + lift, .26, .073, .34, .034, 0xecb488));
  }
  eyes(parts, .12, .56 + lift, .475, coal);
  paws(parts, .17, .24, .22, salt, stride);
}

function wings(parts: CubeArt[], span: number, flap: number, outer: number, stripe: number) {
  for (const side of [-1, 1]) {
    parts.push(shell(side * span * .34, .26 + flap * .10, -.04, span * .60, .077, .48, outer, side * .31),
      shell(side * span * .65, .27 + flap * .25, -.24, span * .46, .062, .30, outer, side * .42),
      box(side * span * .52, .345 + flap * .14, -.18, span * .24, .027, .31, stripe, side * .37));
  }
}

function kite(parts: CubeArt[], flap: number) {
  parts.push(shell(0, .16, .07, .34, .29, .79, ivory), shell(0, .27, .46, .30, .31, .37, salt),
    box(0, .24, .679, .18, .134, .19, kiln));
  wings(parts, 1.21, flap, 0xe0c49a, 0x344e74);
  for (const side of [-1, 1]) {
    parts.push(shell(side * .115, .18, -.55, .13, .066, .50, ivory, side * -.29),
      box(side * .163, .18, -.75, .13, .07, .198, teal, side * -.29));
  }
}

function moth(parts: CubeArt[], flap: number) {
  parts.push(shell(0, .15, .02, .21, .31, .49, copper), shell(0, .25, .30, .22, .24, .16, charcoal));
  eyes(parts, .063, .30, .387, ivory);
  wings(parts, .59, flap, 0xf0a04b, 0xffd98f);
}

export function paintWildlife(actor: WildlifeActor, elapsed: number, reduced: boolean) {
  const local: CubeArt[] = [], parts: CubeArt[] = [];
  const phase = reduced ? 0 : elapsed * (actor.activity === 'scatter' ? 12 : 6) + actor.x;
  const stride = Math.sin(phase) * (reduced ? 0 : Math.min(1, actor.speed * .28));
  switch (actor.species) {
    case 'salt-skitter': skitter(local, phase, false, false); break;
    case 'glass-lizard': lizard(local, stride); break;
    case 'dune-hare': hare(local, stride); break;
    case 'ridge-kite': kite(local, actor.activity === 'perch' || reduced ? 0 : Math.sin(phase)); break;
    case 'lantern-moth': moth(local, reduced ? 0 : Math.sin(phase * 3)); break;
  }
  placeBoxes(parts, actor, local);
  return parts;
}

export function paintFrontier(enemy: FrontierEnemy, tick: number, reduced: boolean) {
  const local: CubeArt[] = [], parts: CubeArt[] = [];
  const age = tick - enemy.modeTick;
  if (enemy.mode === 'defeated') {
    if (age > 24) return parts;
    for (let index = 0; index < 5; index++) {
      const angle = index * 1.256;
      const radius = reduced ? .42 : .42 + age * .058;
      parts.push(shell(enemy.x + Math.sin(angle) * radius, enemy.y + .08, enemy.z + Math.cos(angle) * radius,
        .24, .13, .18, enemy.species === 'shardback' ? kiln : charcoal, angle));
    }
    return parts;
  }
  const warning = enemy.mode === 'windup';
  const stride = reduced ? 0 : Math.sin(tick * .18) * Math.min(1, enemy.speed * .4);
  if (enemy.species === 'shardback') skitter(local, stride * 2, true, warning);
  else hound(local, stride, warning);
  if (warning) {
    for (const index of [-2, -1, 0, 1, 2]) {
      const angle = index * .33;
      local.push(finish(box(Math.sin(angle) * 1.92, .045, Math.cos(angle) * 1.92, .40, .065, .105, 0xff9347, angle), 'lamp'));
    }
  }
  if (enemy.slowUntil > tick) local.push(finish(box(0, .08, 0, 1.10, .05, 1.15, 0x7ad4dd), 'lamp', 'dressed'));
  placeBoxes(parts, enemy, local);
  return parts;
}
