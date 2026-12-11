import { distance, unit, type GameState, type Pattern, type Point, type Zone } from './model';
import { bossRadius, fitHall } from './sanctumRules';

const origin = { x: 0, z: 0 };
const disc = (p: Point, radius: number, delay: number, duration = .4, inner = 0): Zone => ({
  shape: 'circle', x: p.x, z: p.z, angle: 0, length: 0, radius, inner, delay, duration,
});
const lane = (p: Point, angle: number, width: number, delay: number, length = 54): Zone => ({
  ...disc(p, width / 2, delay), shape: 'lane', angle, length,
});
const wave = (p: Point, delay: number, radius = 33, duration = 2.55): Zone => ({
  ...disc(p, radius, delay, duration), shape: 'wave', thickness: 1.74,
});
const around = (p: Point, a: number, r: number) => ({ x: p.x + r * Math.sin(a), z: p.z + r * Math.cos(a) });

export function sanctumPattern(s: GameState): Pattern {
  const from = { ...s.boss }, target = { ...s.player };
  const hard = s.sanctum!.objective === 'done';
  const n = s.beat++;
  const even = n % 2 === 0;
  const dir = unit(target.x - from.x, target.z - from.z);
  const angle = Math.atan2(dir.x, dir.z);
  const start = hard ? .95 : 1.27;
  const cast = (name: string, zones: Zone[]): Pattern => ({
    name, from, age: 0, zones, duration: Math.max(...zones.map(z => z.delay + z.duration)) + .18,
  });
  if (s.sanctum!.objective === 'active') {
    const pulse = wave({ x: 0, z: -5 }, 1.15, 30, 2.85);
    const zones = [pulse];
    if (s.id === 'gauntlets') zones.push(wave(pulse, 2.46, 30, 2.85));
    if (s.id === 'gloves') zones.push(lane(target, angle, 3.55, 1.57));
    if (s.id === 'cannon') zones.push(disc(target, 3.83, 1.71));
    if (s.id === 'frost') zones.push(lane(origin, even ? .59 : -.59, 3.46, 2.46));
    if (s.id === 'bloom') zones.push(disc(origin, 6.63, 1.9, 1.15));
    if (s.id === 'sun') zones.push(disc(origin, 7.3, 1.63));
    return { ...cast('Seal pulse', zones), polarity: s.id === 'magnet' ? (even ? 1 : -1) : undefined };
  }
  switch (s.id) {
    case 'gloves': {
      const to = fitHall(around(from, angle, distance(from, target) + 4.3), bossRadius(s) + .34);
      const mid = { x: (to.x + from.x) / 2, z: (to.z + from.z) / 2 };
      const yaw = Math.atan2(to.x - from.x, to.z - from.z);
      const travel = Math.min(.88, Math.max(.36, distance(from, to) / 31));
      const charge = lane(mid, yaw, 6.15, start, distance(from, to) + 5.1);
      charge.duration = travel;
      const zones = [charge, disc(to, 7.4, start + travel + .53)];
      if (hard) {
        zones.push(lane(to, yaw + Math.PI / 2, 5.27, start + travel + 1.16));
        zones.push(disc(to, 14.9, start + travel + 1.66, .38, 7.4));
      }
      return { ...cast('Thunder run · leave the lane', zones), to, travel };
    }
    case 'gauntlets': {
      const zones = [disc(from, 6.64, start), wave(from, start + .08)];
      if (hard) {
        zones.push(wave(from, start + 1.17));
        zones.push(lane(target, angle + Math.PI / 2, 4.34, start + 2.36));
      } else if (!even) zones.push(disc(target, 4.1, start + 1.23));
      return cast('Foundry quake · dash through the wave', zones);
    }
    case 'cannon': {
      const zones = [disc(target, 4.79, start)];
      const count = hard ? 6 : 4;
      for (let i = 0; i < count; i++) {
        const a = angle + (even ? 1 : -1) * (i + 1) * Math.PI * 2 / count;
        zones.push(disc(around(origin, a, i % 2 ? 11.8 : 8.6), hard ? 4.82 : 4, start + .26 * (i + 1)));
      }
      if (hard) zones.push(disc(origin, 6.9, start + 2.18), disc(target, 6.6, start + 2.84));
      return cast('Falling stars · keep moving', zones);
    }
    case 'frost': {
      const cross = (p: Point, a: number, t: number) => [lane(p, a, 4.27, t, 75), lane(p, a + Math.PI / 2, 4.27, t, 75)];
      const a = even ? 0 : Math.PI / 4;
      const zones = [...cross(target, a, start), ...cross(origin, a + Math.PI / 4, start + 1.06)];
      if (hard) zones.push(...cross(target, a + Math.PI / 4, start + 2.16));
      return cast('Mirror lattice · find an open tile', zones);
    }
    case 'bloom': {
      const zones = [disc(target, 4.14, start, 1.24)];
      for (let i = 0; i < (hard ? 7 : 4); i++) {
        const a = angle + (even ? 1 : -1) * i * 1.24;
        zones.push(disc(around(origin, a, 5.3 + 1.28 * i), 4.24, start + .24 * i, 1.37));
      }
      if (hard) zones.push(disc(target, 6.41, start + 2.73, .74));
      return cast('Root spiral · dash to break free', zones);
    }
    case 'sun': {
      const eclipse = (outer: boolean, delay: number) =>
        outer ? disc(origin, 27, delay, .45, 9.46) : disc(origin, 10.57, delay, .45);
      const zones = [eclipse(even, start + .62), eclipse(!even, start + 2.35)];
      if (hard) {
        zones.push(lane(origin, angle, 4.12, start + 2.93));
        zones.push(eclipse(even, start + 3.96));
      }
      return cast('Sundial · cross the light', zones);
    }
    case 'magnet': {
      const zones = [even ? disc(from, 8.47, start + .53) : disc(from, 46, start + .53, .42, 11.4)];
      zones.push(lane(target, angle, 4.78, start + 1.33));
      if (hard) {
        zones.push(lane(target, angle + Math.PI / 2, 4.49, start + 1.91));
        zones.push(disc(from, 14.65, start + 2.78, .44, 8.4));
      }
      return { ...cast(even ? 'Attraction · move away' : 'Repulsion · move closer', zones), polarity: even ? 1 : -1 };
    }
  }
}
