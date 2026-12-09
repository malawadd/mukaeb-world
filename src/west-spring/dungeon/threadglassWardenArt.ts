import { shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft } from '../../free-roam/renderers/storybookKit';
import type { Position } from '../../free-roam/sim/types';
import { beam } from './orchardArtKit';
import { archiveRing, threadglassGroup, threadglassPigment as p, threadglassPlaced } from './threadglassArtKit';

export type ThreadglassWardenFrame = Position & {
  yaw: number;
  state: 'idle' | 'primed' | 'following' | 'latched' | 'returning';
  speed?: number;
  stridePhase?: number;
  tucking?: number;
};

const armor = { frost: 0xb9a8b8, buff: 0xd4b199, slate: 0x69637d, dark: 0x373346,
  lilac: 0x93849f, felt: 0x68744d, copper: 0xb77b58, pearl: 0xdcd1c6 };

function shoulderPlates(body: number, light: number): CubeArt[] {
  const parts: CubeArt[] = [];
  for (const side of [-1, 1]) {
    const yaw = side * .16;
    for (let i = 0; i < 4; i++) {
      const z = .85 - i * .58, x = side * (1.04 - i * .043), y = body + .36 - i * .10;
      parts.push({ ...craft(x, y, z, .75, .36, .63, i % 2 ? armor.frost : armor.buff, 'stone', 'outcrop', yaw),
        riseX: side * -.45, riseZ: .13 },
      { ...craft(x + side * .09, y - .082, z + .20, .38, .081, .66, armor.copper, 'tile', 'dressed', yaw), riseX: side * -.22 },
      craft(x + side * .273, y + .014, z + .04, .14, .12, .27, i % 2 ? light : armor.felt, 'tile', 'outcrop', yaw));
    }
  }
  return parts;
}

function wardenFoot(side: number, front: boolean, stride: number, motion: number, crouch: number): CubeArt[] {
  const z = front ? .88 : -.91, lift = Math.max(0, Math.cos(stride)) * motion;
  const swing = Math.sin(stride) * motion, w = front ? .48 : .41;
  const hip = { x: side * .92, z, y: (front ? 1.40 : 1.23) - crouch * .65 };
  const joint = { x: side * (front ? 1.32 : 1.20), z: z + (front ? .17 : -.30) + swing * .31,
    y: .75 + lift * .21 - crouch * .45 };
  const sole = { x: side * (front ? 1.52 : 1.35), z: z + (front ? .45 : .10) + swing * .66, y: .18 + lift * .32 };
  return [
    { ...beam(hip, joint, w + .18, .53, armor.slate, 'stone'), shape: 'outcrop' },
    { ...beam(joint, sole, w, .38, armor.lilac, 'stone'), shape: 'dressed' },
    { ...craft(hip.x + side * .21, hip.y - .19, hip.z + .09, w + .28, .40, .72, armor.buff, 'stone', 'outcrop', side * .20), riseX: -side * .32 },
    craft(joint.x, joint.y - .12, joint.z, .46, .24, .48, armor.copper, 'tile', 'dressed', side * .36),
    craft(sole.x, sole.y - .14, sole.z, w + .26, .26, .79, armor.dark, 'stone', 'dressed', side * .12),
    ...[-1, 1].map(toe => craft(sole.x + toe * .159, sole.y - .14, sole.z + .32, .23, .17, .31,
      armor.pearl, 'stone', 'dressed', side * .12)),
  ];
}

function wardenTail(body: number, sway: number): CubeArt[] {
  const parts: CubeArt[] = [];
  let previous = { x: 0, y: body - .27, z: -1.38 };
  for (let i = 0; i < 5; i++) {
    const t = (i + 1) / 5, w = .59 - .40 * t;
    const next = { x: sway * t * t, y: body - .19 - t * .70 + .37 * t ** 4, z: -1.43 - i * .36 };
    parts.push({ ...beam(previous, next, w, w * .68, armor.slate, 'stone'), shape: 'outcrop' },
      { ...craft((previous.x + next.x) * .5, next.y + .043, (previous.z + next.z) * .5,
        w * .90, .11, .28, i % 2 ? armor.frost : armor.copper, 'stone', 'dressed', Math.atan2(next.x - previous.x, next.z - previous.z)), riseX: -.18 });
    previous = next;
  }
  return parts;
}

