import { placeBoxes, shade, type CubeArt } from '../../free-roam/renderers/cubeArt';
import { craft } from '../../free-roam/renderers/storybookKit';
import type { Point, Position } from '../../free-roam/sim/types';
import { sweepRadius, type KilnState } from './kilnTrial';
import { vaultGroup } from './vaultStone';

const obsidian = 0x373041, coal = 0x4c434b, russet = 0x995752, clay = 0xc67b5b, dragon = 0xe79c68;
const bright = 0xffc767, danger = 0xf17f62, mint = 0x77dbcf;

function joined(a: Position, b: Position, width: number, depth: number, color: number, lit = false): CubeArt {
  const dx = b.x - a.x, dz = b.z - a.z;
  return { ...craft((a.x + b.x) * .5, (a.y + b.y) * .5 - depth * .5, (a.z + b.z) * .5,
    width, depth, Math.hypot(dx, dz) + .083, color, lit ? 'lamp' : 'tile', 'outcrop', Math.atan2(dx, dz)), riseZ: b.y - a.y };
}

function wing(side: number, stroke: number, fold: number, warming: boolean) {
  const joint = { x: .52 * side, y: .10, z: .30 };
  const elbow = { x: (1.30 - fold * .32) * side, y: .21 + stroke * .53, z: .13 };
  const wrist = { x: (2.13 - fold * .48) * side, y: stroke * .85, z: -.02 - fold * .18 };
  const pin = { x: (2.87 - fold * .70) * side, y: stroke * 1.31 - .19, z: -.65 - fold * .18 };
  const pieces = [joined(joint, elbow, .51, .22, coal), joined(elbow, wrist, .43, .15, russet), joined(wrist, pin, .32, .10, clay)];
  for (let i = 0; i < 5; i++) {
    const a = i / 5, b = 1 - a * .34;
    const u = {
      x: side * (.82 + i * .36 - fold * a * .41), y: .10 + stroke * (.27 + a * .83), z: .07 - a * .44,
    };
    const v = { x: u.x + side * (.31 + a * .31), y: u.y - .18 + stroke * .26, z: u.z - b * (1.1 + fold * .22) };
    pieces.push(joined(u, v, .38 - a * .12, .082, shade(i % 2 ? russet : clay, .92 + a * .24)));
    if (i > 1) pieces.push(joined({ ...v, z: v.z + .24, y: v.y + .05 }, { ...v, z: v.z - .09, y: v.y - .02 },
      .123, .068, warming ? bright : dragon, warming));
  }
  pieces.push(craft(wrist.x, wrist.y - .11, wrist.z + .14, .16, .21, .39, dragon, 'tile', 'outcrop', -.28 * side));
  return pieces;
}

function cinderwing(state: KilnState, reduced: boolean) {
  const { cinderwing: animal, tick } = state;
  const age = tick - animal.since, warning = animal.behavior === 'warning', diving = animal.behavior === 'sweeping';
  const riding = animal.behavior === 'riding';
  const flap = reduced ? 0 : Math.sin(tick * (diving ? .30 : warning ? .15 : .096));
  const lift = reduced ? 0 : Math.sin(tick * .12) * .09;
  const fold = diving ? .69 : warning ? .37 : riding ? .14 : 0;
  const pitch = diving ? -.31 : warning ? .20 : 0;
  const surge = warning || diving;
  const boxes: CubeArt[] = [craft(0, -.19 + lift, -.04, .94, .68, 1.57, obsidian, 'tile', 'outcrop'),
    { ...craft(0, .19 + lift, 0, .82, .36, 1.44, russet, 'tile', 'outcrop'), riseZ: pitch },
    craft(0, .17 + lift + pitch, .69, .71, .53, .72, clay, 'tile', 'outcrop'),
    craft(0, .07 + lift + pitch, 1.13, .34, .20, .39, bright, 'tile', 'outcrop'),
    craft(0, -.23 + lift, .49, .38, .39, .52, surge ? bright : 0x947079, surge ? 'lamp' : 'tile', 'outcrop')];
  for (const side of [-1, 1]) {
    boxes.push(...wing(side, flap * (diving ? .21 : .47), fold, surge));
    boxes.push(craft(.255 * side, .44 + lift + pitch, .98, .113, .104, .094, bright, 'lamp', 'dressed'),
      { ...craft(.225 * side, .56 + lift, .66, .18, .37, .35, clay, 'tile', 'outcrop'), riseZ: -.20 });
    const fan = reduced ? .17 : .17 + flap * .071;
    boxes.push(joined({ x: .12 * side, y: -.02, z: -.67 }, { x: side * (.5 + fan), y: -.05, z: -1.64 },
      .21, .098, russet), joined({ x: .30 * side, y: -.04, z: -1.42 }, { x: .73 * side, y: -.11, z: -2.01 },
      .13, .055, dragon));
  }
  if (surge && !reduced) {
    for (let i = 0; i < 5; i++) {
      const trail = (age % 18 + i * .6) * .029;
      boxes.push(craft((i % 2 * 2 - 1) * (.31 + i * .11), -.44 - trail, -.96 - i * .25 - trail,
        .12 - i * .011, .09, .15, i < 2 ? bright : danger, 'lamp', 'outcrop'));
    }
  }
  const world: CubeArt[] = [];
  placeBoxes(world, animal, boxes);
  return vaultGroup('kiln-cinderwing', animal.x, animal.z, world, animal.y);
}

