import { moves, type MoveId } from '../../combat-motion/combos/sequence';
import { hands } from '../../workshop/catalog';
import type { GearId } from '../catalog';
import { bossMax, distance, hpMax, say, spark, unit, type GameState, type Move } from './model';
import { beginRitual, bossRadius, moveActor, separation } from './sanctumRules';

const route: MoveId[] = ['slash', 'return', 'spin', 'aerial', 'finish'];
const reach: Record<GearId, number> = {
  bare: 3, gloves: 3.24, gauntlets: 3.62, cannon: 7.6, frost: 4.2, bloom: 5.1, sun: 4.9, magnet: 5.2,
};
const handLabels = Object.fromEntries(hands.map(h => [h.id, h]));

export function moveFor(s: GameState, key: Move['key']): Move {
  if (key === 'sword') {
    const clip = route[s.chain % route.length];
    const { label, hits, length } = moves[clip];
    const fps = clip === 'spin' ? 49 : 38;
    return { key, label, clip, hits: hits.map(f => f / fps), age: 0, length: length / fps,
      damage: clip === 'finish' ? 15 : clip === 'spin' ? 11 : 8, range: clip === 'spin' ? 3.85 : 3.17 };
  }
  const special = key === 'special';
  const length = special ? 1.26 : .67;
  const { attack, special: skill } = handLabels[s.gear];
  const timing = s.gear === 'gloves' && special ? [.29, .39, .49, .63]
    : s.gear === 'cannon' && !special ? [.36, .54] : [special ? .63 : .42];
  const damage = special ? 24 : s.gear === 'gauntlets' ? 15 : s.gear === 'gloves' ? 14 : 12;
  return { key, label: (special ? skill : attack)!, age: 0, length,
    hits: timing.map(t => t * length), damage: damage / timing.length, range: reach[s.gear] + (special ? 1.75 : 0) };
}

function gearEffect(s: GameState, special: boolean) {
  switch (s.gear) {
    case 'gloves': s.recoil = .3; s.stagger = special ? .35 : .13; break;
    case 'gauntlets':
      s.stagger = special ? 1 : .3;
      if (special) s.pattern = undefined;
      break;
    case 'cannon': s.shake = special ? .3 : .16; break;
    case 'frost':
      s.slow = special ? 2.7 : 1.15;
      if (special) s.stagger = 1.2;
      break;
    case 'bloom':
      s.slow = 1.4;
      if (special && s.hp < hpMax) {
        s.hp++;
        spark(s, 'heal', s.player);
      }
      break;
    case 'sun': if (special) s.invincible = 2.1; break;
    case 'magnet': {
      const toward = unit(s.player.x - s.boss.x, s.player.z - s.boss.z);
      const room = distance(s.player, s.boss) - (s.sanctum ? separation(s) : 2.12);
      moveActor(s, s.boss, toward, Math.min(s.sanctum ? 4.9 : 2.55, Math.max(0, room)), 5.05);
      if (special) { s.pattern = undefined; s.wait = 1.85; }
      else if (s.pattern?.to) s.pattern.to = undefined;
      break;
    }
  }
}

function land(s: GameState, move: Move) {
  if (s.mode !== 'arena') return;
  const hall = s.sanctum;
  if (hall?.objective === 'active') return;
  const gap = distance(s.boss, s.player);
  if (gap > move.range + (hall ? bossRadius(s) - 1.12 : 0)) {
    say(s, 'Move closer', .55);
    return;
  }
  const before = s.bossHp;
  const mixed = s.previous && s.previous.key !== move.key && s.combo > 0;
  const damage = Math.round(move.damage * (mixed ? 1.25 : 1) * (s.opening > 0 ? 1.38 : 1) * (hall ? .46 : 1));
  const floor = hall?.objective === 'waiting' ? bossMax / 2 : 0;
  s.bossHp = Math.max(floor, s.bossHp - damage);
  s.recoil = .25;
  s.shake = .12;
  if (move.key !== 'sword') gearEffect(s, move.key === 'special');
  if (move.key !== 'special') s.charge = Math.min(100, s.charge + (mixed ? 19 : 12));
  s.streak++;
  const toward = unit(s.player.x - s.boss.x, s.player.z - s.boss.z);
  const offset = hall ? bossRadius(s) * .88 : 0;
  spark(s, 'hit', { x: s.boss.x + offset * toward.x, z: s.boss.z + offset * toward.z }, before - s.bossHp);
  if (before > bossMax / 2 && s.bossHp <= bossMax / 2) {
    if (hall) { beginRitual(s); return; }
    s.phaseChange = true;
    say(s, 'Phase II · the seal cracks', 1.4);
  }
  if (s.bossHp === 0) {
    s.pattern = undefined;
    s.mode = 'won';
    s.shake = .32;
    s.resultTime = 0;
  }
}

export function advanceMove(s: GameState, dt: number) {
  if (s.dash > 0) return false;
  if (s.sanctum?.objective === 'active') {
    s.queue.length = 0;
    s.move = undefined;
    return false;
  }
  if (!s.move && s.queue.length) {
    const key = s.queue.shift()!;
    if (key === 'special' && s.charge < 100) {
      say(s, 'Build charge with hits', 1);
      return false;
    }
    s.move = moveFor(s, key);
    if (key === 'special') s.charge = 0;
    s.chain++;
    s.combo = s.move.length + .74;
  }
  const move = s.move;
  if (!move) return false;
  const prev = move.age;
  move.age += dt;
  let strike = false;
  for (const at of move.hits) {
    if (prev < at && move.age >= at) {
      land(s, move);
      strike = true;
    }
  }
  if (move.age >= move.length) {
    s.previous = move;
    s.move = undefined;
  }
  return strike;
}
