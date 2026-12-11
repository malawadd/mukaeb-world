import { districtRecovery } from '../../districts/simulation';
import { advanceFoot, blocked, distance } from '../collision';
import { BASIN_SWORD, FRONTIER_ATTACKS } from '../attackTiming';
import { ATTACK_CONTACT_TICK, MAX_HEALTH } from '../combat';
import { contactStyle } from '../links';
import { POINTS, ROADS } from '../layout';
import { ROAM_STEP } from '../movement';
import { emitSound } from '../sound';
import { groundHeight, nearestSegment } from '../terrain';
import type { MonsterState, Point, Position, RoamSnapshot } from '../types';

export type HostileSpecies = 'silt-hound' | 'shardback';
export type FrontierEnemy = MonsterState & { species: HostileSpecies; pocket: string; slowUntil: number };
export type FrontierState = { enemies: FrontierEnemy[]; engaged: boolean; sightings: HostileSpecies[] };
type Pocket = { id: string; name: string; center: Point; shelter: Point; radius: number; species: HostileSpecies; count: number };

export const FRONTIER_POCKETS: readonly Pocket[] = [
  { id: 'canyon-den', name: 'Canyon den', center: { x: 21, z: -49 }, shelter: { x: 34, z: -30 }, radius: 9, species: 'shardback', count: 1 },
  { id: 'spring-den', name: 'Spring den', center: { x: -86, z: 99 }, shelter: { x: -103, z: 102 }, radius: 11, species: 'shardback', count: 1 },
  { id: 'ridge-pack', name: 'Splitstone pack', center: { x: -83, z: -40 }, shelter: { x: -63, z: -32 }, radius: 15, species: 'silt-hound', count: 2 },
  { id: 'watch-pack', name: 'Watch pack', center: { x: -113, z: -53 }, shelter: { x: -103, z: -31 }, radius: 16, species: 'silt-hound', count: 2 },
];

const pocketById = new Map(FRONTIER_POCKETS.map((pocket) => [pocket.id, pocket]));
const wagonEdges = ROADS.filter(({ kind }) => kind === 'wagon').flatMap(({ points, width }) =>
  points.slice(1).map((end, index) => {
    const start = points[index], reach = width * .5 + 2;
    return { start, end, reach, left: Math.min(start.x, end.x) - reach, right: Math.max(start.x, end.x) + reach,
      back: Math.min(start.z, end.z) - reach, front: Math.max(start.z, end.z) + reach };
  }));
const patrolOffsets = [[4.5, 1.8], [1.7, -4.8], [-3.9, -3.1], [-4.5, 3.5]] as const;
const attackHeight = 1.28;
const safeCamps = [...FRONTIER_POCKETS.map(({ shelter }) => shelter), { x: -117, z: -53 }];

function onGround(point: Point): Position {
  return { ...point, y: groundHeight(point.x, point.z) };
}

function onTransportRoad(point: Point) {
  return wagonEdges.some(({ start, end, reach, left, right, back, front }) =>
    point.x > left && point.x < right && point.z > back && point.z < front
    && nearestSegment(point.x, point.z, start, end).distance < reach);
}

function inPocket(point: Point, pocket: Pocket) {
  return distance(point, pocket.center) <= pocket.radius;
}

function atSafeCamp(point: Point) {
  return safeCamps.some((camp) => distance(point, camp) < 2.8);
}

export function frontierCombat(world: RoamSnapshot) {
  if (world.zone !== 'basin' || world.player.ride !== 'foot') return false;
  return FRONTIER_POCKETS.some((pocket) => inPocket(world.player, pocket)
    && world.frontier.enemies.some((enemy) => enemy.pocket === pocket.id && enemy.health > 0))
    && !atSafeCamp(world.player) && !onTransportRoad(world.player);
}

export function createFrontier(): FrontierState {
  return { engaged: false, sightings: [], enemies: FRONTIER_POCKETS.flatMap((pocket) =>
    Array.from({ length: pocket.count }, (_, index): FrontierEnemy => ({
      ...onGround({ x: pocket.center.x + index * 3.2, z: pocket.center.z + index * 2.3 }),
      id: pocket.id + '-' + index, pocket: pocket.id, species: pocket.species, slowUntil: 0,
      health: pocket.species === 'shardback' ? 4 : 3, mode: 'patrol', modeTick: 0,
      patrolIndex: index * 2, hitTick: null, yaw: 0, speed: 0,
    }))) };
}

function yawTo(from: Point, to: Point) {
  return Math.atan2(to.x - from.x, to.z - from.z);
}

function canSee(world: RoamSnapshot, a: Position, b: Position) {
  const samples = Math.max(1, Math.ceil(distance(a, b) / 1.2));
  for (let index = 1; index < samples; index++) {
    const t = index / samples;
    const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
    const y = a.y + (b.y - a.y) * t + .63;
    if (groundHeight(x, z) > y || blocked(world, { x, y, z }, .1, .16)) return false;
  }
  return true;
}

export function hurtFrontier(world: RoamSnapshot, id: string, amount: number, slowTicks = 0) {
  const before = world.frontier.enemies.find((enemy) => enemy.id === id);
  if (!before || before.health <= 0 || world.zone !== 'basin') return world;
  const health = Math.max(0, before.health - amount);
  const after: FrontierEnemy = { ...before, health, hitTick: world.tick, modeTick: world.tick, speed: 0,
    mode: health ? 'recover' : 'defeated', slowUntil: Math.max(before.slowUntil, world.tick + slowTicks) };
  return { ...world, frontier: { ...world.frontier, enemies: world.frontier.enemies.map((enemy) => enemy === before ? after : enemy) } };
}

