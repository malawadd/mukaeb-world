import { placeBoxes, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft, type PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Point, Position } from '../../free-roam/sim/types';
import { bossBaitPad, bossConductorSites, bossStrikeReach, bossWave, type BossState } from './boss';
import { vaultGroup } from './vaultStone';

const plates = { basalt: 0x42383e, shadow: 0x322732, scale: 0x695357, copper: 0xb97755, polished: 0xe19a55, ivory: 0xeeaf71,
  core: 0xc9ff70, blue: 0x61e3d8, ember: 0xf47b55, flare: 0xffc47b };

function connection(a: Position, b: Position, width: number, height: number, tint: number): CubeArt {
  const dx = b.x - a.x, dz = b.z - a.z, run = Math.hypot(dx, dz);
  return { ...craft((a.x + b.x) * .5, (a.y + b.y - height) * .5, (a.z + b.z) * .5, width, height,
    Math.max(.18, run + .24), tint, 'stone', 'outcrop', Math.atan2(dx, dz)), riseZ: b.y - a.y };
}

function backPlates(bob: number, turn: number, exposed: boolean) {
  const boxes: CubeArt[] = [];
  for (let row = 0; row < 4; row++) {
    const z = 1.12 - row * .73;
    for (let col = -2; col <= 2; col++) {
      const edge = Math.abs(col), x = .63 * col + (col < 0 ? -1 : 1) * (edge ? turn * .22 : 0);
      const y = 2.09 - edge * .15 + (row % 3 === 1 ? .11 : 0) + bob;
      const pigment = col === 0 || (row + col) % 3 === 0 ? plates.copper : plates.scale;
      boxes.push({ ...craft(x, y, z, .71 + edge * .09, .35 + edge * .07, .94,
        shade(pigment, .94 + (row % 3) * .07), 'stone', 'outcrop', col * .108), riseX: -.16 * col });
      if (edge === 1 || col === 0) boxes.push({ ...craft(x + col * .045, y + .25, z + .31, .43 + .075 * edge, .16,
        .27, pigment === plates.copper ? plates.polished : plates.copper, 'tile', 'outcrop', col * .15), riseX: -.10 * col });
    }
  }
  for (const side of [-1, 1]) {
    const x = side * (1.62 + (exposed ? .19 : 0));
    boxes.push({ ...craft(x, 1.59 + bob + turn * .10, .97, .90, .73, 1.29,
      plates.copper, 'stone', 'outcrop', side * .29), riseX: -.25 * side },
      { ...craft(x + side * .14, 1.89 + bob + turn * .10, 1.14, .61, .43, .87,
        plates.polished, 'tile', 'outcrop', side * .34), riseX: -.19 * side });
  }
  return boxes;
}

function limbs(tick: number, gait: number, bob: number, kneel: number) {
  const boxes: CubeArt[] = [];
  for (const side of [-1, 1]) for (const fore of [-1, 1]) {
    const movement = Math.sin(tick * .215 + (side === fore ? 0 : Math.PI)) * gait;
    const pad = { x: side * (1.57 + (fore === 1 ? .20 : 0)), y: .20 + Math.max(0, movement) * .23,
      z: fore * 1.07 + movement * .59 + (fore === 1 ? kneel * .45 : 0) };
    const elbow = { x: side * 1.79, y: .86 + bob * .4 - kneel * .13, z: fore * .96 - movement * .20 };
    const collar = { x: side * 1.14, y: 1.55 + bob, z: fore * .80 };
    boxes.push(connection(collar, elbow, .80, .57, plates.basalt), connection(elbow, pad, .58, .38, plates.scale),
      craft(pad.x, pad.y - .13, pad.z + .1, .69, .25, .79, plates.basalt, 'stone', 'outcrop'),
      craft(elbow.x + side * .12, elbow.y - .01, elbow.z + .13, .45, .26, .59, plates.copper, 'tile', 'outcrop'));
    for (let toe = -1; toe <= 1; toe++) boxes.push(craft(pad.x + toe * .185, pad.y - .15, pad.z + .53, .16, .20,
      .28, shade(plates.ivory, .92 + .04 * toe), 'tile', 'outcrop', toe * .16));
  }
  return boxes;
}

function bossHead(y: number, z: number, bright: boolean, waking: number) {
  const boxes: CubeArt[] = [craft(0, y, z, 1.61, .85, 1.38, plates.basalt, 'stone', 'outcrop'),
    craft(0, y + .40, z + .13, 1.47, .51, 1.01, plates.scale, 'stone', 'outcrop'),
    craft(0, y - .05, z + .57, 1.27, .43, .71, plates.shadow, 'stone', 'dressed'),
    craft(0, y + .46, z + .57, .61, .43, .83, plates.copper, 'tile', 'outcrop')];
  for (const side of [-1, 1]) {
    const x = side * .55, brow = { x, y: y + .62, z: z + .32 };
    const mid = { x: x * 1.47, y: y + 1.21, z: z + .72 + waking * .06 };
    const tip = { x: x * 1.66, y: y + 1.63, z: z + 1.09 + waking * .15 };
    boxes.push(connection(brow, mid, .36, .31, plates.polished), connection(mid, tip, .28, .22, plates.ivory),
      craft(x, y + .33, z + .72, .275, .164, .089, bright ? plates.ember : plates.core, 'lamp', 'outcrop'),
      craft(x, y + .26, z + .71, .341, .086, .091, plates.basalt, 'stone', 'dressed'),
      { ...craft(x, y + .36, z + .79, .093, .124, .027, plates.shadow, 'stone'), riseX: -.1 * side });
  }
  return boxes;
}

