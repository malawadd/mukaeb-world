import { arrival, distance, hpMax, say, spark, type GameState, type Mark, type Point } from './model';
import type { BossId } from '../catalog';

export const conditions: Record<BossId, string> = {
  gloves: 'Dash through the three wind bells',
  gauntlets: 'Strike each drum at close range',
  cannon: 'Follow the golden stars in order',
  frost: 'Glide across the three mirrors',
  bloom: 'Stand still by each bud to water it',
  sun: 'Light all three seals within 14 seconds',
  magnet: 'Follow the lit poles against the pull',
};
export const center = { x: 0, z: 0 };
export const ready = (s: GameState) => s.marks.every(m => m.value === 1);
export const ordered = (id: BossId) => id === 'cannon' || id === 'magnet';
export function makeMarks(id: BossId): Mark[] {
  const rotated = { gloves: .18, gauntlets: -.36, cannon: .86, frost: 0, bloom: .49, sun: -.11, magnet: -.75 };
  return [0, 1, 2].map(i => {
    const a = Math.PI / 3 + rotated[id] + (id === 'magnet' ? -1 : 1) * Math.PI * 2 / 3 * i;
    return { x: 4.1 * Math.sin(a), z: 4.1 * Math.cos(a), value: 0 };
  });
}

export function awaken(s: GameState, mark: Mark) {
  mark.value = 1;
  spark(s, 'seal', mark);
  if (ready(s)) {
    s.pattern = undefined;
    say(s, 'Gate restored', .86);
  } else if (!s.trialTime && s.id === 'sun') s.trialTime = 14;
}

export function updateTrial(s: GameState, dt: number, strike: boolean) {
  if (ready(s)) {
    if (distance(s.player, center) <= 1.07) {
      s.mode = 'arena';
      s.hp = hpMax;
      s.charge = 100;
      s.wait = 1.65;
      s.beat = 0;
      s.invincible = 1;
      s.hurt = s.snared = s.dash = s.cooldown = 0;
      s.combo = s.chain = s.streak = 0;
      s.velocity = { ...center };
      s.move = s.previous = undefined;
      s.queue.length = 0;
      Object.assign(s, arrival());
      spark(s, 'seal', s.player);
      say(s, 'Guardian awakened');
    }
    return;
  }
  if (s.trialTime > 0 && (s.trialTime -= dt) <= 0) {
    s.marks.forEach(mark => { mark.value = 0; });
    say(s, 'The light faded · try again');
    s.trialTime = 0;
  }
  for (const mark of s.marks) {
    if (mark.value === 1) continue;
    const near = distance(s.player, mark) < (s.id === 'gauntlets' ? 2.31 : 1.02);
    if (s.id === 'bloom') {
      mark.value = Math.max(0, Math.min(1, mark.value + dt * (near && s.speed < .3 ? 1.06 : -.4)));
      if (mark.value === 1) awaken(s, mark);
    } else if (near && (s.id === 'gauntlets' ? strike : s.id !== 'gloves' || s.dash > 0)) {
      awaken(s, mark);
    }
    if (ordered(s.id)) break;
  }
}

export function nearestMark(s: GameState): Point {
  let best: Point = center;
  let gap = Infinity;
  for (const mark of s.marks) {
    if (mark.value >= 1) continue;
    const d = distance(s.player, mark);
    if (d < gap) { gap = d; best = mark; }
  }
  return best;
}
