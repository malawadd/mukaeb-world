import { blocked, distance } from '../collision';
import { hurtDungeonMonster } from '../combat';
import { fieldSpellTargets, triggerFieldSpell } from '../field/field';
import { hurtFrontier } from '../field/frontier';
import type { FieldSpellTarget } from '../field/types';
import { heightAt } from '../terrain';
import type { Position, RoamSnapshot } from '../types';
import { FROST_SLOW_TICKS, getSpell, PROJECTILE_TRAVEL } from './catalog';
import type { SpellId } from './types';

type Contact = { at: Position; solid?: true; hostile?: string; field?: FieldSpellTarget };

const sweepStep = .16;

export function ahead(origin: Position, yaw: number, distance: number): Position {
  return { x: origin.x + Math.sin(yaw) * distance, y: origin.y, z: origin.z + Math.cos(yaw) * distance };
}

function between(from: Position, to: Position, part: number): Position {
  return { x: from.x + (to.x - from.x) * part, y: from.y + (to.y - from.y) * part, z: from.z + (to.z - from.z) * part };
}

function sampleCount(from: Position, to: Position) {
  return Math.max(1, Math.ceil(Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z) / sweepStep));
}

function solidAt(world: RoamSnapshot, point: Position) {
  return point.y <= heightAt(world.zone, point.x, point.z) + .06
    || blocked(world, { ...point, y: point.y - .08 }, .11, .16);
}

function hostiles(world: RoamSnapshot) {
  return (world.zone === 'cistern' ? world.monsters : world.frontier.enemies).filter(({ health }) => health > 0);
}

function receivers(world: RoamSnapshot, id: SpellId): readonly FieldSpellTarget[] {
  return world.zone === 'basin' ? fieldSpellTargets(world).filter(({ spell }) => spell === id) : [];
}

export function scanSpell(world: RoamSnapshot, id: SpellId, from: Position, to: Position): Contact {
  const enemies = hostiles(world);
  const field = receivers(world, id);
  const count = sampleCount(from, to);
  let clear = from;
  for (let index = 1; index <= count; index++) {
    const at = between(from, to, index / count);
    if (solidAt(world, at)) return { at: clear, solid: true };
    const receiver = field.find((target) => distance(at, target) <= target.radius
      && Math.abs(at.y - target.y) <= Math.max(.62, target.radius * .74));
    if (receiver) return { at, field: receiver };
    const enemy = enemies.find((target) => distance(at, target) <= .58
      && at.y >= target.y - .05 && at.y <= target.y + 1.64);
    if (enemy) return { at, hostile: enemy.id };
    clear = at;
  }
  return { at: to };
}

export function hasContact(contact: Contact) {
  return !!(contact.solid || contact.hostile || contact.field);
}

function damageHostile(world: RoamSnapshot, id: SpellId, target: string): RoamSnapshot {
  const { damage } = getSpell(id);
  const slow = id === 'frost-shard' ? FROST_SLOW_TICKS : undefined;
  return world.zone === 'cistern'
    ? hurtDungeonMonster(world, target, damage, slow)
    : hurtFrontier(world, target, damage, slow);
}

function clearBetween(world: RoamSnapshot, from: Position, to: Position) {
  const count = sampleCount(from, to);
  for (let index = 1; index < count; index++) {
    if (solidAt(world, between(from, to, index / count))) return false;
  }
  return true;
}

function aboveGround(world: RoamSnapshot, position: Position): Position {
  return { ...position, y: Math.max(position.y, heightAt(world.zone, position.x, position.z) + .68) };
}

function applyArea(world: RoamSnapshot, id: 'clay-orb' | 'fault-ring', at: Position) {
  const radius = id === 'fault-ring' ? getSpell(id).range : PROJECTILE_TRAVEL[id].splashRadius;
  const center = aboveGround(world, at);
  let next = world;
  for (const target of hostiles(world)) {
    if (distance(at, target) > radius || Math.abs(at.y - target.y) > 2.2) continue;
    if (clearBetween(world, center, { ...target, y: target.y + .70 })) next = damageHostile(next, id, target.id);
  }
  for (const target of receivers(world, id)) {
    if (distance(at, target) > radius || Math.abs(at.y - target.y) > 2.2) continue;
    if (clearBetween(world, center, aboveGround(world, target))) next = triggerFieldSpell(next, id, target);
  }
  return next;
}

export function applySpellImpact(world: RoamSnapshot, id: SpellId, contact: Contact): RoamSnapshot {
  if (id === 'clay-orb' || id === 'fault-ring') return applyArea(world, id, contact.at);
  if (contact.field) return triggerFieldSpell(world, id, contact.field);
  return contact.hostile ? damageHostile(world, id, contact.hostile) : world;
}
