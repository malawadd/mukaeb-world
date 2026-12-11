import { describe, expect, it } from 'vitest';
import { sigils } from '../catalog';
import { bossMax, distance, type GameState, type Input } from './model';
import { createPattern } from './patterns';
import { activeSeal, createSanctum, sanctumFloor, sanctumHint, sanctumScale, withinHall } from './sanctum';
import { beginRitual, bossRadius, fitHall } from './sanctumRules';
import { createGame, stepGame } from './world';

const idle = { x: 0, z: 0 };

// A keyboard playthrough. Only the eight movement directions, starting gear,
// and the same action buffer as the player are used. No state patches.
function play(s: GameState) {
  let n = 0;
  const stages = new Set<string>();
  const signals = new Set<string>();
  for (let tick = 0; tick < 650 && s.mode === 'arena'; tick++) {
    const room = s.sanctum!;
    stages.add(room.objective);
    const ritual = room.objective === 'active';
    if (ritual) signals.add(sanctumHint(s)!);
    const target = ritual ? room.seals.find((_, i) => activeSeal(s, i))! : s.boss;
    const close = distance(s.player, target) < (ritual ? 1.28 : bossRadius(s) + 1.26);
    let x = close ? 0 : target.x - s.player.x;
    let z = close ? 0 : target.z - s.player.z;
    if (Math.abs(x) > Math.abs(z) * 2.44) z = 0;
    if (Math.abs(z) > Math.abs(x) * 2.44) x = 0;
    const input: Input = { x: Math.sign(x), z: Math.sign(z) };
    if (close && !ritual && !s.queue.length) input.action = n++ % 3 === 2 ? 'gear' : 'sword';
    const first = s.pattern?.zones[0];
    const remaining = first && s.pattern ? first.delay - s.pattern.age : Infinity;
    if (!ritual && (s.id === 'gloves' || s.id === 'frost') && remaining > 0 && remaining <= .14 && s.cooldown <= 0) {
      input.action = 'dash';
      input.x = s.player.x > 0 ? -1 : 1;
      input.z = s.id === 'frost' && first?.angle === 0 ? (s.player.z < 0 ? 1 : -1) : 0;
    }
    stepGame(s, input, .1);
    if (!withinHall(s.player, .72) || !withinHall(s.boss, bossRadius(s))) throw new Error('Outside the hall at ' + tick);
    if (room.objective === 'active') expect(s.bossHp).toBe(bossMax / 2);
  }
  return { stages, signals };
}

describe('great halls', () => {
  it('keeps the old court and all eight hall edges independent', () => {
    const old = createGame('gloves', 'bare', true);
    expect(old.sanctum).toBeUndefined();
    expect(sanctumScale(old)).toBe(1);
    expect(sanctumHint(old)).toBeUndefined();
    expect(sanctumFloor).toHaveLength(8);
    expect(withinHall({ x: 17, z: 17 })).toBe(false);
    expect(withinHall({ x: -16, z: -14 })).toBe(true);
    for (const v of sanctumFloor) {
      expect(withinHall(v)).toBe(true);
      expect(withinHall(fitHall({ x: v.x * 2, z: v.z * 2 }, .72), .72)).toBe(true);
    }
  });

  for (const id of sigils) it('can clear ' + id + ' with keyboard actions through both phases', () => {
    const s = createSanctum(id, 'bare');
    const start = sanctumScale(s);
    expect(start).toBeGreaterThanOrEqual(2.5);
    const { stages, signals } = play(s);
    expect([...stages]).toEqual(['waiting', 'active', 'done']);
    expect(signals.size).toBeGreaterThanOrEqual(2);
    expect(sanctumScale(s)).toBeGreaterThan(start);
    expect(sanctumScale(s)).toBeLessThanOrEqual(3.4);
    expect(s.mode).toBe('won');
    expect(s.hp).toBeGreaterThan(0);
    expect(s.bossHp).toBe(0);
    expect(s.sanctum!.seals.every(m => m.value === 1)).toBe(true);
    expect(sanctumHint(s)).toBeUndefined();
  });

  it('prevents winning by pressing actions at the entrance or ignoring the room objective', () => {
    for (const id of sigils) {
      const s = createSanctum(id, 'bare');
      stepGame(s, { ...idle, action: 'sword' }, .29);
      expect(s.bossHp).toBe(bossMax);
      expect(s.player.z).toBe(12);
      for (let i = 0; i < 150 && s.mode === 'arena'; i++) stepGame(s, { ...idle, action: 'sword' }, .24);
      expect(s.bossHp).toBeGreaterThanOrEqual(bossMax / 2);
      expect(s.mode).not.toBe('won');
    }
  });

  it('announces different patterns and raises pressure after both seals', () => {
    const names = new Set<string>();
    for (const id of sigils) {
      const s = createSanctum(id, 'frost');
      const first = createPattern(s);
      names.add(first.name);
      s.sanctum!.objective = 'done';
      const second = createPattern(s);
      expect(second.zones[0].delay).toBeLessThan(first.zones[0].delay);
      expect(second.zones.length).toBeGreaterThan(first.zones.length);
      expect(second.zones.length).toBeLessThanOrEqual(9);
    }
    expect(names.size).toBe(7);
  });

  it('requires ordered stars, a short bloom hold and two sun seals in one cycle', () => {
    const stars = createSanctum('cannon', 'bare');
    beginRitual(stars);
    expect(activeSeal(stars, 1)).toBe(false);
    stars.player = { ...stars.sanctum!.seals[1] };
    stepGame(stars, idle, .2);
    expect(stars.sanctum!.seals[1].value).toBe(0);
    const bloom = createSanctum('bloom', 'bare');
    beginRitual(bloom);
    bloom.player = { ...bloom.sanctum!.seals[0] };
    stepGame(bloom, idle, .35);
    expect(bloom.sanctum!.seals[0].value).toBeCloseTo(.35 / .65);
    stepGame(bloom, idle, .33);
    expect(bloom.sanctum!.seals[0].value).toBe(1);
    const sun = createSanctum('sun', 'bare');
    beginRitual(sun);
    sun.player = { ...sun.sanctum!.seals[0] };
    stepGame(sun, idle, .1);
    expect(sanctumHint(sun)).toContain('1/2');
    sun.player = { x: -5, z: 8 };
    stepGame(sun, idle, 10);
    expect(sun.sanctum!.seals[0].value).toBe(0);
  });
});
