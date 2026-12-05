import { clamp, fill, mix, offset, ring, stroke } from './art';
import type { EffectContext, Phase, Vec3 } from './model';

const amber = 0xeaa35e;
const bronze = 0x9a542f;
const ivory = 0xfff4d8;
const sand = 0xbd8552;
const shale = 0x82603f;

export type StrikeLook = {
  color: number;
  core: number;
  tail: number;
  breadth: number;
  energy: number;
  shape: 'sweep' | 'thrust' | 'chop' | 'spin' | 'bash' | 'punch';
};

export function crossedSparks(ctx: EffectContext, at: Vec3, age: number, color: number, core: number, energy = 1) {
  if (age < 0 || age > 1) return;
  const count = ctx.reduced ? 4 : 8;
  const spread = (age * .75 + .24) * energy;
  const life = (1 - age) ** 1.4;
  for (let n = 0; n < count; n++) {
    const angle = n * 2.399 + .32;
    const ray = offset(at, Math.cos(angle) * spread, Math.sin(angle) * spread, Math.sin(angle * 2) * spread * .44);
    const root = mix(at, ray, .43 + .32 * age);
    const tip = mix(root, ray, .66 + .3 * (1 - age));
    const radius = .028 * (1.45 - age) * energy;
    fill(ctx, 'impact', [root, offset(mix(root, tip, .66), radius, 0, 0), tip,
      offset(mix(root, tip, .66), -radius, 0, 0)], n % 3 ? color : core, life);
    stroke(ctx, 'impact', [root, tip], n % 2 ? core : color, radius * .66, life * .78);
  }
  if (age < .25) smallGlint(ctx, 'impact', at, energy * (.23 - age * .34), core, life * .94);
}

export function smallGlint(ctx: EffectContext, phase: Phase, at: Vec3, size: number, color: number, alpha: number) {
  const vertical = [offset(at, 0, size), offset(at, size * .15, 0), offset(at, 0, -size), offset(at, -size * .15, 0)];
  const lateral = [offset(at, 0, size * .15), offset(at, size * .57, 0), offset(at, 0, -size * .15), offset(at, -size * .57, 0)];
  fill(ctx, phase, vertical, color, alpha);
  fill(ctx, phase, lateral, color, alpha);
  stroke(ctx, phase, [offset(at, 0, 0, -size * .45), offset(at, 0, 0, size * .45)], color, size * .13, alpha * .7);
}

export function grit(ctx: EffectContext, at: Vec3, age: number, strength = 1, color = sand, phase: Phase = 'aftermath') {
  if (age < 0 || age > 1) return;
  const count = ctx.reduced ? 4 : 9;
  for (let i = 0; i < count; i++) {
    const direction = i * 2.399;
    const density = .75 + ((i * 3) % 7) * .062;
    const spread = (age * .68 + .2) * strength * density;
    const point = offset(at, Math.sin(direction) * spread,
      Math.sin(Math.PI * age) * (.2 + (i % 4) * .07) * strength, Math.cos(direction) * spread);
    const size = (.083 + (i % 3) * .021) * (1 - age * .72) * strength;
    const alpha = (1 - age) * (ctx.reduced ? .32 : .48);
    fill(ctx, phase, [
      offset(point, -size, 0, 0), offset(point, -size * .55, size * .72, -.08),
      offset(point, size * .61, size * .83, 0), offset(point, size, 0, .03), offset(point, 0, -size * .24, .03),
    ], i % 3 ? color : ivory, alpha);
  }
}

export function floorFractures(ctx: EffectContext, at: Vec3, age: number, radius: number, color = amber) {
  if (age < 0 || age > 1) return;
  const spread = radius * (.5 + age * .45);
  const count = ctx.reduced ? 4 : 7;
  for (let i = 0; i < count; i++) {
    const angle = i * 2 * Math.PI / count + .23;
    const s = Math.sin(angle), c = Math.cos(angle);
    const tip = offset(at, s * spread, 0, c * spread);
    const elbow = offset(at, s * spread * .58 + c * .17, 0, c * spread * .58 - s * .17);
    const root = offset(at, s * spread * .22, 0, c * spread * .22);
    stroke(ctx, 'aftermath', [root, elbow, tip], shale, .045, (1 - age) * .8, 'ground');
    if (i % 2 === 0) stroke(ctx, 'aftermath', [root, elbow], color, .025, (1 - age) * .65, 'ground');
  }
}

