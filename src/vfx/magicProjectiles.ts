import { getSpell, PROJECTILE_TRAVEL } from '../free-roam/sim/spells/catalog';
import type { ProjectileSpell } from '../free-roam/sim/spells/types';
import { fill, mix, offset, ring, stroke } from './art';
import { drawEmber, drawFrost, emberBloom, frostSplinter } from './elementalArt';
import { bearing, flare, out, streamer } from './spellShapes';
import { cue, frameAtTick, study, type EffectContext, type Vec3 } from './model';
import {
  dissipate, facetedCore, forwardBetween, gathering, local, muzzle, onFloor, progress,
  receiverGlyph, sparkBurst, spellPalette, tau, wallContact,
} from './magicArt';

type Outcome = { id: string; label: string; target: Vec3 };

const outcomes: Record<ProjectileSpell, readonly Outcome[]> = {
  'ember-bolt': [
    { id: 'hit', label: 'Hit a creature', target: [0, 1.12, 6.4] },
    { id: 'wall', label: 'Hit a wall', target: [0, 1.12, 7.5] },
    { id: 'receiver', label: 'Spellcraft Yard receiver', target: [0, 1.12, 5.9] },
    { id: 'expiry', label: 'Expire at full range', target: [0, 1.12, getSpell('ember-bolt').range] },
  ],
  'frost-shard': [
    { id: 'hit', label: 'Hit a creature', target: [0, 1.12, 6.5] },
    { id: 'wall', label: 'Hit a wall', target: [0, 1.12, 7.6] },
    { id: 'receiver', label: 'Spellcraft Yard receiver', target: [0, 1.12, 5.8] },
    { id: 'expiry', label: 'Expire at full range', target: [0, 1.12, getSpell('frost-shard').range] },
  ],
  'clay-orb': [
    { id: 'ground', label: 'Ground landing', target: [0, .06, getSpell('clay-orb').range] },
    { id: 'hit', label: 'Hit a creature', target: [0, 1.5, 6.2] },
    { id: 'wall', label: 'Hit a wall', target: [0, 1.8, 5.7] },
    { id: 'receiver', label: 'Spellcraft Yard receiver', target: [0, .16, getSpell('clay-orb').range] },
  ],
};

const claySplashRadius = PROJECTILE_TRAVEL['clay-orb'].splashRadius;

// The preview uses the fixed-step projectile pacing from the live spell implementation.
function travelTicks(id: ProjectileSpell, distance: number) {
  if (id === 'clay-orb') return Math.ceil(distance * PROJECTILE_TRAVEL[id].ticks / getSpell(id).range);
  return Math.ceil(distance / PROJECTILE_TRAVEL[id].stride);
}

export function projectileContactFrame(id: ProjectileSpell, distance: number) {
  return frameAtTick(getSpell(id).release + travelTicks(id, distance));
}

function projectilePath(id: ProjectileSpell, from: Vec3, toward: Vec3, t: number): Vec3 {
  const base = mix(from, toward, t);
  if (id !== 'clay-orb') return base;
  const fraction = Math.min(1, Math.hypot(toward[0], toward[2]) / getSpell(id).range);
  return offset(base, 0, PROJECTILE_TRAVEL[id].arc * t * (1 - t) * fraction);
}

