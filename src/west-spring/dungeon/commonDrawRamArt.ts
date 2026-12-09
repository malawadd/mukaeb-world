import { shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft } from '../../free-roam/renderers/storybookKit';
import type { Position } from '../../free-roam/sim/types';
import { beam } from './orchardArtKit';
import { commonGroup, commonPlaced, drawGear, drawGroundRing, drawPigment as p } from './commonDrawArtKit';

export type SluiceRamFrame = Position & { heading: number; tell: 'crossing' | 'lifting' | 'clear'; preparation?: number };

const hide = { glow: 0xadecdb, pearl: 0xf0dfae, limestone: 0xbca58a, slate: 0x697e85,
  soft: 0x819693, face: 0x53666b, basalt: 0x364f58, bone: 0xe9c792, rust: 0xae774e };

function horn(side: number, rootY: number, rootZ: number): CubeArt[] {
  const parts: CubeArt[] = [];
  const lug = { x: side * .84, y: rootY + .64, z: rootZ - .14 };
  let previous = lug;
  for (let i = 0; i < 8; i++) {
    const t = (i + 1) / 8, arc = .25 + t * 4.42;
    const tip = { x: side * (.99 + Math.sin(t * Math.PI * .87) * .77),
      y: rootY + .60 + Math.cos(arc) * (.63 - t * .22), z: rootZ + .18 - Math.sin(arc) * (.67 - t * .20) + t * .32 };
    const width = .55 - t * .377, tone = i % 2 ? hide.bone : shade(hide.pearl, 1 - t * .17);
    parts.push({ ...beam(previous, tip, width, width, tone, 'salt'), shape: 'outcrop' });
    previous = tip;
  }
  const ring = commonPlaced(lug, drawGear({ x: 0, y: 0, z: 0 }, .32, .2, p.copper, p.brass, 8), side * Math.PI / 2);
  parts.push(...ring, craft(lug.x, lug.y - .16, lug.z, .39, .51, .56, p.bronze, 'tile', 'dressed', side * .25));
  return parts;
}

function mask(y: number, z: number, tone: number, lowered: number): CubeArt[] {
  const parts: CubeArt[] = [craft(0, y - .34, z - .56, 1.81, .95, 1.18, hide.basalt, 'stone', 'outcrop'),
    { ...craft(0, y - .12, z - .26, 1.68, 1.11, 1.25, hide.slate, 'stone', 'outcrop'), riseZ: -.26 - lowered * .16 },
    { ...craft(0, y - .37, z + .37, 1.35, .74, 1.31, hide.face, 'stone', 'dressed'), riseZ: -.41 },
    { ...craft(0, y + .11, z + .32, 1.17, .38, 1.19, hide.limestone, 'stone', 'outcrop'), riseZ: -.49 },
    craft(0, y - .47, z + .90, 1.11, .38, .53, hide.basalt, 'stone', 'dressed'),
    craft(0, y - .38, z + 1.168, .46, .114, .13, p.jasper, 'tile', 'dressed')];
  for (const side of [-1, 1]) {
    const x = side * .66;
    parts.push(craft(x, y + .25, z + .27, .43, .25, .56, hide.pearl, 'stone', 'outcrop', side * .28),
      craft(x + side * .13, y + .11, z + .48, .31, .22, .32, hide.basalt, 'tile', 'dressed', side * .25),
      craft(x + side * .14, y + .173, z + .573, .212, .127, .14, tone, 'lamp', 'dressed', side * .26),
      { ...craft(side * .58, y - .36, z + .99, .23, .43, .31, hide.bone, 'salt', 'outcrop', side * -.24), riseZ: .19 },
      ...horn(side, y + .02, z - .09));
  }
  return parts;
}

function ramLeg(side: number, front: boolean, stretch: number, phase: number, crouch: number) {
  const z = front ? 1.02 : -1.30;
  const stride = Math.sin(phase) * stretch, step = Math.max(0, Math.cos(phase)) * stretch;
  const hip = { x: side * 1.17, y: 1.87 - crouch * .42, z };
  const shank = { x: side * (front ? 1.57 : 1.43), y: .88 - crouch * .17 + step * .142,
    z: z + stride * .39 + (front ? .37 : -.11) };
  const hoof = { x: side * (front ? 1.66 : 1.45), y: .22 + step * .37, z: z + stride * .71 + (front ? .48 : .27) };
  return [{ ...beam(hip, shank, front ? .91 : .77, .74, hide.soft, 'stone'), shape: 'outcrop' as const },
    { ...beam(shank, hoof, front ? .67 : .60, .59, hide.slate, 'stone'), shape: 'dressed' as const },
    craft(hip.x + side * .16, hip.y -.22, hip.z, .85, .57, .93, hide.limestone, 'stone', 'outcrop', side * .17),
    craft(shank.x, shank.y - .153, shank.z, .74, .225, .60, p.copper, 'tile', 'dressed'),
    craft(hoof.x, hoof.y - .18, hoof.z, .79, .29, .84, hide.basalt, 'stone', 'dressed'),
    ...[-1, 1].map(toe => craft(hoof.x + toe * .17, hoof.y - .135, hoof.z + .309, .303, .235, .31, hide.pearl, 'salt', 'dressed'))];
}

