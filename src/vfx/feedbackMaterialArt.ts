import { clamp, fill, mix, stroke } from './art';
import type { EffectContext } from './model';
import { active, age, dust } from './feedbackArt';
import { chip, clay, ember, pin, salt, sand, soften, turn } from './feedbackGeometry';
import { flare } from './spellShapes';

type Material = 'pot' | 'crate' | 'barrier';

const profiles = {
  pot: { edge: 0xffbb79, base: 0xd35029, dark: 0x793034, height: .78, scatter: 1.25, chip: 'flint' },
  crate: { edge: 0xffcd7e, base: 0xb36932, dark: 0x5d3429, height: .69, scatter: 1.44, chip: 'sliver' },
  barrier: { edge: 0xffe2af, base: 0x998077, dark: 0x514554, height: .41, scatter: 1.14, chip: 'tile' },
} as const;

function surfaceTell(ctx: EffectContext, kind: Material, frame: number, breaking: boolean) {
  const time = age(ctx, frame, breaking ? 10 : 13);
  if (!active(time)) return;
  const value = profiles[kind];
  const at = pin(ctx.target, 0, 0, -.18);
  const width = .22 + .21 * time;
  if (kind === 'pot') {
    stroke(ctx, 'impact', [pin(at, -width, .12), pin(at, -.17, 0), pin(at, .13, -.058), pin(at, width, .02)],
      value.dark, .068, (1 - time) ** 1.2);
    stroke(ctx, 'impact', [pin(at, -.33, .13), pin(at, .14, -.05), pin(at, .43, .07)], ember, .031, 1 - time);
  } else if (kind === 'crate') {
    for (let i = 0; i < 3; i++) {
      const from = pin(at, -.28, i * .095 - .09, -.03);
      stroke(ctx, 'impact', [from, pin(from, .22, .048), pin(from, .57, .012)], value.dark, .046, 1 - time);
    }
  } else {
    const crack = [pin(at, -.18, .34), pin(at, -.12, .1), pin(at, .03, .16), pin(at, .12, -.08), pin(at, .34, -.18)];
    stroke(ctx, 'impact', crack, value.dark, .073, 1 - time);
    stroke(ctx, 'impact', crack.map((p) => pin(p, .012, .016, -.014)), salt, .026, 1 - time);
  }
  fill(ctx, 'impact', chip(at, .29 - .14 * time, kind === 'crate' ? -.7 : .34, 'sliver'), salt, (1 - time) ** 1.3);
}

export function materialImpact(ctx: EffectContext, kind: Material, frame: number) {
  const breaking = ctx.variant.id === 'break';
  const time = age(ctx, frame, breaking ? 23 : 15);
  surfaceTell(ctx, kind, frame, breaking);
  if (!active(time)) return;
  const value = profiles[kind];
  const power = breaking ? 1 : .39;
  const count = ctx.reduced ? (breaking ? 5 : 2) : (breaking ? 13 : 5);
  const fade = breaking ? 1 - time ** 3.8 : (1 - time) ** 1.37;
  const at = ctx.target;
  flare(ctx, 'impact', at, time * (breaking ? 4.64 : 4), breaking ? .992 : .624, [value.dark, value.edge, salt]);
  const floor = pin(at, 0, -at[1] + .032);
  for (let i = 0; i < count; i++) {
    const bearing = i * 2.399 + (kind === 'crate' ? .6 : 0);
    const land = .46 + .056 * (i % 5);
    const age = clamp(time / land);
    const bounce = ctx.reduced ? 0 : clamp((time - land) / .214);
    const reach = power * value.scatter * (.08 + .84 * soften(age) + .08 * bounce) * (.72 + i % 4 * .19);
    const lift = value.height * power * (.65 + i % 3 * .321) * (4 * age * (1 - age) + .64 * bounce * (1 - bounce));
    const size = (.164 + i % 3 * .051) * (breaking ? 1.67 : .91) * (kind === 'crate' ? 1.23 : 1);
    const dx = Math.cos(bearing) * reach, dz = Math.sin(bearing) * reach * .78;
    const place = pin(at, dx, lift - (at[1] - .096) * age ** 2, dz);
    const roll = bearing + (ctx.reduced ? 0 : age * (i % 2 ? -3.36 : 3.88) + .44 * bounce);
    const shape = chip(place, size, roll, value.chip).map(p => {
      const fall = soften((age - .73) / .27) * .84;
      return pin(p, 0, (place[1] - p[1]) * fall, (p[1] - place[1]) * fall);
    });
    const side = shape.map(p => pin(p, .036, -.046, .018));
    fill(ctx, 'aftermath', side, value.dark, fade);
    fill(ctx, 'aftermath', shape, i % 4 ? value.base : value.edge, fade);
    stroke(ctx, 'aftermath', shape.slice(0, 3), value.edge, kind === 'barrier' ? .033 : .022, fade * .96);
    if (kind === 'pot' && i % 3 === 0) {
      stroke(ctx, 'aftermath', [mix(shape[0], shape[1], .57), mix(shape[2], shape[3], .36)], 0x6eded3, .042, fade);
    }
    if (kind === 'crate') stroke(ctx, 'aftermath',
      [mix(shape[0], shape[3], .41), mix(shape[1], shape[2], .38)], value.dark, .023, fade * .91);
    if (ctx.reduced) continue;
    fill(ctx, 'aftermath', turn(pin(floor, dx, 0, dz), size * .39, size * .23, 0, 2 * Math.PI, 7),
      value.dark, fade * (.16 + age ** 2 * .29), 'ground');
    if (age < .64) stroke(ctx, 'aftermath', [mix(at, place, .49 + age * .71), place], value.edge, .029, .59 - age * .89);
  }
  if (!breaking) return;
  dust(ctx, 'aftermath', floor, time, kind === 'barrier' ? 1.46 : .96, .16, kind === 'pot' ? clay : sand);
  if (kind === 'barrier') {
    stroke(ctx, 'aftermath', turn(floor, .2 + 1.12 * soften(time), .25 + .55 * soften(time), Math.PI, Math.PI * 2, 8),
      value.edge, .032, fade, 'ground');
  }
}
