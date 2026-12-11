import type { BossId } from '../catalog';
import { distance, displace, hpMax, say, spark, unit, type GameState, type Point } from './model';

export const firstScale = { gloves: 2.85, gauntlets: 3.08, cannon: 2.67, frost: 2.92, bloom: 2.55, sun: 2.87, magnet: 2.86 };
const footprint = { gloves: 1.18, gauntlets: 1.01, cannon: 1.31, frost: 1.10, bloom: 1.16, sun: 1.10, magnet: 1.21 };
export const sealRadius = 2.05;
export const sealSites: Record<BossId, [number, number][]> = {
  gloves: [[-12, 5], [12, 5]],
  gauntlets: [[-11, -10], [11, 9]],
  cannon: [[12, 10], [-12, -8]],
  frost: [[-14, -3], [13, 6]],
  bloom: [[-11, 9], [11, 9]],
  sun: [[-12, 1], [12, -5]],
  magnet: [[-13, 8], [13, 1]],
};

export const sanctumFloor: Point[] = [
  { x: -13, z: -18 }, { x: 13, z: -18 }, { x: 18, z: -13 }, { x: 18, z: 13 },
  { x: 13, z: 18 }, { x: -13, z: 18 }, { x: -18, z: 13 }, { x: -18, z: -13 },
];

export function withinHall(p: Point, inset = 0) {
  return Math.max(Math.abs(p.x), Math.abs(p.z)) <= 18 - inset + 1e-6 &&
    Math.abs(p.x) + Math.abs(p.z) <= 31 - inset * Math.SQRT2 + 1e-6;
}

export function fitHall(p: Point, inset: number) {
  const limit = 18 - inset;
  p.x = Math.min(limit, Math.max(-limit, p.x));
  p.z = Math.min(limit, Math.max(-limit, p.z));
  const excess = Math.abs(p.x) + Math.abs(p.z) - (31 - inset * Math.SQRT2);
  if (excess > 0) {
    p.x -= Math.sign(p.x) * excess / 2;
    p.z -= Math.sign(p.z) * excess / 2;
  }
  return p;
}

export const sanctumScale = (s: GameState) => s.sanctum?.scale ?? 1;
export const bossRadius = (s: GameState) => s.sanctum ? footprint[s.id] * s.sanctum.scale : 1.12;
export const separation = (s: GameState) => s.sanctum ? bossRadius(s) + .83 : 2.28;

export function moveActor(s: GameState, p: Point, dir: Point, amount: number, originalBound?: number) {
  if (!s.sanctum) { displace(p, dir, amount, originalBound); return; }
  p.x += amount * dir.x;
  p.z += amount * dir.z;
  fitHall(p, p === s.boss ? bossRadius(s) + .24 : .72);
}

export function activeSeal(s: GameState, index: number) {
  const room = s.sanctum;
  if (room?.objective !== 'active' || !room.seals[index] || room.seals[index].value === 1) return false;
  if (s.id === 'cannon' || s.id === 'magnet') return index === 0 || room.seals[index - 1].value === 1;
  return true;
}

const instructions = {
  gloves: 'Ring both wind bells by crossing their seals',
  gauntlets: 'Step on both cooling plates between the tremors',
  cannon: 'Follow the two lit stars in order',
  frost: 'Slide through both mirror seals',
  bloom: 'Stay inside each blossom until it opens',
  sun: 'Reach both sun seals within 10 seconds',
  magnet: 'Cross the lit poles in order against the pull',
};

export function sanctumHint(s: GameState) {
  const room = s.sanctum;
  if (!room || s.mode !== 'arena') return;
  if (room.objective === 'active') {
    const n = room.seals.filter(m => m.value === 1).length;
    const left = room.timer > 0 ? ' · ' + Math.ceil(room.timer) + 's' : '';
    return instructions[s.id] + ' · ' + n + '/2' + left;
  }
  if (s.pattern) {
    const p = s.pattern;
    const zone = p.zones.find(z => z.delay + z.duration >= p.age);
    if (zone && s.id === 'sun' && zone.shape === 'circle') return zone.inner ? 'Eclipse · move in' : 'Eclipse · move out';
    return p.name;
  }
  if (s.opening > 0) return 'Exposed · your hits deal extra damage';
  if (distance(s.player, s.boss) > bossRadius(s) + 6) return 'Close the distance · dash across the hall';
}

export function beginRitual(s: GameState) {
  const room = s.sanctum!;
  room.objective = 'active';
  s.phaseChange = false;
  s.pattern = undefined;
  s.wait = 1.08;
  s.stagger = s.slow = s.snared = s.opening = 0;
  s.invincible = 1;
  s.queue.length = 0;
  say(s, 'The keeper is sealed', 1.1);
}

export function advanceRitual(s: GameState, dt: number) {
  const room = s.sanctum!;
  if (room.objective === 'done') {
    room.transition = Math.min(1, room.transition + dt / 1.2);
    const t = room.transition;
    room.scale = firstScale[s.id] * (1 + .102 * t * t * (3 - 2 * t));
    fitHall(s.boss, bossRadius(s) + .24);
    return;
  }
  if (room.objective !== 'active') return;
  const to = { x: 0, z: -5 };
  const delta = unit(to.x - s.boss.x, to.z - s.boss.z);
  moveActor(s, s.boss, delta, Math.min(distance(to, s.boss), 11 * dt));
  if (room.timer > 0 && (room.timer -= dt) <= 0) {
    for (const m of room.seals) m.value = 0;
    room.timer = 0;
    say(s, 'Sunlight faded · try both seals again');
  }
  for (const [i, m] of room.seals.entries()) {
    if (!activeSeal(s, i)) continue;
    const near = distance(s.player, m) <= sealRadius;
    if (s.id === 'bloom') m.value = Math.max(0, Math.min(1, m.value + (near ? dt / .65 : -dt)));
    else if (near) m.value = 1;
    if (m.value < 1) continue;
    if (s.id === 'sun' && room.timer === 0) room.timer = 10;
    s.hp = Math.min(hpMax, s.hp + 1);
    s.charge = Math.min(100, s.charge + 25);
    spark(s, 'seal', m);
    say(s, 'Seal awakened · heart restored', .8);
  }
  if (room.seals.some(m => m.value !== 1)) return;
  room.objective = 'done';
  room.timer = 0;
  s.pattern = undefined;
  s.wait = 1.08;
  s.invincible = 1.35;
  s.charge = 100;
  s.dash = s.cooldown = 0;
  s.phaseChange = false;
  s.shake = .23;
  say(s, 'Phase II · the keeper awakens', 1.47);
}