function counterweight(y: number, turn: number, tone: number) {
  const parts = [craft(0, y + .03, -.61, 1.93, .57, 1.43, hide.basalt, 'stone', 'dressed'),
    craft(0, y + .49, -.67, 1.48, .148, 1.31, p.copper, 'tile', 'dressed'),
    craft(0, y + .63, -.69, 1.51, .63, .39, p.teal, 'tile', 'dressed')];
  const cog = drawGear({ x: 0, y: y + .91, z: -.54 }, 1.01, turn, p.bronze, tone, 12);
  for (const side of [-1, 1]) {
    const x = side * 1.27;
    parts.push(craft(x, y -.39, -.64, .61, .46, 1.21, p.teal, 'tile', 'dressed', side * .14),
      ...commonPlaced({ x, y: y -.07, z: -.655 }, drawGear({ x: 0, y: 0, z: 0 }, .51, -turn, p.copper, tone, 8), side * Math.PI / 2));
  }
  return [...parts, ...cog];
}

function tail(y: number, swing: number) {
  const a = { x: 0, y: y - .21, z: -1.60 }, b = { x: swing * .41, y: y -.44, z: -2.19 };
  const end = { x: swing * .89, y: y -.91, z: -2.61 };
  return [{ ...beam(a, b, .71, .58, hide.slate, 'stone'), shape: 'outcrop' as const },
    { ...beam(b, end, .49, .34, hide.limestone, 'stone'), shape: 'outcrop' as const },
    craft(end.x, end.y - .109, end.z, .43, .28, .37, p.bronze, 'tile', 'dressed', swing * .23)];
}

export function sluiceRamArt(frame: SluiceRamFrame, tick: number, reduced: boolean) {
  const crossing = frame.tell === 'crossing', lifting = frame.tell === 'lifting';
  const steady = reduced ? 0 : tick * (crossing ? .235 : .115), anticipation = frame.preparation ?? .7;
  const shoulder = crossing ? .61 : lifting ? .61 * (1 - anticipation) : 0;
  const body = 1.83 - shoulder * .27 + Math.sin(steady * 2) * (crossing ? .051 : .012);
  const snout = body - shoulder * 1.12 + (lifting ? .17 : 0), tone = crossing ? p.red : lifting ? p.amber : hide.glow;
  const boxes: CubeArt[] = [craft(0, body -.61, -.26, 2.93, 1.48, 3.21, hide.basalt, 'stone', 'outcrop'),
    { ...craft(0, body -.21, -.12, 3.08, 1.21, 3.11, hide.slate, 'stone', 'outcrop'), riseZ: .13 },
    { ...craft(0, body + .37, .55, 2.80, .74, 1.55, hide.limestone, 'stone', 'outcrop'), riseZ: -.36 },
    ...counterweight(body + .71, reduced ? .38 : steady * .41, tone),
    ...mask(snout, 1.60 + shoulder * .46, tone, shoulder), ...tail(body + .64, crossing ? Math.sin(steady) * .82 : .07)];
  for (const side of [-1, 1]) {
    const phase = steady + (side > 0 ? 0 : Math.PI), motion = crossing && !reduced ? 1 : 0;
    boxes.push(...ramLeg(side, true, motion, phase, shoulder), ...ramLeg(side, false, motion, phase + Math.PI, shoulder),
      { ...craft(side * 1.22, body + .41, .66, .47, .24, 1.43, p.brass, 'tile', 'dressed', side * .17), riseX: side * -.39 });
  }
  const floor = { ...frame, y: frame.y + .087 };
  const marker = commonGroup('sluice-ram-brake-ring', floor, drawGroundRing(floor, 1.98, 1.81, tone, crossing ? .16 : .105, .77), true);
  return [marker, commonGroup('sluice-ram', { ...frame, y: frame.y + body }, commonPlaced(frame, boxes, frame.heading))];
}
