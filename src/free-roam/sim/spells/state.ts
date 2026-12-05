import { emitSound } from '../sound';
import { heightAt } from '../terrain';
import type { RoamSnapshot } from '../types';
import { FOCUS_TICKS, getSpell, MAX_FOCUS } from './catalog';
import type { MagicState, SpellId } from './types';

export function createMagic(): MagicState {
  return { selected: 'ember-bolt', focus: MAX_FOCUS, cast: null, projectiles: [], effects: [], quietSince: 0 };
}

export function selectSpell(world: RoamSnapshot, id?: SpellId): RoamSnapshot {
  if (!id || id === world.magic.selected) return world;
  return { ...world, magic: { ...world.magic, selected: id } };
}

export function restoreFocus(world: RoamSnapshot): RoamSnapshot {
  return { ...world, magic: { ...world.magic, focus: MAX_FOCUS, quietSince: world.tick } };
}

export function beginCast(world: RoamSnapshot): RoamSnapshot {
  const { magic, player, tick } = world;
  if (magic.cast || world.dialogue || player.ride !== 'foot' || player.swingTick !== null
    || world.life.delivery.helpOwner === 'player'
    || Math.abs(player.y - heightAt(world.zone, player.x, player.z)) > .26) return world;
  const spell = getSpell(magic.selected);
  if (magic.focus < spell.cost) {
    return emitSound({ ...world, notice: `Not enough Focus for ${spell.label}.` }, 'cast-fizzle');
  }
  const origin = { x: player.x, y: player.y, z: player.z };
  const next: RoamSnapshot = {
    ...world, notice: null, player: { ...player, speed: 0, gait: 'idle' },
    magic: {
      ...magic, focus: magic.focus - spell.cost, quietSince: tick + spell.duration,
      cast: { id: spell.id, startedTick: tick, origin, yaw: player.yaw },
    },
  };
  return spell.id === 'ridge-lightning' ? emitSound(next, 'ridge-lightning-charge', origin) : next;
}

export function recoverFocus(world: RoamSnapshot): RoamSnapshot {
  const { magic, tick, player } = world;
  if (player.hitTick === tick) {
    const { cast } = magic;
    const interrupted = cast && (cast.id === 'sunthread-beam' || tick - cast.startedTick <= getSpell(cast.id).release);
    const quietSince = interrupted ? tick : Math.max(tick, magic.quietSince);
    const next = { ...world, magic: { ...magic, quietSince, cast: interrupted ? null : cast } };
    return interrupted ? emitSound({ ...next, notice: next.notice ?? 'The hit broke your cast.' }, 'cast-fizzle') : next;
  }
  if (magic.cast || magic.focus >= MAX_FOCUS || tick - magic.quietSince < FOCUS_TICKS) return world;
  return { ...world, magic: { ...magic, focus: magic.focus + 1, quietSince: tick } };
}

export function clearSpellMotion(world: RoamSnapshot): RoamSnapshot {
  const { magic } = world;
  if (!magic.cast && !magic.projectiles.length && !magic.effects.length) return world;
  return { ...world, magic: { ...magic, cast: null, projectiles: [], effects: [] } };
}
