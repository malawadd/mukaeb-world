import { bossMax, displace, distance, say, spark, unit, type GameState, type Pattern, type Point, type Zone } from './model';
import { sanctumPattern } from './sanctumPatterns';
import { moveActor, separation } from './sanctumRules';

const at = ({ x, z }: Point) => ({ x, z });
const north = { x: 0, z: 0 };
const circle = (p: Point, radius: number, delay: number, inner = 0, duration = .29): Zone => ({
  ...at(p), shape: 'circle', radius, delay, duration, inner, angle: 0, length: 0,
});
const lane = (p: Point, angle: number, width: number, delay: number, length = 15): Zone => ({
  ...circle(p, width / 2, delay), shape: 'lane', angle, length,
});
const wave = (p: Point, delay: number): Zone => ({
  ...circle(p, 10, delay, 0, 1.65), shape: 'wave',
});

export function createPattern(s: GameState): Pattern {
  if (s.sanctum) return sanctumPattern(s);
  const trial = s.mode === 'trial';
  const from = trial ? north : at(s.boss);
  const target = at(s.player);
  const hard = !trial && s.bossHp <= bossMax / 2;
  const dir = unit(target.x - from.x, target.z - from.z);
  const angle = Math.atan2(dir.x, dir.z);
  const even = s.beat++ % 2 === 0;
  const start = hard ? .81 : trial ? 1.3 : 1.05;
  const pattern = (name: string, zones: Zone[]): Pattern => ({
    name, zones, age: 0, from,
    duration: Math.max(...zones.map(z => z.delay + z.duration)) + .22,
  });
  switch (s.id) {
    case 'gloves': {
      const to = at(from);
      displace(to, dir, distance(from, target) + .75, 5.2);
      const mid = { x: (to.x + from.x) / 2, z: (to.z + from.z) / 2 };
      const zones = [lane(mid, angle, hard ? 2.5 : 1.95, start, distance(to, from) + 1.1),
        circle(to, 2.25, start + .58)];
      if (hard) zones.push(circle(to, 3.25, start + 1.21, 1.4));
      return { ...pattern('Comet flurry', zones), to };
    }
    case 'gauntlets': {
      const zones = [circle(from, 2.1, start), wave(from, start + .1)];
      if (hard) zones.push(wave(from, start + .92));
      return pattern('Quake vault', zones);
    }
    case 'cannon': {
      const zones = [circle(target, 1.81, start)];
      for (let i = 0; i < (hard ? 5 : 3); i++) {
        const a = angle + (even ? 1 : -1) * (i + 1) * 1.12;
        zones.push(circle({ x: 3.55 * Math.sin(a), z: 3.55 * Math.cos(a) }, 1.6, start + .28 * (i + 1)));
      }
      if (hard) zones.push(circle(north, 2.25, start + 1.84));
      return pattern('Supernova', zones);
    }
    case 'frost': {
      const cross = (a: number, t: number) => [lane(north, a, 1.71, t), lane(north, a + Math.PI / 2, 1.71, t)];
      const a = even ? 0 : Math.PI / 4;
      return pattern('Glacier crown', [...cross(a, start), ...hard ? cross(a + Math.PI / 4, start + .91) : []]);
    }
    case 'bloom': {
      const zones = [circle(target, 1.93, start, 0, 1.24)];
      for (let i = 0; i < (hard ? 5 : 3); i++) {
        const a = angle + i * 1.21;
        zones.push(circle({ x: 3.33 * Math.sin(a), z: 3.33 * Math.cos(a) }, 1.62, start + .18 * i, 0, 1.12));
      }
      return pattern('Briar spiral', zones);
    }
    case 'sun': {
      const eclipse = (outer: boolean, delay: number) =>
        outer ? circle(north, 6.7, delay, 3.15, .45) : circle(north, 3.72, delay, 0, .45);
      return pattern(even ? 'Eclipse · move in' : 'Eclipse · move out',
        [eclipse(even, start + .44), ...hard ? [eclipse(!even, start + 1.78)] : []]);
    }
    case 'magnet': {
      const inward = even || trial;
      const zones = [circle(from, inward ? 2.92 : 13, start + .34, inward ? 0 : 4.19, .38)];
      if (hard) zones.push(lane(from, angle, 1.62, start + .98, 24));
      return { ...pattern(inward ? 'Flux · pull' : 'Flux · push', zones), polarity: inward ? 1 : -1 };
    }
  }
}