function moveEnemy(world: RoamSnapshot, enemy: FrontierEnemy, pocket: Pocket, target: Point, speed: number) {
  const angle = yawTo(enemy, target);
  const stride = speed * (enemy.slowUntil > world.tick ? .38 : 1) * ROAM_STEP;
  const next = advanceFoot(world, enemy, Math.sin(angle) * stride, Math.cos(angle) * stride,
    enemy.species === 'silt-hound' ? .43 : .55, 1.18);
  if (!inPocket(next, pocket) || atSafeCamp(next) || onTransportRoad(next)) return { ...enemy, speed: 0, yaw: angle };
  return { ...enemy, ...next, speed: distance(enemy, next) / ROAM_STEP, yaw: angle };
}

function noticeAttack(world: RoamSnapshot, enemy: FrontierEnemy, pocket: Pocket, threatened: boolean) {
  const { player, tick } = world;
  const { reach, contactTick, forwardDot } = FRONTIER_ATTACKS[enemy.species];
  const near = distance(enemy, player);
  const facing = Math.cos(yawTo(enemy, player) - enemy.yaw);
  const canReach = threatened && near < reach && Math.abs(player.y - enemy.y) < attackHeight && canSee(world, enemy, player);
  if (tick - enemy.modeTick < contactTick) return { enemy, hit: false };
  const lunging = canReach && facing > forwardDot;
  const ending = lunging ? moveEnemy(world, enemy, pocket, player, 9.6) : enemy;
  return { enemy: { ...ending, mode: 'recover' as const, modeTick: tick }, hit: lunging };
}

function advanceEnemy(world: RoamSnapshot, enemy: FrontierEnemy, exposed: boolean) {
  if (enemy.health <= 0 || distance(enemy, world.player) > 86) return { enemy, hit: false };
  const pocket = pocketById.get(enemy.pocket)!;
  const threatened = exposed && !world.dialogue && inPocket(world.player, pocket);
  if (enemy.mode === 'windup') return noticeAttack(world, enemy, pocket, threatened);
  if (enemy.mode === 'recover' && world.tick - enemy.modeTick < 35) return { enemy, hit: false };
  const near = distance(enemy, world.player);
  const chasing = threatened && near < (enemy.mode === 'chase' ? 14 : 10) && canSee(world, enemy, world.player);
  if (chasing && near < 1.95 && Math.abs(enemy.y - world.player.y) < attackHeight) return {
    enemy: { ...enemy, speed: 0, mode: 'windup' as const, modeTick: world.tick, yaw: yawTo(enemy, world.player) }, hit: false,
  };
  const [dx, dz] = patrolOffsets[enemy.patrolIndex];
  const patrol = { x: pocket.center.x + dx, z: pocket.center.z + dz };
  const goal = chasing ? world.player : patrol;
  const next = moveEnemy(world, enemy, pocket, goal, chasing ? (enemy.species === 'silt-hound' ? 5.15 : 3.8) : 1.9);
  const patrolIndex = !chasing && (distance(next, patrol) < .38 || next.speed < .05)
    ? (enemy.patrolIndex + 1) % patrolOffsets.length : enemy.patrolIndex;
  return { enemy: { ...next, patrolIndex, mode: chasing ? 'chase' as const : 'patrol' as const }, hit: false };
}

function playerContact(world: RoamSnapshot) {
  const { player, tick } = world;
  if (player.swingTick === null || tick - player.swingTick !== ATTACK_CONTACT_TICK) return world;
  const { damage, reach, wide, slow } = contactStyle(player);
  let next = world;
  for (const enemy of world.frontier.enemies) {
    if (distance(enemy, player) > BASIN_SWORD.reach + reach || Math.abs(enemy.y - player.y) > 1.15
      || (!wide && Math.cos(yawTo(player, enemy) - player.yaw) < BASIN_SWORD.forwardDot) || !canSee(world, player, enemy)) continue;
    next = hurtFrontier(next, enemy.id, damage, slow);
  }
  return next;
}

export function advanceFrontier(world: RoamSnapshot): RoamSnapshot {
  if (world.zone !== 'basin') return world.frontier.engaged ? { ...world, frontier: { ...world.frontier, engaged: false } } : world;
  const exposed = frontierCombat(world);
  let next = playerContact(world);
  let attacker: FrontierEnemy | undefined;
  let sightings = next.frontier.sightings;
  let changed = next.frontier.engaged !== exposed;
  const enemies = next.frontier.enemies.map((enemy) => {
    const result = advanceEnemy(next, enemy, exposed);
    if (enemy.health > 0 && !sightings.includes(enemy.species) && distance(enemy, world.player) < 10
      && Math.abs(enemy.y - world.player.y) < 5) {
      sightings = [...sightings, enemy.species];
      changed = true;
    }
    if (result.enemy !== enemy) changed = true;
    if (result.enemy.mode === 'windup' && enemy.mode !== 'windup') {
      next = emitSound(next, enemy.species === 'silt-hound' ? 'silt-hound-tell' : 'shardback-tell', result.enemy);
    }
    if (result.hit) attacker = result.enemy;
    return result.enemy;
  });
  if (changed) next = { ...next, frontier: { enemies, engaged: exposed, sightings } };
  if (!attacker || (world.player.hitTick !== null && world.tick - world.player.hitTick < 47)) return next;
  const health = world.player.health - 1;
  const player = { ...next.player, health, hitTick: world.tick };
  if (health > 0) return { ...next, player };
  const recovery = pocketById.get(attacker.pocket)?.shelter ?? POINTS.spawn;
  return { ...next, player: { ...player, ...districtRecovery(next, onGround(recovery)), health: MAX_HEALTH, swingTick: null, speed: 0, gait: 'idle' },
    ...(next.district && { district: { ...next.district, opened: null, discovery: null } }),
    notice: 'You recovered at the nearest safe camp.' };
}
