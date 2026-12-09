import { hash, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft } from '../../free-roam/renderers/storybookKit';
import type { Position } from '../../free-roam/sim/types';
import { bellrootLayout, bellrootPoses, type BellrootState } from './bellroot';
import { beam, orchardGroup, orchardPigments as p } from './orchardArtKit';

const band = 0x966a58, oak = 0x734c3f, iron = 0x443b42, ring = 0xbc8b73, root = 0x9a8761, rootShade = 0x7e6c51;
const center = bellrootLayout.center;
const frame = (x: number, y: number, z: number): Position => ({ x: center.x + x, y, z: center.z + z });

function barrel(high: number, angle: number, open: boolean, seated: number) {
  const boxes: CubeArt[] = [];
  const pieces = 14, r = 1.91;
  for (let i = 0; i < pieces; i++) {
    const a = i * Math.PI * 2 / pieces + angle, y = Math.sin(a) * r + high, z = Math.cos(a) * r + center.z;
    const pointN = a + Math.PI / pieces, pointS = a - Math.PI / pieces;
    const slant = r * Math.sin(pointN) - r * Math.sin(pointS);
    const length = Math.abs(r * Math.cos(pointN) - r * Math.cos(pointS));
    const wood = shade(i % 3 ? oak : p.clay, .90 + hash(i, 19, 208) * .28);
    boxes.push({ ...craft(0, y - .18, z, 4.97, .36, Math.max(.35, length + .42), wood, 'timber',
      undefined, 0), riseZ: Math.sign(Math.cos(pointN) - Math.cos(pointS)) * slant * .86 });
    for (const x of [-2.39, -.88, .88, 2.39]) {
      const color = Math.abs(x) > 2 ? band : ring;
      boxes.push({ ...craft(x, y - .147, z, Math.abs(x) > 2 ? .44 : .18, .341, Math.max(.36, length + .47), color, 'tile',
        'dressed'), riseZ: Math.sign(Math.cos(pointN) - Math.cos(pointS)) * slant * .88 });
      if (i % 3 === 0) boxes.push(craft(x, y + .18, z, .12, .135, .13, p.chalk, 'tile', 'dressed'));
    }
  }
  for (const sign of [-1, 1]) {
    const x = sign * 2.57;
    boxes.push(craft(x, high - 1.41, center.z, .40, 2.82, 2.83, iron, 'tile', 'dressed'),
      craft(x + sign * .29, high - 1.21, center.z, .39, 2.42, 2.28, oak, 'timber', 'dressed'),
      craft(x + sign * .51, high - .58, center.z, .50, 1.14, 1.13, p.copper, 'tile', 'dressed'),
      craft(x + sign * .82, high - .29, center.z, .31, .57, .57, ring, 'tile', 'dressed'));
  }
  const drumFace = center.z + 2.11;
  boxes.push(craft(0, high - .37, drumFace, .76, .76, .21, iron, 'tile', 'dressed'),
    craft(0, high - .25, drumFace + .16, .51, .51, .15, p.copper, 'tile', 'dressed'),
    craft(0, high - .13, drumFace + .28, .267, .269, .21, open ? p.glow : p.brass, open ? 'lamp' : 'tile', 'dressed'));
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4 + angle, x = Math.cos(a) * .62, y = high + Math.sin(a) * .62;
    const centerPin = { x: x * .56, y: high + (y - high) * .56, z: drumFace + .18 };
    boxes.push(beam(centerPin, { x, y, z: drumFace + .109 }, .102, .145, band, 'tile'),
      craft(x, y - .058, drumFace + .12, .19, .13, .136, ring, 'tile', 'dressed'));
  }
  for (let brake = 0; brake < 3; brake++) boxes.push(craft((brake - 1) * .54, high - .57, center.z + 2.06, .34,
    .29, .10, brake < seated ? p.glow : open ? p.warning : iron, brake < seated ? 'lamp' : 'tile', 'dressed'));
  return boxes;
}

