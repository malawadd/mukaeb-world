import { emitSound } from '../sound';
import { heightAt } from '../terrain';
import type { Position, RoamSnapshot } from '../types';
import { BEAM_PULSE_TICKS, getSpell } from './catalog';
import { recoverFocus } from './state';
import { ahead, applySpellImpact, hasContact, scanSpell } from './targeting';
import type { SpellCast, SpellEffect, SpellProjectile } from './types';

type EffectPlacement = Omit<SpellEffect, 'startedTick' | 'endTick'>;
const ORB_TRAVEL_TICKS = 42;
const BOLT_STRIDE = .47;
const FROST_STRIDE = .40;

function effect(world: RoamSnapshot, placement: EffectPlacement, duration: number): RoamSnapshot {
  const effect: SpellEffect = { ...placement, startedTick: world.tick, endTick: world.tick + duration };
  const effects = world.magic.effects.filter(({ key }) => key !== effect.key);
  return { ...world, magic: { ...world.magic, effects: [...effects, effect] } };
}

function shotOrigin(cast: SpellCast) {
  return { ...cast.origin, y: cast.origin.y + 1.12 };
}

function travel(world: RoamSnapshot, projectile: SpellProjectile) {
  const { id, origin, yaw } = projectile;
  const age = world.tick - projectile.startedTick;
  const { range } = getSpell(id);
  if (id === 'clay-orb') {
    const t = Math.min(1, age / ORB_TRAVEL_TICKS);
    const target = ahead(origin, yaw, range);
    const position = ahead(origin, yaw, range * t);
    const ground = heightAt(world.zone, target.x, target.z);
    const y = origin.y * (1 - t) + ground * t + 7.4 * t * (1 - t);
    return { position: { ...position, y }, expired: t >= 1 };
  }
  const stride = id === 'ember-bolt' ? BOLT_STRIDE : FROST_STRIDE;
  const distance = age * stride;
  return { position: ahead(origin, yaw, Math.min(range, distance)), expired: distance >= range };
}

function advanceProjectiles(world: RoamSnapshot) {
  if (!world.magic.projectiles.length) return world;
  const flying: SpellProjectile[] = [];
  let next = world;
  for (const projectile of world.magic.projectiles) {
    const { id, key, position, yaw, origin } = projectile;
    const plan = travel(next, projectile);
    const contact = scanSpell(next, id, position, plan.position);
    const struck = hasContact(contact);
    if (!struck && !plan.expired) {
      flying.push({ ...projectile, previous: position, position: contact.at });
      continue;
    }
    if (struck || id === 'clay-orb') {
      next = applySpellImpact(next, id, contact);
      next = emitSound(next, `${id}-impact`, contact.at);
    }
    next = effect(next, { key: `${key}:impact`, id, kind: 'impact', at: contact.at, origin, yaw }, 19);
  }
  return { ...next, magic: { ...next.magic, projectiles: flying } };
}

function release(world: RoamSnapshot, cast: SpellCast) {
  const { id, yaw } = cast;
  const origin = shotOrigin(cast);
  const key = `${id}:${cast.startedTick}`;
  const announced = emitSound(world, `${id}-release`, origin);
  if (id === 'ember-bolt' || id === 'frost-shard' || id === 'clay-orb') {
    const projectile: SpellProjectile = { key, id, position: origin, previous: origin, origin, yaw, startedTick: world.tick };
    const armed = { ...announced, magic: { ...announced.magic, projectiles: [...announced.magic.projectiles, projectile] } };
    return effect(armed, { key, id, kind: 'release', at: origin, origin, yaw }, 12);
  }
  if (id === 'fault-ring') {
    const at = cast.origin;
    const hit = applySpellImpact(announced, id, { at });
    const sounded = emitSound(hit, 'fault-ring-impact', at);
    return effect(sounded, { key, id, kind: 'impact', at, origin, yaw }, 32);
  }
  return rayPulse(announced, cast);
}

function rayPulse(world: RoamSnapshot, cast: SpellCast) {
  const { id, yaw } = cast;
  const key = `${id}:${cast.startedTick}`;
  const origin = shotOrigin(cast);
  const contact = scanSpell(world, id, origin, ahead(origin, yaw, getSpell(id).range));
  const hit = applySpellImpact(world, id, contact);
  const beam = id === 'sunthread-beam';
  const channel = beam && world.tick > cast.startedTick ? emitSound(hit, 'sunthread-beam-loop', origin) : hit;
  const sounded = hasContact(contact) ? emitSound(channel, `${id}-impact`, contact.at) : channel;
  return effect(sounded, { key, id, kind: beam ? 'beam' : 'release', at: contact.at, origin, yaw },
    beam ? BEAM_PULSE_TICKS : 21);
}

export function expireCast(world: RoamSnapshot): RoamSnapshot {
  const { cast } = world.magic;
  if (!cast || world.tick - cast.startedTick < getSpell(cast.id).duration) return world;
  return { ...world, magic: { ...world.magic, cast: null } };
}

export function advanceMagic(world: RoamSnapshot): RoamSnapshot {
  const { tick, magic } = world;
  const current = magic.effects.some(({ endTick }) => endTick <= tick)
    ? { ...world, magic: { ...magic, effects: magic.effects.filter(({ endTick }) => endTick > tick) } }
    : world;
  const advanced = advanceProjectiles(recoverFocus(current));
  const { cast } = advanced.magic;
  if (!cast) return advanced;
  const spell = getSpell(cast.id);
  const age = tick - cast.startedTick;
  if (age === spell.release) return release(advanced, cast);
  if (spell.id === 'sunthread-beam' && age % BEAM_PULSE_TICKS === 0) return rayPulse(advanced, cast);
  return advanced;
}
