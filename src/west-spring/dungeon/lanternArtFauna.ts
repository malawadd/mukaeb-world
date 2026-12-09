import { hash, placeBoxes, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft } from '../../free-roam/renderers/storybookKit';
import type { Position } from '../../free-roam/sim/types';
import { beam, inlay } from './orchardArtKit';
import { lanternColors as p, lanternGroup } from './lanternArtKit';
import type { LanternRailGlassback } from './lanternRailState';

export type GlassbackPose = 'idle' | 'walking' | 'listening' | 'locked' | 'charge' | 'opening' | 'calm' | 'hidden';
type Figure = Position & { yaw: number };

function toes(x: number, y: number, z: number, across: number, warm: number): CubeArt[] {
  const forms: CubeArt[] = [craft(x, y, z, .92, .39, .83, p.slate, 'stone', 'outcrop', across * .24),
    craft(x, y + .26, z, .74, .18, .65, warm, 'stone', 'dressed', across * .27)];
  for (let i = 0; i < 3; i++) forms.push(craft(x + across * .125 + (i - 1) * .23, y + .021, z + .37 + i * .043,
    .20, .21, .36, shade(p.cream, .63 + i * .075), 'salt', 'outcrop', across * .25));
  return forms;
}

function legs(tick: number, reduced: boolean, moving: boolean, charge: boolean, low: number): CubeArt[] {
  const parts: CubeArt[] = [], movingFactor = moving && !reduced ? 1 : 0, speed = charge ? .37 : .21;
  for (const side of [-1, 1]) for (const [index, z] of [1.04, .04, -.98].entries()) {
    const gait = Math.sin(tick * speed + index * Math.PI * .91 + (side === 1 ? 0 : Math.PI)) * movingFactor;
    const hip = { x: side * .99, y: 1.43 - low * .27, z };
    const elbow = { x: side * (1.60 + Math.abs(gait) * .09), y: 1.01 + Math.max(0, gait) * .27 - low * .22,
      z: z - .25 + gait * .28 };
    const foot = { x: side * (1.88 + low * .19), y: Math.max(0, gait) * .34 + .038, z: z + gait * .57 + .14 };
    parts.push(beam(hip, elbow, .69, .57, shade(p.ochre, .77), 'stone'),
      beam(elbow, { ...foot, y: foot.y + .27 }, .52, .43, shade(p.cobalt, .66), 'stone'),
      craft(elbow.x, elbow.y - .006, elbow.z, .55, .27, .56, p.teal, 'stone', 'outcrop'),
      ...toes(foot.x, foot.y, foot.z, side, shade(p.teal, .91 + index * .1)));
  }
  return parts;
}

function shell(bob: number, low: number, raised: number, tone: number, open: boolean, angry: boolean) {
  const base = .77 + bob - low * .38, plates: CubeArt[] = [
    craft(0, base, -.27, 2.65, 1.35, 3.69, shade(p.cobalt, .69), 'stone', 'outcrop'),
    craft(0, base + .48, -.37, 2.93, 1.16, 3.19, shade(p.teal, .82), 'stone', 'outcrop'),
    craft(0, base + 1.40, -.54, 1.98, .55, 2.81, shade(tone, .84), 'salt', 'outcrop'),
  ];
  for (const side of [-1, 1]) for (let i = 0; i < 4; i++) {
    const x = side * (1.25 + (open ? .21 : 0) + (i % 2) * .05);
    const y = base + 1.11 + (1 - Math.abs(1.55 - i) / 1.7) * .40 + raised * .11;
    const z = 1.02 - i * .78;
    const pigment = i % 3 === 1 ? p.cobalt : i % 2 ? tone : p.blue;
    plates.push({ ...craft(x, y, z, .84, .48 + hash(i, side, 26) * .23, 1.09, pigment, 'salt', 'outcrop', side * (.20 + i * .07)),
      riseX: side * -.36, riseZ: i % 2 ? .11 : -.16 });
    plates.push(craft(x + side * .194, y + .06, z + .332, .43, .10, .20,
      angry ? p.peril : open && i === 1 ? p.jade : shade(tone, 1.15), 'lamp', 'outcrop', side * .30));
    if (open && i === 1) plates.push(craft(x + side * .29, y - .54, z, .28, .37, .72, p.jade, 'lamp', 'outcrop', side * .22));
  }
  for (let i = 0; i < 5; i++) {
    const x = .17 * Math.sin(i * 2.43), y = base + 1.92, z = .84 - i * .65;
    const size = .31 + hash(i, 61, 42) * .32;
    plates.push({ ...craft(x, y, z, .57 + size, size, .76, shade(tone, .92 + hash(i, 9, 19) * .31),
      'salt', 'outcrop', i % 2 ? .23 : -.21), riseZ: -.28, riseX: i % 2 ? .21 : -.21 });
    plates.push(craft(x + .095, y + size + .028, z - .043, .43 + size * .14, .08, .52,
      i === 2 ? shade(tone, 1.27) : tone, 'salt', 'outcrop', -.17));
  }
  return plates;
}