function arm(side: number, index: number, high: number, lift: number, twist: number, seated: boolean) {
  const offset = (index - 1) * 1.37;
  const shoulder = frame(side * (2.32 + (index === 1 ? .27 : 0)), high - .58 + lift * .18, offset - twist * side * .35);
  const hinge = frame(side * (3.03 + (index === 1 ? .27 : 0)),
    Math.max(.72, high * .44 + lift * .49), offset * 1.23 + twist * side * .40);
  const foot = frame(side * (3.19 + (index === 1 ? .33 : 0)), .31 + lift, offset * 1.49 + twist * side * .68);
  const boxes = [beam(shoulder, hinge, .55, .43, oak), beam(hinge, foot, .54, .45, p.wood),
    beam({ ...shoulder, y: shoulder.y + .105, z: shoulder.z + .14 }, { ...hinge, y: hinge.y + .08, z: hinge.z + .116 },
      .137, .103, root),
    craft(hinge.x, hinge.y - .26, hinge.z, .60, .46, .61, iron, 'tile', 'dressed'),
    craft(hinge.x + side * .33, hinge.y - .007, hinge.z, .11, .19, .19, p.brass, 'tile', 'dressed'),
    craft(foot.x, foot.y - .40, foot.z, .84, .35, .96, iron, 'tile', 'dressed'),
    craft(foot.x, foot.y - .24, foot.z + .30, .76, .21, .46, band, 'tile', 'dressed')];
  if (seated) boxes.push(craft(hinge.x + side * .35, hinge.y + .12, hinge.z, .13, .24, .19, p.glow, 'lamp', 'dressed'));
  return boxes;
}

function tiedRoots(high: number, twist: number, breathing: number) {
  const boxes: CubeArt[] = [];
  for (let vine = 0; vine < 3; vine++) {
    const side = vine % 2 === 0 ? -1 : 1, offset = (vine - 1) * 1.22;
    const path = [frame(offset + side * .43, high + 2.48 + breathing, -.53), frame(offset, high + 1.6, 1.03),
      frame(offset - side * .59 + twist * .22, high + .62, 2.06), frame(offset - side * .69, high - .79, 1.88),
      frame(offset - side * .49, high - 1.65, .84), frame(offset + side * .27, high - 1.73, -.34)];
    for (let i = 1; i < path.length; i++) {
      const wide = .30 + (i > 3 ? .04 : .11) + (vine === 1 ? .09 : 0);
      const start = path[i - 1], end = path[i];
      boxes.push(beam(start, end, wide, wide * .65, i % 2 ? root : rootShade));
      boxes.push(beam({ ...start, z: start.z + .13 }, { ...end, z: end.z + .13 }, wide * .22, .075, shade(root, 1.23)));
    }
  }
  return boxes;
}

export function bellrootMachine(state: BellrootState, reduced: boolean) {
  const { pose, phase, tick, seated } = state;
  const waiting = phase === 'windup' || phase === 'locked';
  const open = phase === 'brake';
  const age = tick - state.phaseStarted;
  const duration = Math.max(1, state.until - state.phaseStarted);
  const progress = Math.min(1, age / duration);
  const inhale = reduced || phase === 'clear' ? 0 : Math.sin(tick * .063) * .043;
  const recoil = phase === 'stomp' && !reduced ? Math.max(0, 1 - age / 18) * Math.sin(age * 1.42) * .162 : 0;
  const y = (phase === 'clear' ? 2.83 : 3.21) + (pose === 1 ? .33 : 0) - (open ? .24 : 0) + inhale + recoil;
  const rotation = pose === 2 ? (open ? 1.29 : waiting ? .33 + progress * .43 : .24) : pose === 1 ? -.22 : .02;
  const aim = state.threat?.to.x ?? bellrootPoses[pose][state.route ?? 'upper'].footing.x;
  const liftedSide = Math.sign(aim) || 1, lifted = pose === 0 ? 2 : pose === 1 ? 0 : 1;
  const lift = waiting ? 1.08 + (reduced ? .19 : progress * .42) : phase === 'stomp' ? Math.max(0, 1 - age / 9) * 1.41 : 0;
  const pieces = [...barrel(y, rotation, open, seated), ...tiedRoots(y, rotation, inhale)];
  for (const side of [-1, 1]) for (let index = 0; index < 3; index++) {
    pieces.push(...arm(side, index, y, liftedSide === side && lifted === index ? lift : 0,
      pose === 1 ? -.64 : pose === 2 ? .38 : 0, index < seated));
  }
  if (phase === 'stomp' && !reduced) for (let i = 0; i < 8; i++) {
    const drift = Math.min(1, age / 30), a = i * 2.18, r = 2.6 + (i % 3) * .23 + drift * 1.89;
    const at = frame(Math.cos(a) * r, .32 + drift * (i % 2 ? .73 : .42), Math.sin(a) * r);
    pieces.push({ ...craft(at.x, at.y, at.z, .19 + drift * .19, .13 + drift * .15, .16, p.sand, 'stone', 'outcrop', a),
      alpha: .80 - drift * .67 });
  }
  return orchardGroup('engine-bellroot-machine', center, pieces, y);
}