export function guardianFigure(state: BossState, reduced: boolean): PropGroup {
  const { phase, tick, x, z, yaw } = state;
  const age = (tick - state.phaseStarted) / 60;
  const dropped = phase === 'defeated', exposed = phase === 'exposed';
  const charge = phase === 'charge', kneeling = phase === 'locked' || phase === 'windup';
  const gait = dropped ? 0 : charge ? 1.24 : phase === 'recover' ? .8 : phase === 'sweep' ? .38 : 0;
  const breath = reduced ? 0 : Math.sin(tick * .058) * .068 + Math.abs(gait * Math.sin(tick * .216)) * .10;
  const kneel = dropped ? 1.4 : exposed ? .85 : kneeling ? Math.min(1, .2 + age * .7) : 0;
  const y = breath - kneel * .25;
  const headZ = 1.46 + (charge || kneeling ? .30 : -.06);
  const body: CubeArt[] = [craft(0, .77 + y, .04, 2.86, 1.25, 3.61, plates.shadow, 'stone', 'outcrop'),
    craft(0, 1.29 + y, -.12, 3.17, 1.06, 3.24, plates.basalt, 'stone', 'outcrop'),
    craft(0, .54 + y, -.23, 2.34, .40, 2.96, plates.scale, 'stone', 'outcrop'),
    ...backPlates(y, reduced ? 0 : gait, exposed), ...limbs(reduced ? 0 : tick, reduced ? 0 : gait, y, kneel),
    ...bossHead(.84 + y - kneel * .28, headZ, phase === 'locked' || charge, gait)];

  const fold = reduced ? 0 : Math.sin(tick * .085) * .25;
  for (let i = 0; i < 4; i++) {
    const z = -1.48 - i * .41;
    body.push({ ...craft(fold * (i * .25), .78 + y - i * .17, z, .85 - i * .13, .63 - i * .095,
      .63 - i * .055, i % 2 ? plates.copper : plates.scale, 'stone', 'outcrop', fold * .14), riseZ: .21 });
  }
  const coilY = 1.13 + y, coilZ = headZ - .3;
  body.push(craft(0, coilY - .45, coilZ, 1.31, .91, .52, plates.copper, 'tile', 'dressed'));
  const part = exposed ? (reduced ? .75 : .75 + Math.sin(tick * .119) * .16) : .48;
  body.push(craft(0, coilY - part * .41, coilZ + .22, part * 1.13, part, .19,
    dropped ? plates.blue : exposed ? plates.core : plates.shadow, exposed || dropped ? 'lamp' : 'stone', 'outcrop'));
  if (exposed) for (let i = 0; i < 7; i++) {
    const a = i * Math.PI * 2 / 7 + (reduced ? 0 : tick * .049);
    body.push(craft(Math.cos(a) * .61, coilY + Math.sin(a) * .55, coilZ + .37, .19, .17, .11, plates.core, 'lamp', 'outcrop'));
  }
  const boxes: CubeArt[] = [];
  placeBoxes(boxes, { x, y: 0, z, yaw }, body);
  return vaultGroup('guardian', x, z, boxes, 1.0);
}

function axialMark(a: Point, b: Point, width: number, alpha: number, tint: number): CubeArt {
  const dx = b.x - a.x, dz = b.z - a.z;
  return { ...craft((a.x + b.x) * .5, .026, (a.z + b.z) * .5, width, .026,
    Math.hypot(dx, dz) + .016, tint, 'lamp', 'dressed', Math.atan2(dx, dz)), alpha };
}

