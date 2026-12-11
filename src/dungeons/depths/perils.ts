import { say, spark, type Point } from '../game/model';
import type { Trip } from './journey';

export type Danger = Point & { w: number; d: number; at: number; length: number; name: string };

function warn(trip: Trip): Danger {
  const { state: s, room, route } = trip;
  const site = route.sites[room];
  const { x, z } = s.player;
  const at = s.time + (room === 3 ? 1.65 : 2);
  const across = { x: site.x, z, w: site.w, d: 4.3, at, length: .45 };
  const along = { x, z: site.z, w: 4.1, d: site.d, at, length: .6 };
  switch (s.id) {
    case 'gloves': return { ...along, name: 'Lightning' };
    case 'gauntlets': return { ...across, name: 'Furnace vent', length: 1.1 };
    case 'cannon': return { x, z, w: 6, d: 6, at, length: .42, name: 'Falling star' };
    case 'frost': return { ...along, w: 5.4, name: 'Breaking ice' };
    case 'bloom': return { x, z, w: 5, d: 5, at, length: 1.5, name: 'Wild roots' };
    case 'sun': return { ...across, d: 6, name: 'Sunbeam' };
    case 'magnet': return { ...across, name: 'Polarity reversal' };
  }
}

export function stepDanger(trip: Trip) {
  const { state: s, room, route } = trip;
  const site = route.sites[room];
  if (room <= trip.unlocked || s.player.z > site.z + 11 || Math.abs(s.player.x - site.x) > site.w / 2) {
    trip.danger = undefined;
    return 0;
  }
  if (s.time > trip.nextWave && !trip.danger) trip.danger = warn(trip);
  const hazard = trip.danger;
  if (!hazard) return 0;
  const age = s.time - hazard.at;
  if (age > hazard.length) {
    trip.danger = undefined;
    trip.nextWave = s.time + (room === 3 ? 1.1 : 2);
  } else if (age >= 0 && !s.dash && !s.invincible &&
      Math.abs(s.player.x - hazard.x) < hazard.w / 2 && Math.abs(s.player.z - hazard.z) < hazard.d / 2) {
    s.hp--;
    s.hurt = .34;
    s.invincible = 1.8;
    s.shake = .18;
    spark(s, 'hurt', s.player);
    say(s, hazard.name);
    if (!s.hp) s.mode = 'lost';
  }
  if (s.dash || age > 0) return 0;
  if (s.id === 'magnet') return Math.sign(route.sites[room].x - s.player.x) * 2.9;
  if (s.id === 'gloves') return Math.sin(s.time * 1.5) * 2.45;
  return 0;
}