function wardenMask(body: number, light: number, incline: number): CubeArt[] {
  const y = body + .20 + incline;
  const parts = [craft(0, y - .36, 1.29, 1.38, .66, .91, armor.dark, 'stone', 'outcrop'),
    { ...craft(0, y - .17, 1.75, 1.45, .72, 1.06, armor.slate, 'stone', 'outcrop'), riseZ: -.24 },
    { ...craft(0, y - .18, 2.30, 1.22, .42, .77, armor.frost, 'stone', 'dressed'), riseZ: -.17 },
    craft(0, y - .34, 2.18, 1.10, .20, .95, armor.dark, 'stone', 'dressed'),
    craft(0, y - .07, 2.58, .37, .13, .17, light, 'lamp', 'dressed'),
    { ...craft(0, y + .39, 1.65, .30, .22, .76, armor.copper, 'tile', 'dressed'), riseZ: -.22 }];
  for (const side of [-1, 1]) {
    parts.push({ ...craft(side * .57, y + .36, 1.30, .49, .43, .73, armor.buff, 'stone', 'outcrop', side * .12), riseX: -side * .29 },
      craft(side * .59, y + .30, 1.61, .212, .161, .29, armor.dark, 'tile', 'dressed', side * .28),
      craft(side * .592, y + .337, 1.75, .153, .092, .12, light, 'lamp', 'dressed', side * .26),
      { ...craft(side * .64, y + .05, 2.08, .26, .24, .71, armor.buff, 'stone', 'outcrop', side * .23), riseZ: -.24 });
  }
  return parts;
}

function spindle(body: number, light: number, pulse: number) {
  return [craft(0, body + .53, -.23, 1.49, .19, 1.36, armor.dark, 'stone', 'dressed'),
    craft(0, body + .69, -.23, 1.20, .20, 1.12, armor.copper, 'tile', 'dressed'),
    craft(0, body + .86, -.23, .79, .28, .80, armor.felt, 'cloth', 'dressed'),
    craft(0, body + 1.11, -.23, .54, .21, .54, light, 'lamp', 'dressed', pulse),
    ...[-1, 1].map(side => craft(side * .60, body + .81, -.23, .12, .40, .78, armor.buff, 'stone', 'dressed'))];
}

export function threadglassWardenArt(warden: ThreadglassWardenFrame, tick: number, reduced: boolean) {
  const moves = warden.state === 'following' || warden.state === 'returning';
  const braced = warden.state === 'primed' || warden.state === 'latched';
  const motion = moves && !reduced ? Math.max(.28, Math.min(1, (warden.speed ?? 2.5) / 3.2)) : 0;
  const cycle = reduced ? 0 : warden.stridePhase ?? tick * .176;
  const body = 1.37 + Math.sin(cycle * 2) * .057 * motion - (braced ? .18 : 0);
  const light = warden.state === 'latched' ? p.teal : braced ? p.amber : moves ? p.chalk : shade(p.lavender, 1.15);
  const parts: CubeArt[] = [
    craft(0, body - .51, -.12, 2.13, .83, 2.79, armor.dark, 'stone', 'outcrop'),
    { ...craft(0, body - .14, -.11, 2.32, .70, 2.91, armor.slate, 'stone', 'outcrop'), riseZ: .19 },
    craft(0, body - .11, .83, 2.05, .56, 1.38, armor.felt, 'cloth', 'outcrop'),
    craft(0, body + .45, .45, 1.25, .29, 1.21, armor.frost, 'stone', 'outcrop'),
    ...shoulderPlates(body, light), ...spindle(body, light, braced || reduced ? Math.PI / 4 : cycle * .25),
    ...wardenTail(body, Math.cos(cycle) * .45 * motion), ...wardenMask(body, light, braced ? -.14 : .04),
  ];
  for (const side of [-1, 1]) {
    const stride = cycle + (side < 0 ? Math.PI : 0);
    parts.push(...wardenFoot(side, true, stride, motion, braced ? .18 : 0),
      ...wardenFoot(side, false, stride + Math.PI, motion, braced ? .18 : 0));
  }
  const tuck = warden.tucking ?? 0, narrow = 1 - tuck * .37, low = 1 - tuck * .25;
  const stance = tuck > 0 ? parts.map(piece => ({ ...piece, x: piece.x * narrow, w: piece.w * narrow,
    y: piece.y * low, h: piece.h * low })) : parts;
  return threadglassGroup('slate-warden', { ...warden, y: warden.y + 1.26 * low }, threadglassPlaced(warden, stance, warden.yaw));
}

export function threadglassWardenFootprint(warden: ThreadglassWardenFrame) {
  const tint = warden.state === 'latched' ? p.teal : warden.state === 'primed' ? p.amber : p.chalk;
  const center = { ...warden, y: warden.y + .055 };
  const marked = warden.state === 'primed' || warden.state === 'latched';
  const parts = [craft(warden.x, center.y, warden.z, 2.75, .045, 3.56, p.ink, 'cloth', 'outcrop', warden.yaw),
    ...archiveRing({ ...center, y: center.y + .024 }, 1.84, 1.84, tint, marked ? .128 : .075, 14, marked ? .86 : .6)];
  parts[0].alpha = .37;
  return threadglassGroup('warden-ground-marker', center, parts, true);
}
