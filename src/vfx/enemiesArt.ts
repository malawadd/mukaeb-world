import { clamp, fill, mix, offset, stroke } from './art';
import type { EffectContext, Phase, Vec3 } from './model';
import { grit, smallGlint } from './attacksArt';

const ochre = 0xfcad61, dark = 0x583529, cinnabar = 0xab5e41, pale = 0xffeabb;

export function groundTell(ctx: EffectContext, range: number, halfAngle: number, frame: number, kind: 'warden' | 'hound' | 'shardback') {
  if (ctx.frame >= frame) return;
  const t = clamp(ctx.frame / frame);
  const floor = offset(ctx.origin, 0, .026, 0);
  const arc = Array.from({ length: 13 }, (_, i) => {
    const angle = (i / 12 * 2 - 1) * halfAngle;
    return offset(floor, Math.sin(angle) * range, 0, Math.cos(angle) * range);
  });
  const edge = [floor, ...arc, floor];
  fill(ctx, 'tell', edge, kind === 'warden' ? 0x7a4235 : 0x864939, .16 + .17 * t, 'ground');
  stroke(ctx, 'tell', edge, dark, .099, .84, 'ground');
  stroke(ctx, 'tell', edge, ochre, .043, .82, 'ground');
  for (let i = 0; i < arc.length - 1; i += 2) {
    const progress = (arc.length - i) / arc.length;
    stroke(ctx, 'tell', [arc[i], arc[i + 1]], pale, .035, .5 + .32 * t * progress, 'ground');
  }
  if (kind === 'warden') {
    const inner = arc.map((point) => mix(floor, point, .83));
    stroke(ctx, 'tell', inner, cinnabar, .067, .45 + t * .35, 'ground');
  } else {
    const count = kind === 'shardback' ? 3 : 2;
    for (let i = 0; i < count; i++) {
      const z = range * (.27 + .20 * i);
      const w = Math.sin(halfAngle) * (.24 + i * .07);
      const tip = offset(floor, 0, 0, z + .19);
      const vertices = [offset(floor, -w, 0, z - .13), tip, offset(floor, w, 0, z - .13)];
      stroke(ctx, 'tell', vertices, dark, .092, .88, 'ground');
      stroke(ctx, 'tell', vertices, ochre, .042, .5 + .35 * t, 'ground');
    }
  }
}

export function jawLines(ctx: EffectContext, mouth: Vec3, age: number, hound: boolean) {
  if (age < 0 || age > 1) return;
  const scale = hound ? 1.46 : .64;
  const close = .26 + age * .45;
  for (const side of [-1, 1]) {
    const y = side * close * scale;
    const z = scale * (.4 + age * .27);
    const out = offset(mouth, -.34 * scale, y * .63, .07);
    const tip = offset(mouth, -.055 * scale, y, z);
    const bevel = offset(mouth, .24 * scale, y * .74, z * .57);
    const tint = hound ? 0xb36a45 : 0x42a090;
    const inner = mix(mouth, tip, .67 + age * .26);
    fill(ctx, 'impact', [out, tip, bevel, inner], tint, (1 - age) * .49);
    stroke(ctx, 'impact', [out, tip, bevel], tint, .077 * scale, (1 - age) * .83);
    stroke(ctx, 'impact', [out, tip], pale, .039 * scale, (1 - age) * .93);
    if (!ctx.reduced) {
      fill(ctx, 'impact', [mix(out, tip, .6), tip, inner], hound ? ochre : 0x91ffeb, (1 - age) * .79);
      smallGlint(ctx, 'impact', tip, .078 * scale * (1 - age), pale, (1 - age) * .97);
    }
  }
}

export function chipWake(ctx: EffectContext, phase: Phase, at: Vec3, amount: number, strength: number) {
  if (amount < 0 || amount > 1) return;
  const tail = .3 + amount * .87;
  for (const side of [-1, 1]) {
    const left = offset(at, side * strength * .32, .08, -.02);
    const mid = offset(at, side * strength * .47, .11, -tail * .5);
    const back = offset(at, side * strength * .59, .055, -tail);
    const life = (1 - amount) * .69;
    const ridge = offset(mid, -side * .107 * strength, -.061, .02);
    fill(ctx, phase, [back, mid, left, ridge], 0xca8850, life * .69);
    stroke(ctx, phase, [back, mid, left], 0xd29865, .067, life);
    stroke(ctx, phase, [mid, left], 0xeac790, .032, life * .82);
    if (!ctx.reduced) {
      const chip = mix(left, back, .32 + amount * .57);
      const corner = offset(chip, -.069 * side, .076 * (1 - amount), 0);
      fill(ctx, phase, [chip, corner, offset(chip, -.087 * side, -.033, -.076)], pale, life);
      stroke(ctx, phase, [mix(back, ridge, .33), ridge, left], dark, .022, life * .61);
    }
  }
  grit(ctx, offset(at, 0, .02, -.1), amount, strength, 0xbf8e5f, phase);
}

export function wardenCrescent(ctx: EffectContext, frame: number, halfAngle: number, range: number) {
  const age = (ctx.frame - frame) / 7;
  if (age < -.43 || age > 1) return;
  const from = -halfAngle + clamp(age + .14) * halfAngle * 1.6;
  const to = -halfAngle + clamp(age + .44) * halfAngle * 2;
  const outer: Vec3[] = [], inner: Vec3[] = [];
  for (let i = 0; i <= 7; i++) {
    const angle = from + (to - from) * i / 7;
    outer.push(offset(ctx.origin, Math.sin(angle) * range, 1.15 - i * .042, Math.cos(angle) * range));
    inner.push(offset(ctx.origin, Math.sin(angle) * range * .72, 1.02 - i * .04, Math.cos(angle) * range * .72));
  }
  const life = 1 - Math.max(age, 0);
  const sweep = inner.map((point, i) => mix(point, outer[i], .46 + .39 * i / 7));
  fill(ctx, 'travel', [...outer, ...inner.slice().reverse()], 0xb46645, life * .59);
  fill(ctx, 'travel', [...outer, ...sweep.slice().reverse()], ochre, life * .76);
  stroke(ctx, 'travel', outer, 0xffe6a2, .054, life * .81);
  if (!ctx.reduced) {
    stroke(ctx, 'travel', sweep.slice(1, 6), pale, .022, life * .72);
    for (const i of [1, 4, 6]) {
      fill(ctx, 'travel', [inner[i - 1], sweep[i], inner[i]], ochre, life * .68);
      smallGlint(ctx, 'travel', sweep[i], .083 * (1 - .52 * Math.max(age, 0)), pale, life * .87);
    }
  }
}
