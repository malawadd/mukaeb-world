import { shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft } from '../../free-roam/renderers/storybookKit';
import type { Position } from '../../free-roam/sim/types';
import { beam } from './orchardArtKit';
import { fittedMarsh, marshChevron, marshGroup, marshPigments as p, marshRing } from './marshArtKit';
import { marshWaterLevel } from './marshArtReserve';
import type { MarshHeron, MarshState } from './marshState';

const plumage = { snow: 0xeadfc6, ivory: 0xf4e7cd, grey: 0xc8c3b0, slate: 0x547a80, lagoon: 0x3f7575,
  shadow: 0x555e5b, copper: 0xb18360, beak: 0xcc985c, plume: 0xc9a86a, pupil: 0x363741 };

function waterFeet(resting: boolean, stance: number, flex: number) {
  const boxes: CubeArt[] = [];
  for (const side of [-1, 1]) {
    const lift = Math.max(0, flex * side) * .61, spread = 1.17 + stance * .25;
    const root = { x: side * .58, y: resting ? 1.26 : 2.60 - stance * .19, z: -.19 };
    const bend = { x: side * (spread - .20), y: resting ? .53 : 1.36 + lift * .18, z: -.52 + flex * side * .28 };
    const heel = { x: side * spread, y: .14 + (resting ? 0 : lift), z: .40 + flex * side * .46 };
    boxes.push({ ...beam(root, bend, .345, .241, plumage.grey, 'stone'), shape: 'outcrop' },
      { ...beam(bend, heel, .22, .191, plumage.copper, 'timber'), shape: 'dressed' },
      craft(heel.x, heel.y - .064, heel.z, .35, .158, .39, plumage.copper, 'timber', 'dressed'));
    for (let i = 0; i < 3; i++) {
      const from = { x: heel.x + (i - 1) * .097, y: heel.y + .006, z: heel.z + .07 };
      const to = { x: heel.x + (i - 1) * .25, y: heel.y - .074, z: heel.z + .54 - Math.abs(i - 1) * .141 };
      boxes.push(beam(from, to, .106, .118, shade(plumage.copper, i % 2 ? .88 : 1.13), 'timber'),
        craft(to.x, to.y - .045, to.z + .05, .086, .104, .172, plumage.beak, 'salt', 'outcrop'));
    }
  }
  return boxes;
}

function wingCoat(h: number, spread: number, tick: number, reduced: boolean) {
  const boxes: CubeArt[] = [];
  for (const side of [-1, 1]) {
    const idle = reduced ? 0 : Math.sin(tick * .10 + side * .7) * .051;
    const root = { x: side * .66, y: h + .74, z: .64 };
    for (let i = 0; i < 7; i++) {
      const q = i / 6, span = .44 + spread * (.54 + q * 1.09), y = h + .67 - q * .54;
      const shoulder = { x: side * (1.0 + q * .17 + spread * .60), y: y + idle,
        z: .51 - q * .29 };
      const d = -1.69 - q * .61;
      const tip = { x: side * (.89 + span * (1 - q * .27)), y: y - .47 + q * .27 + idle,
        z: d + spread * .32 };
      const tint = i % 3 ? plumage.ivory : plumage.grey;
      boxes.push({ ...beam(root, shoulder, .59 - q * .14, .254, shade(tint, .96 + q * .062), 'salt'), shape: 'outcrop' },
        { ...beam(shoulder, tip, .46 - q * .16, .166, tint, 'salt'), shape: 'outcrop', riseX: -.22 * side },
        beam({ ...shoulder, y: shoulder.y + .03 }, { ...tip, y: tip.y + .032 }, .095, .062, plumage.snow, 'cloth'));
    }
  }
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * .28;
    boxes.push({ ...beam({ x: x * .66, z: -1.08, y: h + .36 }, { x, z: -2.45 + Math.abs(x) * .42,
      y: h - .11 - spread * .09 }, .317, .164, i % 2 ? plumage.ivory : plumage.grey, 'salt'), shape: 'outcrop' });
  }
  return boxes;
}

function neckLine(h: number, hold: number, spear: number, reach: number, idle: number, resting: boolean) {
  const head = { x: resting ? .34 : 0, y: h + 2.38 - hold * 2.58 - spear * 1.35 + idle * .1,
    z: .75 + hold * .99 + spear * reach };
  const root = { x: 0, y: h + .36, z: .83 };
  const nape = { x: resting ? .33 : 0, y: h + 1.04 - spear * .54, z: .33 + spear * .62 };
  const swoop = { x: resting ? .32 : 0, y: h + 1.82 - hold * 1.45 - spear * 1.31, z: .17 + hold * .46 + spear * 1.60 };
  const chin = { ...head, y: head.y - .28, z: head.z - .39 };
  const points = [root, nape, swoop, chin], neck: CubeArt[] = [];
  for (let i = 1; i < points.length; i++) {
    const tint = i === 2 ? plumage.lagoon : plumage.slate;
    neck.push({ ...beam(points[i - 1], points[i], .79 - i * .12, .34 - i * .065, tint, 'tile'), shape: 'outcrop' },
      beam({ ...points[i - 1], y: points[i - 1].y + .088 }, { ...points[i], y: points[i].y + .098 },
        .27 - i * .036, .11, plumage.grey, 'salt'));
  }
  return { neck, head };
}