function warning(state: BossState) {
  const wave = bossWave(state);
  if (wave) {
    const boxes: CubeArt[] = [], { x, z } = state.origin;
    for (let i = 0, count = 48; i < count; i++) {
      const a = i * Math.PI * 2 / count, b = (i + 1) * Math.PI * 2 / count, t = (a + b) * .5 - wave.protectedYaw;
      const safe = Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) < wave.protectedAngle;
      const start = { x: x + Math.sin(a) * wave.radius, z: z + Math.cos(a) * wave.radius };
      const end = { x: x + Math.sin(b) * wave.radius, z: z + Math.cos(b) * wave.radius };
      boxes.push(axialMark(start, end, safe ? .09 : wave.dangerous ? .69 : .19,
        safe ? .48 : wave.dangerous ? .83 : .75, safe ? plates.blue : wave.dangerous ? plates.ember : plates.flare));
    }
    for (const side of [-1, 1]) {
      const a = wave.protectedYaw + side * wave.protectedAngle;
      boxes.push(axialMark(state.origin, { x: x + 11.8 * Math.sin(a), z: z + 11.8 * Math.cos(a) }, .07, .44, plates.blue));
    }
    return [{ ...vaultGroup('guardian-sweep-mark', x, z, boxes), groundEffect: true }];
  }
  if (!['windup', 'locked', 'charge'].includes(state.phase)) return [];
  const from = state.from, to = state.target;
  const span = Math.hypot(to.x - from.x, to.z - from.z) || 1;
  const nx = (to.z - from.z) / span, nz = -(to.x - from.x) / span;
  const locked = state.phase !== 'windup', tint = locked ? plates.ember : plates.flare;
  const boxes: CubeArt[] = [axialMark(from, to, 2.47, locked ? .41 : .13, tint)];
  for (const side of [-1, 1]) {
    boxes.push(axialMark({ x: from.x + nx * 1.23 * side, z: from.z + nz * 1.23 * side },
      { x: to.x + nx * 1.23 * side, z: to.z + nz * 1.23 * side }, .085, locked ? .96 : .66, tint));
  }
  for (let i = 2; i < 11; i++) {
    const ax = from.x + (to.x - from.x) * i / 11, az = from.z + (to.z - from.z) * i / 11;
    const bx = ax + (to.x - from.x) * .055, bz = az + (to.z - from.z) * .055;
    boxes.push(axialMark({ x: ax + nx * .42, z: az + nz * .42 }, { x: bx, z: bz }, .082, locked ? .83 : .38, tint),
      axialMark({ x: ax - nx * .42, z: az - nz * .42 }, { x: bx, z: bz }, .082, locked ? .83 : .38, tint));
  }
  return [{ ...vaultGroup('guardian-charge-mark', (from.x + to.x) * .5, (from.z + to.z) * .5, boxes), groundEffect: true }];
}

function conductorArt(state: BossState, reduced: boolean) {
  return bossConductorSites(state).map(({ id, x, z, active, primed }) => {
    const width = active ? 1.21 : .90, tint = primed ? plates.core : active ? plates.blue : 0x678188;
    const boxes = [craft(x, .005, z, width + .48, .17, width + .48, plates.scale, 'stone', 'dressed'),
      craft(x, .19, z, width, .21, width, plates.polished, 'tile', 'dressed'),
      craft(x, .40, z, .71, 1.46, .71, plates.basalt, 'stone', 'outcrop'),
      craft(x, .79, z, .72, .18, .72, plates.copper, 'tile', 'dressed'),
      craft(x, 1.52, z, .86, .15, .86, plates.polished, 'tile', 'dressed'),
      craft(x, 1.71 + (reduced ? 0 : Math.sin(state.tick * .09) * .065), z, .40, .63, .39, tint,
        active ? 'lamp' : 'tile', 'outcrop')];
    for (const side of [-1, 1]) {
      boxes.push(craft(x + side * .37, .67, z, .058, .61, .16, tint, active ? 'lamp' : 'tile', 'dressed'),
        craft(x, .67, z + side * .37, .161, .61, .058, tint, active ? 'lamp' : 'tile', 'dressed'));
    }
    return vaultGroup(`conductor-${id}`, x, z, boxes, .55);
  });
}

function footing(state: BossState): PropGroup[] {
  if (state.phase === 'exposed') {
    const { x, z } = state;
    const boxes = Array.from({ length: 24 }, (_, i) => {
      const yaw = i * Math.PI / 12;
      return craft(x + Math.sin(yaw) * bossStrikeReach, .045, z + Math.cos(yaw) * bossStrikeReach,
        .35, .035, .09, plates.core, 'lamp', 'dressed', yaw);
    });
    return [{ ...vaultGroup('guardian-coil-response', x, z, boxes), groundEffect: true }];
  }
  if (state.phase !== 'windup' && state.phase !== 'idle' && state.phase !== 'recover') return [];
  const { x, z, width, depth, yaw } = bossBaitPad(state), boxes: CubeArt[] = [];
  placeBoxes(boxes, { x, z, y: 0, yaw }, [
    { ...craft(0, .041, 0, width, .039, depth, plates.flare, 'tile', 'dressed'), alpha: .54 },
    ...[-1, 1].flatMap(sign => [craft(sign * width * .5, .085, 0, .077, .042, depth, plates.ivory, 'lamp'),
      craft(0, .085, sign * depth * .5, width, .042, .077, plates.ivory, 'lamp')]),
  ]);
  return [{ ...vaultGroup('guardian-bait-pad', x, z, boxes), groundEffect: true }];
}

export function guardianArt(state: BossState, reduced: boolean): PropGroup[] {
  return [...footing(state), ...warning(state), ...conductorArt(state, reduced), guardianFigure(state, reduced)];
}
