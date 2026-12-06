import type { SoundCue } from '../sound';
import type { Position } from '../types';
import { BEAM_PULSE_TICKS, getSpell, PROJECTILE_TRAVEL } from './catalog';
import { ahead } from './geometry';
import type { MagicState, SpellCast, SpellEffect, SpellId, SpellProjectile } from './types';

type EffectPlacement = Omit<SpellEffect, 'startedTick' | 'endTick'>;
type SpellWorld = { tick: number; magic: MagicState };
type Placement = { at: Position };
type SpellScene<World, Contact extends Placement> = {
  ground: (world: World, x: number, z: number) => number;
  scan: (world: World, id: SpellId, from: Position, to: Position) => Contact;
  struck: (contact: Contact) => boolean;
  impact: (world: World, id: SpellId, contact: Contact | Placement) => World;
  sound: (world: World, cue: SoundCue, position: Position) => World;
};

function effect<World extends SpellWorld>(world: World, placement: EffectPlacement, duration: number): World {
  const effect: SpellEffect = { ...placement, startedTick: world.tick, endTick: world.tick + duration };
  const effects = world.magic.effects.filter(({ key }) => key !== effect.key);
  return { ...world, magic: { ...world.magic, effects: [...effects, effect] } };
}

function shotOrigin(cast: SpellCast) {
  return { ...cast.origin, y: cast.origin.y + 1.12 };
}

function travel<World extends SpellWorld, Contact extends Placement>(
  world: World, scene: SpellScene<World, Contact>, projectile: SpellProjectile,
) {
  const { id, origin, yaw } = projectile;
  const age = world.tick - projectile.startedTick;
  const { range } = getSpell(id);
  if (id === 'clay-orb') {
    const { ticks, arc } = PROJECTILE_TRAVEL[id];
    const t = Math.min(1, age / ticks);
    const target = ahead(origin, yaw, range);
    const position = ahead(origin, yaw, range * t);
    const ground = scene.ground(world, target.x, target.z);
    const y = origin.y * (1 - t) + ground * t + arc * t * (1 - t);
    return { position: { ...position, y }, expired: t >= 1 };
  }
  const { stride } = PROJECTILE_TRAVEL[id];
  const distance = age * stride;
  return { position: ahead(origin, yaw, Math.min(range, distance)), expired: distance >= range };
}

function advanceProjectiles<World extends SpellWorld, Contact extends Placement>(
  world: World, scene: SpellScene<World, Contact>,
) {
  if (!world.magic.projectiles.length) return world;
  const flying: SpellProjectile[] = [];
  let next = world;
  for (const projectile of world.magic.projectiles) {
    const { id, key, position, yaw, origin } = projectile;
    const plan = travel(next, scene, projectile);
    const contact = scene.scan(next, id, position, plan.position);
    const struck = scene.struck(contact);
    if (!struck && !plan.expired) {
      flying.push({ ...projectile, previous: position, position: contact.at });
      continue;
    }
    if (struck || id === 'clay-orb') {
      next = scene.impact(next, id, contact);
      next = scene.sound(next, `${id}-impact`, contact.at);
    }
    next = effect(next, { key: `${key}:impact`, id, kind: 'impact', at: contact.at, origin, yaw }, 19);
  }
  return { ...next, magic: { ...next.magic, projectiles: flying } };
}

function release<World extends SpellWorld, Contact extends Placement>(
  world: World, scene: SpellScene<World, Contact>, cast: SpellCast,
) {
  const { id, yaw } = cast;
  const origin = shotOrigin(cast);
  const key = `${id}:${cast.startedTick}`;
  const announced = scene.sound(world, `${id}-release`, origin);
  if (id === 'ember-bolt' || id === 'frost-shard' || id === 'clay-orb') {
    const projectile: SpellProjectile = { key, id, position: origin, previous: origin, origin, yaw, startedTick: world.tick };
    const armed = { ...announced, magic: { ...announced.magic, projectiles: [...announced.magic.projectiles, projectile] } };
    return effect(armed, { key, id, kind: 'release', at: origin, origin, yaw }, 12);
  }
  if (id === 'fault-ring') {
    const at = cast.origin;
    const hit = scene.impact(announced, id, { at });
    const sounded = scene.sound(hit, 'fault-ring-impact', at);
    return effect(sounded, { key, id, kind: 'impact', at, origin, yaw }, 32);
  }
  return rayPulse(announced, scene, cast);
}

function rayPulse<World extends SpellWorld, Contact extends Placement>(
  world: World, scene: SpellScene<World, Contact>, cast: SpellCast,
) {
  const { id, yaw } = cast;
  const key = `${id}:${cast.startedTick}`;
  const origin = shotOrigin(cast);
  const contact = scene.scan(world, id, origin, ahead(origin, yaw, getSpell(id).range));
  const hit = scene.impact(world, id, contact);
  const beam = id === 'sunthread-beam';
  const channel = beam && world.tick > cast.startedTick ? scene.sound(hit, 'sunthread-beam-loop', origin) : hit;
  const sounded = scene.struck(contact) ? scene.sound(channel, `${id}-impact`, contact.at) : channel;
  return effect(sounded, { key, id, kind: beam ? 'beam' : 'release', at: contact.at, origin, yaw },
    beam ? BEAM_PULSE_TICKS : 21);
}

export function expireCast<World extends SpellWorld>(world: World): World {
  const { cast } = world.magic;
  if (!cast || world.tick - cast.startedTick < getSpell(cast.id).duration) return world;
  return { ...world, magic: { ...world.magic, cast: null } };
}

export function advanceSpellMotion<World extends SpellWorld, Contact extends Placement>(
  world: World, scene: SpellScene<World, Contact>,
): World {
  const { tick, magic } = world;
  const current = magic.effects.some(({ endTick }) => endTick <= tick)
    ? { ...world, magic: { ...magic, effects: magic.effects.filter(({ endTick }) => endTick > tick) } }
    : world;
  const advanced = advanceProjectiles(current, scene);
  const { cast } = advanced.magic;
  if (!cast) return advanced;
  const spell = getSpell(cast.id);
  const age = tick - cast.startedTick;
  if (age === spell.release) return release(advanced, scene, cast);
  if (spell.id === 'sunthread-beam' && age % BEAM_PULSE_TICKS === 0) return rayPulse(advanced, scene, cast);
  return advanced;
}