function head(bob: number, low: number, raised: number, tone: number, angry: boolean, blink: boolean) {
  const y = .85 + bob + raised * .36 - low * .29;
  const pieces: CubeArt[] = [craft(0, y, 1.47, 1.73, 1.04, 1.38, shade(p.teal, .78), 'stone', 'dressed'),
    craft(0, y + .16, 2.14, 1.43, .43, .90, shade(p.cobalt, .64), 'stone', 'outcrop'),
    craft(0, y + .66, 1.98, 1.63, .47, .94, shade(tone, .84), 'salt', 'outcrop'),
    craft(0, y + .195, 2.48, .94, .17, .27, p.slate, 'stone', 'dressed'),
    craft(0, y + .42, 2.60, .79, .13, .086, angry ? p.peril : p.cold, 'lamp', 'dressed'),
  ];
  for (const side of [-1, 1]) {
    const x = side * .571;
    pieces.push(craft(x, y + .574, 2.53, .26, blink ? .058 : .195, .115,
      angry ? p.peril : p.amber, 'lamp', 'dressed'));
    if (!blink) pieces.push(craft(x + side * .03, y + .608, 2.599, .062, .122, .024, p.dark, 'tile', 'dressed'));
    pieces.push(beam({ x: side * .54, y: y + .74, z: 1.88 }, { x: side * 1.04, y: y + 1.34, z: 1.52 },
      .29, .24, shade(tone, 1.08), 'salt'));
    pieces.push(craft(x + side * .16, y + .08, 2.52, .26, .22, .50, shade(p.cream, .91), 'salt', 'outcrop', side * .54));
  }
  return pieces;
}

function tail(tick: number, reduced: boolean, moving: boolean, tone: number, bob: number) {
  const swing = reduced ? 0 : Math.sin(tick * (moving ? .21 : .062)) * (moving ? .17 : .06);
  const parts: CubeArt[] = [];
  for (let i = 0; i < 4; i++) {
    const z = -2.05 - i * .43, y = .82 + bob - i * .13, x = swing * (i + 1);
    parts.push(craft(x, y, z, 1.21 - .20 * i, .44 - .052 * i, .71, shade(p.cobalt, .68), 'stone', 'outcrop', swing),
      craft(x, y + .35 - i * .045, z - .044, .85 - .124 * i, .17, .54, shade(tone, .79 + i * .083), 'salt', 'outcrop', swing));
  }
  return parts;
}

export function glassbackFigure(id: string, at: Figure, size: number, pose: GlassbackPose, tick: number,
  fraction: number, reduced: boolean, tone = p.teal) {
  const charge = pose === 'charge', moving = pose === 'walking' || charge, open = pose === 'opening', angry = charge || pose === 'locked';
  const low = pose === 'hidden' ? .94 : pose === 'calm' || open ? .57 : angry ? .31 : 0;
  const raised = pose === 'listening' ? .63 + fraction * .37 : pose === 'locked' ? .30 : 0;
  const bob = reduced ? 0 : Math.sin(tick * (moving ? .25 : .073)) * (moving ? .08 : .044);
  const blink = !reduced && !angry && tick % 93 > 86;
  const local = [...legs(tick, reduced, moving, charge, low), ...tail(tick, reduced, moving, tone, bob),
    ...shell(bob, low, raised, tone, open, angry), ...head(bob, low, raised, tone, angry, blink)];
  const world: CubeArt[] = [];
  const sink = (pose === 'hidden' ? .82 : 0) * size;
  const bottom = { ...at, y: at.y - sink };
  placeBoxes(world, bottom, local.map(({ x, y, z, w, h, d, riseX, riseZ, ...box }) => ({ ...box,
    x: x * size, y: y * size, z: z * size, w: w * size, h: h * size, d: d * size,
    riseX: riseX === undefined ? undefined : riseX * size, riseZ: riseZ === undefined ? undefined : riseZ * size })));
  return lanternGroup(id, at, world, at.y + size);
}

export function galleryFauna(animals: readonly LanternRailGlassback[], tick: number, reduced: boolean) {
  return animals.flatMap(animal => {
    const adult = animal.id === 'adult', size = adult ? .57 : .39;
    const pose = animal.phase === 'resting' ? 'idle' : animal.phase === 'crossing' ? 'walking'
      : animal.phase === 'sheltered' ? 'hidden' : 'charge';
    const figure = glassbackFigure(`gallery-glassback-${animal.id}`, animal, size, pose, tick + (adult ? 0 : 29), 0,
      reduced, adult ? p.teal : p.jade);
    if (animal.phase !== 'startled') return [figure];
    const startled = inlay(animal, () => .018, p.amber, size * 2.31, 14);
    return [figure, lanternGroup(`gallery-startle-${animal.id}`, animal, startled, .03, true)];
  });
}