export function shapeAt(zone: Zone, age: number) {
  const progress = Math.max(0, Math.min(1, (age - zone.delay) / zone.duration));
  if (zone.shape !== 'wave') return zone;
  const radius = 1.32 + (zone.radius - 1.32) * progress;
  return { ...zone, radius, inner: Math.max(0, radius - (zone.thickness ?? 1.07)) };
}

export function contains(zone: Zone, p: Point) {
  if (zone.shape === 'lane') {
    const x = p.x - zone.x, z = p.z - zone.z;
    const sin = Math.sin(zone.angle), cos = Math.cos(zone.angle);
    return Math.abs(x * cos - z * sin) <= zone.radius && Math.abs(x * sin + z * cos) <= zone.length / 2;
  }
  const d = distance(zone, p);
  return d <= zone.radius && d >= zone.inner;
}

function impact(s: GameState, zone: Zone) {
  if (zone.spent || s.invincible > 0 || s.dash > 0) return;
  zone.spent = true;
  s.hp--;
  s.hurt = .34;
  s.invincible = 1.05;
  s.shake = .2;
  s.charge = Math.min(100, s.charge + 13);
  s.chain = s.streak = s.combo = 0;
  spark(s, 'hurt', s.player);
  if (s.id === 'bloom') {
    s.snared = .88;
    say(s, 'Entangled · dash free');
  }
  if (s.hp === 0) {
    s.mode = 'lost';
    s.resultTime = 0;
  }
}

export function updatePattern(s: GameState, dt: number) {
  const trial = s.mode === 'trial';
  const hall = s.sanctum;
  const ritual = hall?.objective === 'active';
  if (s.stagger > 0) return;
  const tick = s.slow > 0 ? .48 * dt : dt;
  if (!s.pattern) {
    if (s.phaseChange) {
      s.phaseChange = false;
      s.wait = Math.min(.28, s.wait);
    }
    s.wait -= tick;
    if (s.wait <= 0) s.pattern = createPattern(s);
    if (!trial && !s.pattern && !ritual) {
      const ideal = hall ? separation(s) + (s.id === 'cannon' ? 2.5 : .54) :
        s.id === 'cannon' ? 4.7 : s.id === 'sun' ? 3.4 : 2.1;
      const gap = distance(s.player, s.boss);
      const direction = unit(s.player.x - s.boss.x, s.player.z - s.boss.z);
      const speed = s.bossHp <= bossMax / 2 ? 2.3 : 1.62;
      moveActor(s, s.boss, direction, Math.max(-.7, Math.min(1, gap - ideal)) * tick * speed * (hall ? 1.92 : 1), 5.1);
    }
    return;
  }
  const p = s.pattern;
  p.age += tick;
  if (p.polarity && s.dash <= 0 && p.age < p.zones[0].delay) {
    const toward = unit(p.from.x - s.player.x, p.from.z - s.player.z);
    moveActor(s, s.player, toward, dt * p.polarity * (hall ? ritual ? 3.4 : 4.8 : trial ? 1.24 : 2.2));
  }
  if (p.to && !trial) {
    const t = Math.min(1, Math.max(0, (p.age - p.zones[0].delay) / (p.travel ?? .26)));
    s.boss.x = p.from.x + (p.to.x - p.from.x) * t;
    s.boss.z = p.from.z + (p.to.z - p.from.z) * t;
  }
  for (const zone of p.zones) {
    if (p.age < zone.delay || p.age > zone.delay + zone.duration) continue;
    if (contains(shapeAt(zone, p.age), s.player)) impact(s, zone);
  }
  if (p.age > p.duration) {
    if (!trial && !ritual && !p.zones.some(z => z.spent)) {
      s.opening = 1.13;
      s.charge = Math.min(100, s.charge + 16);
      say(s, 'Clean dodge · bonus damage', .93);
    }
    s.wait = trial ? 1.52 : s.bossHp <= bossMax / 2 ? .78 : 1.22;
    s.pattern = undefined;
  }
}
