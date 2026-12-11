import { advanceFoot, distance } from './collision';
import { ATTACK_CONTACT_TICK, CISTERN_SWORD, MAX_HEALTH, WARDEN_ATTACK } from './attackTiming';
import { POINTS } from './layout';
import { contactStyle } from './links';
import { ROAM_STEP } from './movement';
import type { BreakableKind, BreakableState, MonsterState, Point, Position, RoamSnapshot } from './types';

export { ATTACK_TICKS, ATTACK_CONTACT_TICK, MAX_HEALTH } from './attackTiming';

const patrols: Record<string, Point[]> = {
  'amber-warden': [{ x: 2, z: 7.5 }, { x: -4, z: 7 }, { x: -2, z: 12 }, { x: 5, z: 11 }],
  'vault-warden': [{ x: 2, z: -6.5 }, { x: 6, z: -10 }, { x: 1, z: -14 }, { x: -3, z: -9 }],
};

export function createMonsters(): MonsterState[] {
  return Object.entries(patrols).map(([id, route]) => ({
    id, ...route[0], y: 0, yaw: 0, speed: 0, health: 3, mode: 'patrol', modeTick: 0, patrolIndex: 1, hitTick: null,
  }));
}

export function createBreakables(): BreakableState[] {
  function prop(id: string, x: number, z: number, kind: BreakableKind, health: number, w: number, d: number, h: number) {
    return { id, kind, health, maxHealth: health, x, y: 0, z, w, d, h, broken: false, brokenTick: null };
  }
  return [
    prop('entry-pot', 0, 12, 'pot', 1, .66, .66, .83),
    prop('lower-pot', -4, 9, 'pot', 1, .68, .68, .85),
    prop('lower-crate', -3.4, 4.4, 'crate', 2, 1.18, 1.1, 1.15),
    prop('crumbly-gate', 0, 0, 'barrier', 3, 4.8, 1.13, 2.8),
    prop('upper-crate', 2, -11.5, 'crate', 2, 1.15, 1.06, 1.04),
    prop('upper-pot', -4, -14.5, 'pot', 1, .67, .67, .91),
  ];
}

function direction(from: Point, to: Point) {
  return Math.atan2(to.x - from.x, to.z - from.z);
}

function attackArc(origin: Point & { yaw: number }, goal: Point, range: number, arc: number) {
  if (distance(origin, goal) > range) return false;
  const angle = direction(origin, goal) - origin.yaw;
  return Math.cos(angle) > Math.cos(arc);
}

function breakableHit(world: RoamSnapshot, object: BreakableState) {
  const { player, tick } = world;
  const closest = {
    x: Math.max(object.x - object.w / 2, Math.min(player.x, object.x + object.w / 2)),
    z: Math.max(object.z - object.d / 2, Math.min(player.z, object.z + object.d / 2)),
  };
  if (object.broken || !attackArc(player, closest, 1.76, Math.PI * .37)) return object;
  const health = object.health - 1;
  return { ...object, health, broken: health === 0, brokenTick: health === 0 ? tick : null };
}

function monsterHit(world: RoamSnapshot, monster: MonsterState): MonsterState {
  const { reach, wide, damage, slow } = contactStyle(world.player);
  if (monster.health === 0 || !attackArc(world.player, monster, CISTERN_SWORD.reach + reach,
    wide ? Math.PI : CISTERN_SWORD.halfAngle)) return monster;
  const gateClosed = world.breakables.some(item => item.kind === 'barrier' && !item.broken);
  if (gateClosed && world.player.z * monster.z < 0) return monster;
  return damageMonster(monster, damage, world.tick, slow);
}

function damageMonster(monster: MonsterState, damage: number, tick: number, slowTicks?: number): MonsterState {
  const health = Math.max(0, monster.health - damage);
  const slow = slowTicks ? { slowUntil: Math.max(monster.slowUntil ?? 0, tick + slowTicks) } : {};
  return { ...monster, ...slow, health, mode: health ? 'recover' : 'defeated', hitTick: tick, modeTick: tick, speed: 0 };
}