function mask(head: Position, low: number, spear: number, hold: number) {
  const { x, y, z } = head, boxes: CubeArt[] = [];
  boxes.push(craft(x, y - .255, z, .811, .68, .801, plumage.ivory, 'salt', 'outcrop'),
    craft(x, y + .263, z - .18, .64, .292, .56, plumage.slate, 'tile', 'outcrop'),
    craft(x, y - .08, z + .373, .45, .36, .372, plumage.snow, 'salt', 'dressed'));
  const base = { x, y: y - .016, z: z + .417 }, hinge = { x, y: y - .087 - spear * .14, z: z + .95 };
  const blade = { x, y: y - .15 - low * .36 - spear * .24, z: z + 1.62 + spear * .13 };
  boxes.push({ ...beam(base, hinge, .36, .224, plumage.beak, 'timber'), shape: 'outcrop' },
    { ...beam(hinge, blade, .192, .121, shade(plumage.beak, 1.20), 'tile'), shape: 'outcrop' },
    beam({ ...base, y: base.y - .095 }, { ...blade, y: blade.y - .058 + hold * .086 }, .101, .067, plumage.pupil, 'tile'));
  for (const side of [-1, 1]) {
    boxes.push(craft(x + side * .322, y + .12, z + .235, .143, .171, .161,
      hold ? p.flame : p.gold, 'lamp', 'dressed'),
    craft(x + side * .372, y + .148, z + .266, .066, .087, .081, plumage.pupil, 'tile', 'dressed'));
    for (let i = 0; i < 3; i++) {
      const bend = { x: x + side * (.22 + i * .12), y: y + .78 + i * .15 + hold * .41, z: z - .70 - i * .13 };
      const tip = { ...bend, x: bend.x + side * .14, y: bend.y + .28 + hold * .18, z: bend.z - .76 - i * .21 };
      boxes.push(beam({ x: x + side * .14, y: y + .37, z: z - .24 }, bend, .048, .063, plumage.plume, 'cloth'),
        beam(bend, tip, .045, .054, plumage.ivory, 'cloth'));
    }
  }
  return boxes;
}

function body(state: MarshState, reduced: boolean) {
  const { heron, tick } = state, mode = heron.mode;
  const tell = mode === 'telltale', striking = mode === 'striking', resting = mode === 'resting';
  const moving = mode === 'stalking' || mode === 'recovering';
  const hold = tell ? .58 + .42 * (1 - Math.min(1, Math.max(0, (heron.until - tick) / 79))) : striking ? .43 : moving ? .22 : 0;
  const spear = striking ? .91 + .09 * (1 - Math.min(1, Math.max(0, (heron.until - tick) / 30))) : 0;
  const spread = tell ? .46 + hold * .23 : striking ? .71 : moving ? .14 : .05;
  const idle = reduced ? 0 : Math.sin(tick * .10), stride = reduced || !moving ? 0 : Math.sin(tick * .167) * .56;
  const h = (resting ? 1.19 : 2.88) - hold * .22 - spear * .26 + idle * .052;
  const reach = heron.target ? Math.min(3.25, Math.max(.91, aimDistance(heron, heron.target) * .83)) : 1.58;
  const { neck, head } = neckLine(h, hold, spear, reach, idle, resting);
  const boxes: CubeArt[] = [craft(0, h - .48, -.41, 2.73, 1.12, 3.03, plumage.grey, 'salt', 'outcrop'),
    craft(0, h - .20, -.16, 2.53, 1.21, 2.55, plumage.snow, 'salt', 'outcrop'),
    craft(0, h -.20, .79, 1.46, .71, 1.46, plumage.shadow, 'stone', 'outcrop'),
    ...waterFeet(resting, hold, stride), ...wingCoat(h, spread, tick, reduced), ...neck,
    ...mask(head, hold, spear, tell ? hold : 0)];
  const target = heron.target;
  const yaw = target && aimDistance(heron, target) > .06 ? Math.atan2(target.x - heron.x, target.z - heron.z) : heron.yaw;
  return marshGroup('root-heron', { ...heron, y: heron.y + h * .62 }, fittedMarsh(heron, boxes, yaw));
}

const aimDistance = (a: Position, b: Position) => Math.hypot(a.x - b.x, a.z - b.z);

function strikeRipple(heron: MarshHeron, tick: number, reduced: boolean) {
  if (!heron.target || (heron.mode !== 'telltale' && heron.mode !== 'striking')) return [];
  const { target } = heron, strike = heron.mode === 'striking';
  const at = { ...target, y: marshWaterLevel + .135 }, tint = strike ? p.peril : p.flame;
  const radius = reduced ? 2.94 : 1.68 + (tick % 53) * .051;
  const boxes = [...marshRing(at, 5.15, 5.15, tint, .173, 25),
    ...marshRing(at, radius, radius, p.foam, .098, 15).map(piece => ({ ...piece, alpha: .63 })),
    ...marshRing(at, .64, .64, tint, .136, 10)];
  if (strike && !reduced) {
    for (let i = 0; i < 9; i++) {
      const yaw = i * .77, step = ((tick + i * 7) % 32) / 31;
      const x = Math.cos(yaw) * step * 2.6 + target.x, z = Math.sin(yaw) * step * 2.6 + target.z;
      boxes.push({ ...craft(x, .092 + Math.sin(step * Math.PI) * 1.24, z, .246, .107, .19, p.foam, 'lamp', 'outcrop'), alpha: 1 - step * .77 });
    }
  }
  for (const sign of [-1, 1]) boxes.push(...marshChevron({ ...at, x: at.x + sign * 1.9 }, sign * Math.PI / 2, .63, tint));
  return [marshGroup('heron-locked-strike-ripple', { ...at, z: at.z + 1.35 }, boxes)];
}

export function marshHeronArt(state: MarshState, reduced: boolean) {
  return [body(state, reduced), ...strikeRipple(state.heron, state.tick, reduced)];
}
