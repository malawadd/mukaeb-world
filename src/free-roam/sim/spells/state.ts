import { emitSound } from '../sound';
import { heightAt } from '../terrain';
import type { Position, RoamSnapshot } from '../types';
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

export function prepareMagicCast(magic: MagicState, tick: number, position: Position & { yaw: number }): MagicState | null {
  const spell = getSpell(magic.selected);
  if (magic.cast || magic.focus < spell.cost) return null;
  const { x, y, z, yaw } = position;
  return {
    ...magic, focus: magic.focus - spell.cost, quietSince: tick + spell.duration,
    cast: { id: spell.id, startedTick: tick, origin: { x, y, z }, yaw },
  };
}

export function beginCast(world: RoamSnapshot): RoamSnapshot {
  const { magic, player, tick } = world;
  if (magic.cast || world.dialogue || player.ride !== 'foot' || player.swingTick !== null
    || world.life.delivery.helpOwner === 'player'
    || Math.abs(player.y - heightAt(world.zone, player.x, player.z)) > .26) return world;
  const prepared = prepareMagicCast(magic, tick, player);
  if (!prepared) return emitSound({ ...world, notice: `Not enough Focus for ${getSpell(magic.selected).label}.` }, 'cast-fizzle');
  const next: RoamSnapshot = {
    ...world, notice: null, player: { ...player, speed: 0, gait: 'idle' },
    magic: prepared,
  };
  return prepared.selected === 'ridge-lightning' ? emitSound(next, 'ridge-lightning-charge') : next;
}

export function advanceFocus(magic: MagicState, tick: number, hit = false): { magic: MagicState; interrupted: boolean } {
  if (hit) {
    const { cast } = magic;
    const interrupted = !!cast && (cast.id === 'sunthread-beam' || tick - cast.startedTick <= getSpell(cast.id).release);
    const quietSince = interrupted ? tick : Math.max(tick, magic.quietSince);
    return { magic: { ...magic, quietSince, cast: interrupted ? null : cast }, interrupted };
  }
  if (magic.cast || magic.focus >= MAX_FOCUS || tick - magic.quietSince < FOCUS_TICKS) return { magic, interrupted: false };
  return { magic: { ...magic, focus: magic.focus + 1, quietSince: tick }, interrupted: false };
}

export function recoverFocus(world: RoamSnapshot): RoamSnapshot {
  const { magic, interrupted } = advanceFocus(world.magic, world.tick, world.player.hitTick === world.tick);
  if (magic === world.magic) return world;
  const next = { ...world, magic };
  return interrupted ? emitSound({ ...next, notice: next.notice ?? 'The hit broke your cast.' }, 'cast-fizzle') : next;
}

export function clearSpellMotion(world: RoamSnapshot): RoamSnapshot {
  const { magic } = world;
  if (!magic.cast && !magic.projectiles.length && !magic.effects.length) return world;
  return { ...world, magic: { ...magic, cast: null, projectiles: [], effects: [] } };
}