function mark(a: Point, b: Point, width: number, tint: number, alpha: number, y = .045): CubeArt {
  const dx = b.x - a.x, dz = b.z - a.z;
  return { ...craft((a.x + b.x) * .5, y, (a.z + b.z) * .5, width, .019, Math.hypot(dx, dz) + .021,
    tint, 'lamp', 'dressed', Math.atan2(dx, dz)), alpha };
}

function warning(state: KilnState, reduced: boolean) {
  const { behavior, origin, target, since } = state.cinderwing;
  if (behavior !== 'warning' && behavior !== 'sweeping') return [];
  const dx = target.x - origin.x, dz = target.z - origin.z, run = Math.hypot(dx, dz) || 1;
  const nx = dz / run, nz = -dx / run, hot = behavior === 'sweeping';
  const tint = hot ? danger : bright;
  const opacity = hot ? .38 : reduced ? .175 : .13 + .10 * (state.tick - since) / 92;
  const boxes = [mark(origin, target, sweepRadius * 2, tint, opacity)];
  for (const side of [-1, 1]) {
    const r = sweepRadius * side;
    boxes.push(mark({ x: origin.x + nx * r, z: origin.z + nz * r }, { x: target.x + nx * r, z: target.z + nz * r }, .086, tint, .86));
  }
  for (let i = 1; i < 11; i++) {
    const p = { x: origin.x + dx * i / 11, z: origin.z + dz * i / 11 };
    const tip = { x: p.x + dx * .034, z: p.z + dz * .034 };
    for (const side of [-1, 1]) boxes.push(mark({ x: p.x + nx * .63 * side, z: p.z + nz * .63 * side }, tip, .09, tint, .72));
  }
  return [{ ...vaultGroup('kiln-sweep-trace', (origin.x + target.x) * .5, (origin.z + target.z) * .5, boxes), groundEffect: true }];
}

function wardRings(state: KilnState) {
  return Object.entries(state.wards).flatMap(([id, ward]) => {
    if (state.tick >= ward.until) return [];
    const radius = Math.max(ward.radius, .74), boxes: CubeArt[] = [];
    const n = 18;
    for (let i = 0; i < n; i++) {
      const a = Math.PI * 2 * i / n, b = a + Math.PI * 2 / n;
      const p = { x: ward.x + Math.cos(a) * radius, z: ward.z + Math.sin(a) * radius };
      const q = { x: ward.x + Math.cos(b) * radius, z: ward.z + Math.sin(b) * radius };
      boxes.push(mark(p, q, .068, mint, .77, .12));
      if (i % 3 === 0) boxes.push({ ...craft(p.x, .11, p.z, .09, .33, .09, mint, 'lamp', 'outcrop'), alpha: .64 });
    }
    return [{ ...vaultGroup(`kiln-ward-${id}`, ward.x, ward.z, boxes), groundEffect: true }];
  });
}

export function kilnCreatureArt(state: KilnState, reduced: boolean) {
  return [...warning(state, reduced), ...wardRings(state), ...(state.cinderwing.behavior === 'gone' ? [] : [cinderwing(state, reduced)])];
}