export function groundContact(ctx: EffectContext, at: Vec3, age: number, strength: number, fracture = false) {
  if (age < 0 || age > 1) return;
  const ground: Vec3 = [at[0], .025, at[2]];
  ring(ctx, 'aftermath', ground, (.23 + age * .72) * strength, amber, .035, (1 - age) * .47, 8);
  if (fracture) floorFractures(ctx, ground, age, strength);
  grit(ctx, ground, age, strength, fracture ? bronze : sand);
}

function shieldRim(ctx: EffectContext, at: Vec3, amount: number, color: number, alpha: number) {
  const w = amount * .47, h = amount * .58;
  stroke(ctx, 'travel', [
    offset(at, -w, h * .56), offset(at, -w * .6, h), offset(at, w * .54, h), offset(at, w, h * .64),
    offset(at, w * .82, -h * .43), offset(at, 0, -h), offset(at, -w * .75, -h * .43), offset(at, -w, h * .56),
  ], color, .045, alpha);
}

export function trail(ctx: EffectContext, start: number, finish: number, look: StrikeLook) {
  const frame = Math.min(finish, ctx.frame);
  if (frame < start || ctx.frame - finish > look.tail) return;
  const earliest = Math.max(start - 1, ctx.frame - look.tail);
  const active = 1 - clamp((ctx.frame - finish) / look.tail);

  if (look.shape === 'bash' || look.shape === 'punch') {
    const pick = look.shape === 'bash' ? 'shield' : 'hand';
    const point = ctx.atFrame(frame)[pick];
    const behind = ctx.atFrame(earliest)[pick];
    const mid = mix(behind, point, .46);
    const size = look.breadth * .35;
    for (let index = 0; index < (ctx.reduced ? 2 : 4); index++) {
      const radius = index * 2.399;
      const x = Math.cos(radius) * size, y = Math.sin(radius) * size;
      const tip = offset(point, x * .42, y * .42, 0);
      fill(ctx, 'travel', [offset(behind, x, y), offset(mid, x + .06, y + .041), tip, offset(mid, x - .026, y - .035)],
        index % 2 ? look.core : look.color, active * .55);
    }
    if (look.shape === 'bash') shieldRim(ctx, point, .95 + (1 - active) * .42, look.core, active * .74);
    return;
  }

  const intervals = ctx.reduced ? 3 : 7;
  if (ctx.frame === start) smallGlint(ctx, 'travel', ctx.atFrame(frame).tip, .11, look.core, .60);
  for (let i = 0; i < intervals; i++) {
    const recent = earliest + (frame - earliest) * (i + 1) / intervals;
    const older = earliest + (frame - earliest) * i / intervals;
    const a = ctx.atFrame(older), b = ctx.atFrame(recent);
    const taper = .2 + i / intervals * .8;
    const opacity = active * (.21 + .46 * taper);
    const baseA = mix(a.tip, a.hilt, look.breadth * (.60 + .32 * taper));
    const baseB = mix(b.tip, b.hilt, look.breadth * (.60 + .39 * taper));
    if (recent > older) {
      fill(ctx, 'travel', [baseA, a.tip, b.tip, baseB], look.color, opacity * .66);
      fill(ctx, 'travel', [mix(baseA, a.tip, .71), a.tip, b.tip, mix(baseB, b.tip, .66)], look.core, opacity * .80);
      stroke(ctx, 'travel', [a.tip, b.tip], look.core, look.shape === 'thrust' ? .023 : .04, opacity * .91);
    }
  }
  if (look.shape === 'thrust') {
    const { tip } = ctx.atFrame(frame);
    const base = ctx.atFrame(earliest).tip;
    stroke(ctx, 'travel', [offset(base, 0, .085), offset(tip, 0, .022)], look.color, .042, active * .54);
    stroke(ctx, 'travel', [offset(base, -.085, -.07), offset(tip, -.025, -.022)], look.core, .027, active * .53);
  }
}
