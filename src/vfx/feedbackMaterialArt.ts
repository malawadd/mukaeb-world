import { fill, stroke } from './art';
import type { EffectContext } from './model';
import { active, age, dust } from './feedbackArt';
import { chip, clay, ember, pin, salt, sand, soften, turn } from './feedbackGeometry';

type Material = 'pot' | 'crate' | 'barrier';

const profiles = {
  pot: { edge: 0xeea172, base: 0xb45945, dark: 0x6b3935, height: .58, scatter: .95, chip: 'flint' },
  crate: { edge: 0xe6b27b, base: 0xa26e43, dark: 0x5d3d2a, height: .5, scatter: 1.18, chip: 'sliver' },
  barrier: { edge: 0xd4b99b, base: 0x9b8778, dark: 0x675d58, height: .44, scatter: .83, chip: 'tile' },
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
  const fade = (1 - time) ** 1.37;
  const at = ctx.target;
  for (let i = 0; i < count; i++) {
    const bearing = i * 2.399 + (kind === 'crate' ? .6 : 0);
    const reach = power * value.scatter * soften(time) * (.72 + i % 4 * .19);
    const lift = Math.sin(Math.PI * time * .97) * value.height * power * (.67 + i % 3 * .31);
    const place = pin(at, Math.cos(bearing) * reach, lift - power * .43 * time ** 2, Math.sin(bearing) * reach * .65);
    const shape = chip(place, (.13 + i % 3 * .048) * (breaking ? 1.44 : .85), bearing + time * (i % 2 ? -2.1 : 2.05), value.chip);
    fill(ctx, 'aftermath', shape, i % 3 ? value.base : value.dark, fade);
    stroke(ctx, 'aftermath', shape.slice(0, 3), value.edge, kind === 'barrier' ? .024 : .018, fade * .92);
  }
  if (!breaking) return;
  const floor = pin(at, 0, -at[1] + .032);
  dust(ctx, 'aftermath', floor, time, kind === 'barrier' ? 1.46 : .96, .16, kind === 'pot' ? clay : sand);
  if (kind === 'barrier') {
    stroke(ctx, 'aftermath', turn(floor, .2 + 1.12 * soften(time), .25 + .55 * soften(time), Math.PI, Math.PI * 2, 8),
      value.edge, .032, fade, 'ground');
  }
}