function drawClay(ctx: EffectContext, from: Vec3, toward: Vec3, t: number) {
  const palette = spellPalette['clay-orb'];
  const p = projectilePath('clay-orb', from, toward, t);
  const turn = ctx.reduced ? .24 : t * tau * 1.5;
  const tumble: Vec3 = [Math.sin(turn), 0, Math.cos(turn)];
  const forward = forwardBetween(from, toward);
  const trail = (u: number) => projectilePath('clay-orb', from, toward, Math.max(0, t - .33 * u));
  if (!ctx.reduced) {
    streamer(ctx, 'travel', trail, [0, .151, 0], 0xd06c3e, .68 * out(t * 3));
    streamer(ctx, 'travel', trail, [.066, .027, 0], 0xffdb82, .76 * out(t * 3));
  }
  const seam = Array.from({ length: 9 }, (_, i) => {
    const a = i * tau / 8;
    return local(p, tumble, .535 * Math.cos(a), .18 * Math.sin(a), .515 * Math.sin(a));
  });
  const apex = offset(p, 0, .532);
  for (let i = 0; i < 8; i++) {
    fill(ctx, 'travel', [seam[i], seam[i + 1], offset(p, 0, -.48)], i % 2 ? palette[0] : 0x9c4830);
    fill(ctx, 'travel', [seam[i], seam[i + 1], apex], i % 2 ? 0xed9756 : 0xc65c32);
  }
  stroke(ctx, 'travel', seam, 0xffb52b, .047, .88);
  const frontLip = local(p, tumble, -.45, -.14, .18);
  const end = local(p, tumble, .38, -.17, .40);
  fill(ctx, 'travel', [frontLip, end, local(p, tumble, .18, -.41, -.26), local(p, tumble, -.27, -.36, -.30)], palette[0], .88);
  const kink = local(p, tumble, -.21, .28, -.17);
  stroke(ctx, 'travel', [kink, local(p, tumble, .06, .45), local(p, tumble, .14, .34, .13),
    local(p, tumble, .32, .22, .25)], palette[2], .075, .86);
  ring(ctx, 'travel', onFloor(p), .37 + .10 * (1 - t), palette[0], .08, .38, 8);
  for (let index = 1; index <= (ctx.reduced ? 2 : 5); index++) {
    const chip = offset(trail(index / 5), Math.sin(index * 2.41 + turn) * .3, -.12 - index * .057);
    facetedCore(ctx, 'travel', chip, forward, .11 - index * .009, .11, palette,
      Math.min(t * 4, 1) * (.66 - index * .10));
  }
}

function claySplat(ctx: EffectContext, at: Vec3, t: number, facing: Vec3) {
  const palette = spellPalette['clay-orb'];
  const ground = onFloor(at);
  flare(ctx, 'impact', at, t * 3, 1.34, palette);
  const wave = out(t * 1.58);
  const count = ctx.reduced ? 6 : 13;
  for (let i = 0; i < count; i++) {
    const dir = bearing(tau * i / count);
    const point = local(ground, dir, 0, .018, wave * (1.36 + .169 * (i % 4)));
    const peak = local(point, dir, -.026, (.346 + .172 * (i % 3)) * Math.sin(Math.PI * out(t)), .261);
    const left = local(point, dir, -.281, 0, -.156);
    const right = local(point, dir, .205, 0, -.012);
    const fade = (1 - t) ** 1.34;
    fill(ctx, 'impact', [left, peak, right, mix(ground, point, .47)], i % 2 ? palette[1] : palette[0], fade);
    stroke(ctx, 'impact', [left, peak, right], palette[2], .051, fade);
  }
  ring(ctx, 'impact', ground, claySplashRadius * (.25 + t * .75), palette[0], .11, (1 - t) * .78, 14);
  ring(ctx, 'impact', ground, claySplashRadius * (.25 + t * .75), palette[2], .055, (1 - t) * .79, 14);
  for (let index = 0; index < (ctx.reduced ? 4 : 9); index++) {
    const a = index * tau / 9;
    const spot = offset(ground, Math.cos(a) * (.43 + t * 1.08), .03, Math.sin(a) * (.43 + t * 1.08));
    const d = .2 + (index % 3) * .11;
    fill(ctx, 'aftermath', [local(spot, facing, -d, 0, -.14), local(spot, facing, .11, 0, .25), local(spot, facing, d, 0, 0)],
      palette[index % 2], (1 - t) * .54, 'ground');
  }
  sparkBurst(ctx, 'impact', at, t, palette, 1.48, 15, true);
}

