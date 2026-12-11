import type { BossId, GearId } from '../catalog';
import { arrival, bossMax, distance, hpMax, say, spark, unit, type GameState, type Input } from './model';
import { advanceMove } from './moves';
import { collide, ruinsFor } from './layout';
import { updatePattern } from './patterns';
import { advanceRitual, moveActor, separation } from './sanctumRules';
import { makeMarks, nearestMark, ready, updateTrial } from './trial';

export type { GameState, Input } from './model';

export function createGame(id: BossId, gear: GearId, arena: boolean): GameState {
  const marks = makeMarks(id);
  return {
    id, gear, mode: arena ? 'arena' : 'trial', time: 0,
    ...arrival(), ...arena ? {} : { player: { x: 0, z: 5.5 }, facing: Math.PI },
    hp: hpMax, bossHp: bossMax, charge: 100, speed: 0, step: 0,
    velocity: { x: 0, z: 0 }, direction: { x: 0, z: -1 },
    dash: 0, cooldown: 0, queue: [], chain: 0, streak: 0, combo: 0, beat: 0,
    wait: arena ? 1 : 1.8, invincible: 0, hurt: 0, stagger: 0, slow: 0, snared: 0, phaseChange: false, opening: 0,
    recoil: 0, shake: 0, resultTime: 0, marks, ruins: ruinsFor(id, marks), trialTime: 0,
    sparks: [], toast: '', toastTime: 0,
  };
}

function turn(from: number, to: number, dt: number) {
  return from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * (1 - Math.exp(-dt * 21));
}

function request(s: GameState, input: Input) {
  if (!input.action) return;
  if (input.action === 'dash') {
    if (s.cooldown > 0) return;
    s.direction = input.x || input.z ? unit(input.x, input.z) :
      s.mode === 'arena' ? unit(s.player.x - s.boss.x, s.player.z - s.boss.z) :
        { x: Math.sin(s.facing), z: Math.cos(s.facing) };
    s.dash = .32;
    s.cooldown = .83;
    s.snared = 0;
    s.move = undefined;
    s.queue.length = 0;
    s.velocity = { x: 0, z: 0 };
    spark(s, 'dodge', s.player);
  } else if (s.queue.length < 2) {
    if (input.action === 'special' && s.charge < 100) say(s, 'Build charge with hits', .7);
    else s.queue.push(input.action);
  }
}

function movePlayer(s: GameState, input: Input, dt: number) {
  const { player, boss, velocity } = s;
  const active = s.mode === 'arena';
  const hall = s.sanctum;
  const ritual = hall?.objective === 'active';
  const aim = active ? boss : nearestMark(s);
  const gap = distance(player, aim);
  const moving = input.x !== 0 || input.z !== 0;
  const dir = unit(input.x, input.z);
  const toward = unit(aim.x - player.x, aim.z - player.z);
  const dashing = s.dash > 0;
  if (dashing) {
    moveActor(s, player, s.direction, dt * (hall ? 21.2 : 10));
  } else {
    const slippery = (!active || ritual) && s.id === 'frost';
    const rate = 1 - Math.exp(-dt * (slippery ? 3.8 : 23));
    const speed = (s.snared > 0 ? 1.38 : s.move ? 4.03 : 5.3) * (hall ? 1.67 : 1);
    const stand = hall ? separation(s) + .11 : active ? 2.15 : 1;
    const close = !hall || gap < stand + 2.5;
    const lunge = s.move && !ritual && close && gap > stand && !moving ? 3.7 : 0;
    velocity.x += (dir.x * speed + toward.x * lunge - velocity.x) * rate;
    velocity.z += (dir.z * speed + toward.z * lunge - velocity.z) * rate;
    moveActor(s, player, velocity, dt);
  }
  const face = dashing ? s.direction : s.move || !moving && active ? toward : dir;
  if (face.x || face.z) s.facing = turn(s.facing, Math.atan2(face.x, face.z), dt);
  if (!s.pattern) s.bossFacing = turn(s.bossFacing, Math.atan2(-toward.x, -toward.z), dt);
  s.speed = Math.hypot(velocity.x, velocity.z);
  s.step += dt * s.speed;
}

// A rush can pass through Mukaeb, but its recovery must leave both silhouettes readable.
function separate(s: GameState) {
  const { player, boss, pattern } = s;
  const progress = pattern && pattern.age - pattern.zones[0].delay;
  const rushing = pattern?.to && progress !== undefined && progress >= 0 && progress < (pattern.travel ?? .26);
  if ((s.dash > 0 || rushing) && s.mode === 'arena') return;
  const gap = distance(player, boss);
  const limit = separation(s);
  if (gap > limit) return;
  const away = gap < .001 ? { x: 1, z: 0 } : unit(player.x - boss.x, player.z - boss.z);
  moveActor(s, player, away, limit - gap);
  moveActor(s, boss, away, -Math.max(0, limit - distance(player, boss)), 5.2);
}

function update(s: GameState, input: Input, dt: number) {
  s.time += dt;
  for (const key of ['cooldown', 'dash', 'invincible', 'hurt', 'recoil', 'stagger', 'slow', 'shake',
    'snared', 'toastTime', 'combo', 'opening'] as const) s[key] = Math.max(0, s[key] - dt);
  for (const fx of s.sparks) fx.age += dt;
  while (s.sparks[0]?.age > .68) s.sparks.shift();
  if (s.mode === 'lost' || s.mode === 'won') { s.resultTime += dt; return; }
  if (!s.combo) {
    s.chain = s.streak = 0;
    s.previous = undefined;
  }
  const strike = advanceMove(s, dt);
  if (!s.bossHp) { separate(s); return; }
  movePlayer(s, input, dt);
  if (s.sanctum) advanceRitual(s, dt);
  if (s.mode === 'trial') {
    collide(s.player, s.ruins);
    updateTrial(s, dt, strike);
  }
  if (s.mode === 'arena' || !ready(s)) updatePattern(s, dt);
  if (s.mode === 'arena') separate(s);
  else if (s.mode === 'trial' && s.pattern?.polarity) collide(s.player, s.ruins);
}

// Simulation time is in seconds and may be sampled without a renderer.
export function stepGame(s: GameState, input: Input, seconds: number) {
  if (s.mode === 'trial' || s.mode === 'arena') request(s, input);
  for (let left = seconds; left > 1e-8; left -= 1 / 60) update(s, input, Math.min(left, 1 / 60));
}