export function hurtDungeonMonster(world: RoamSnapshot, id: string, damage: number, slowTicks?: number): RoamSnapshot {
  if (world.zone !== 'cistern' || !world.monsters.some((monster) => monster.id === id && monster.health > 0)) return world;
  return {
    ...world,
    monsters: world.monsters.map((monster) => monster.id === id ? damageMonster(monster, damage, world.tick, slowTicks) : monster),
  };
}

function advanceMonster(world: RoamSnapshot, monster: MonsterState) {
  const { player, tick } = world;
  if (monster.mode === 'defeated') return { monster, hit: false };
  const elapsed = tick - monster.modeTick;
  const idle = { ...monster, speed: 0 };
  const visible = (player.z > .6 && monster.z > .6) || (player.z < -.6 && monster.z < -.6)
    || world.breakables.some((object) => object.kind === 'barrier' && object.broken);
  const proximity = distance(monster, player);

  if (monster.mode === 'windup') {
    if (elapsed < WARDEN_ATTACK.contactTick) return { monster: idle, hit: false };
    return {
      monster: { ...idle, mode: 'recover' as const, modeTick: tick },
      hit: visible && attackArc(monster, player, WARDEN_ATTACK.reach, WARDEN_ATTACK.halfAngle),
    };
  }
  if (monster.mode === 'recover' && elapsed < 29) return { monster: idle, hit: false };

  const chase = visible && proximity < (monster.mode === 'patrol' ? 6.8 : 9.5);
  const route = patrols[monster.id];
  const patrolIndex = distance(monster, route[monster.patrolIndex]) < .37
    ? (monster.patrolIndex + 1) % route.length : monster.patrolIndex;
  const goal: Point = chase ? player : route[patrolIndex];
  const yaw = direction(monster, goal);
  if (chase && proximity < 1.38) {
    return { monster: { ...idle, yaw, mode: 'windup' as const, modeTick: tick }, hit: false };
  }
  const slow = tick < (monster.slowUntil ?? 0) ? .52 : 1;
  const stride = (chase ? 3.65 : 1.75) * ROAM_STEP * slow;
  const next: Position = advanceFoot(world, monster, Math.sin(yaw) * stride, Math.cos(yaw) * stride, .45, 1.3);
  const speed = distance(next, monster) / ROAM_STEP;
  return {
    monster: { ...monster, ...next, speed, yaw, patrolIndex, mode: chase ? 'chase' as const : 'patrol' as const },
    hit: false,
  };
}

export function advanceCombat(world: RoamSnapshot): RoamSnapshot {
  if (world.zone !== 'cistern') return world;
  const contact = world.player.swingTick !== null && world.tick - world.player.swingTick === ATTACK_CONTACT_TICK;
  const breakables = contact ? world.breakables.map((object) => breakableHit(world, object)) : world.breakables;
  const targetWorld = { ...world, breakables };
  const results = world.monsters.map((monster) => advanceMonster(targetWorld, contact ? monsterHit(world, monster) : monster));
  const monsters = results.map(({ monster }) => monster);
  const justHit = world.player.hitTick !== null && world.tick - world.player.hitTick < 47;
  if (justHit || !results.some(({ hit }) => hit)) return { ...targetWorld, monsters };
  const health = world.player.health - 1;
  const player = { ...world.player, health, hitTick: world.tick };
  if (health > 0) return { ...targetWorld, monsters, player };
  return {
    ...targetWorld,
    monsters,
    player: { ...player, ...POINTS.dungeonSpawn, y: 0, yaw: Math.PI, speed: 0, gait: 'idle', swingTick: null, health: MAX_HEALTH },
    notice: 'You recovered at the cistern entrance.',
  };
}