function drawProjectile(id: ProjectileSpell, ctx: EffectContext, release: number, impact: number) {
  const { frame, target } = ctx;
  const kind = ctx.variant.id;
  const palette = spellPalette[id];
  const from = ctx.atFrame(release).hand;
  const facing = forwardBetween(from, target);
  if (frame < release) {
    gathering(ctx, ctx.anchors.hand, progress(frame, 0, release), palette);
  }
  if (id === 'clay-orb' && kind !== 'wall' && frame > release * .35 && frame <= impact) {
    const ground = onFloor(target);
    ring(ctx, 'tell', ground, claySplashRadius, palette[0], .09, .66, 18);
    ring(ctx, 'tell', ground, claySplashRadius, palette[2], .042, .76, 18);
  }
  muzzle(ctx, from, target, (frame - release) / 6, palette);
  if (frame >= release && frame < impact) {
    const t = progress(frame, release, impact);
    if (id === 'ember-bolt') drawEmber(ctx, from, target, t);
    if (id === 'frost-shard') drawFrost(ctx, from, target, t);
    if (id === 'clay-orb') drawClay(ctx, from, target, t);
  }
  if (frame < impact || frame >= impact + 16) return;
  const after = (frame - impact) / 16;
  if (!ctx.reduced && after < .31) {
    // Let the wake travel the last stretch after the leading edge touches down.
    const tail = 1 - after / .31;
    const wake = (u: number) => projectilePath(id, from, target, 1 - .315 * u * tail);
    streamer(ctx, 'aftermath', wake, [0, .173 * tail, 0], palette[1], .65 * tail);
    streamer(ctx, 'aftermath', wake, [.068 * tail, .031 * tail, 0], palette[2], .84 * tail);
  }
  if (kind === 'expiry') return dissipate(ctx, target, facing, after, palette);
  if (kind === 'receiver') return receiverGlyph(ctx, target, after, palette);
  if (after > .33) dissipate(ctx, offset(target, 0, -.09), facing, (after - .33) / .67, palette);
  if (kind === 'wall') wallContact(ctx, target, facing, after, palette);
  if (id === 'clay-orb') return claySplat(ctx, target, after, facing);
  if (kind === 'wall') return;
  if (id === 'frost-shard') return frostSplinter(ctx, target, after);
  emberBloom(ctx, target, after);
}

export function projectileStudy(id: ProjectileSpell) {
  const { label, clip, release: releaseTick } = getSpell(id);
  const release = frameAtTick(releaseTick);
  const variants = outcomes[id].map(({ id: outcome, label: outcomeLabel, target }) => {
    const hitTick = releaseTick + travelTicks(id, Math.hypot(target[0], target[2]));
    const contactFrame = projectileContactFrame(id, Math.hypot(target[0], target[2]));
    const finalLabel = outcome === 'expiry' ? 'Range expiry' : outcome === 'receiver' ? 'Receiver contact' : 'Contact';
    return {
      id: outcome, label: outcomeLabel, target, frames: contactFrame + 17,
      cues: [
        cue(0, 'Gather', 'cast', 0),
        ...(id === 'clay-orb' && outcome !== 'wall' ? [cue(6, 'Splash boundary', 'tell')] : []),
        cue(release, 'Release', 'cast', releaseTick),
        cue(release + 1, 'Flight', 'travel'), cue(contactFrame, finalLabel, outcome === 'expiry' ? 'aftermath' : 'impact', hitTick),
        cue(contactFrame + 9, 'Decay', 'aftermath'),
      ],
    };
  });
  const main = variants[0];
  return study({
    id, label, family: 'spells', status: 'playable', frames: main.frames, cues: main.cues, variants,
    actor: { species: 'traveler', clip }, target: main.target,
    ...(id === 'clay-orb' ? { radius: claySplashRadius } : {}),
    draw(ctx) {
      const impact = ctx.projectileContactFrame ?? projectileContactFrame(id, Math.hypot(ctx.target[0], ctx.target[2]));
      drawProjectile(id, ctx, release, impact);
    },
  });
}
