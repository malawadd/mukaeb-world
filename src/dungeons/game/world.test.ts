import { describe, expect, it } from 'vitest';
import { sigils } from '../catalog';
import { bossMax, distance, hpMax, radius, type Input } from './model';
import { collide } from './layout';
import { contains, createPattern, shapeAt } from './patterns';
import { ready } from './trial';
import { createGame, stepGame } from './world';

const idle = { x: 0, z: 0 };
const act = (action: Input['action']): Input => ({ ...idle, action });

describe('keeper chambers', () => {
  it('keeps a navigable route between every seal and the gate', () => {
    for (const id of sigils) {
      const s = createGame(id, 'bare', false);
      for (const m of s.marks) for (let i = 0; i <= 28; i++) {
        const point = { x: m.x * i / 20, z: m.z * i / 20 };
        const original = { ...point };
        collide(point, s.ruins);
        expect(point, id).toEqual(original);
      }
    }
  });

  for (const id of sigils) it(id + ' has a playable seal circuit, a gate and a checkpoint fight', () => {
    const s = createGame(id, 'bare', false);
    expect(s.mode).toBe('trial');
    for (const m of s.marks) {
      s.player = { x: m.x, z: m.z };
      s.velocity = { ...idle };
      if (id === 'gloves') {
        stepGame(s, idle, .03);
        expect(m.value).toBe(0);
        stepGame(s, act('dash'), .03);
        stepGame(s, idle, .88);
      } else if (id === 'gauntlets') {
        stepGame(s, idle, .03);
        expect(m.value).toBe(0);
        stepGame(s, act('sword'), .63);
      } else if (id === 'bloom') {
        stepGame(s, idle, .22);
        expect(m.value).toBeLessThan(1);
        stepGame(s, idle, .87);
      } else stepGame(s, idle, .03);
      expect(m.value).toBe(1);
    }
    expect(ready(s)).toBe(true);
    expect(s.mode).toBe('trial');
    s.player = { ...idle };
    stepGame(s, idle, .1);
    expect(s.mode).toBe('arena');
    expect(s.hp).toBe(hpMax);
    expect(s.charge).toBe(100);
    expect(s.bossHp).toBe(bossMax);
    expect(s.pattern).toBeUndefined();
  });

  it('requires ordered stars and resets an expired sun circuit', () => {
    const stars = createGame('cannon', 'bare', false);
    stars.player = { ...stars.marks[2] };
    stepGame(stars, idle, .4);
    expect(stars.marks.map(m => m.value)).toEqual([0, 0, 0]);
    const sun = createGame('sun', 'bare', false);
    sun.player = { ...sun.marks[0] };
    stepGame(sun, idle, .1);
    expect(sun.trialTime).toBeGreaterThan(13);
    sun.player = { ...idle };
    stepGame(sun, idle, 14);
    expect(sun.marks[0].value).toBe(0);
  });
});

describe('keeper combat', () => {
  it('opens a short bonus window for avoiding an entire pattern and accelerates phase two', () => {
    const s = createGame('frost', 'bare', true);
    s.player = { x: 3, z: 3 };
    s.charge = 20;
    s.pattern = createPattern(s);
    stepGame(s, idle, s.pattern.duration + .04);
    expect(s.opening).toBeGreaterThan(.95);
    expect(s.charge).toBe(36);
    s.player = { x: s.boss.x - 2.54, z: s.boss.z };
    s.bossHp = bossMax / 2 + 1;
    stepGame(s, act('sword'), .34);
    expect(s.bossHp).toBeLessThan(bossMax / 2 - 7);
    expect(s.wait).toBeLessThanOrEqual(.28);
    stepGame(s, idle, .5);
    expect(s.pattern?.zones).toHaveLength(4);
  });

  it('supplies seven different patterns and more pressure in phase two', () => {
    const names = new Set<string>();
    for (const id of sigils) {
      const state = createGame(id, 'bare', true);
      const first = createPattern(state);
      names.add(first.name);
      state.bossHp = bossMax / 2;
      const second = createPattern(state);
      expect(second.zones.length).toBeGreaterThan(first.zones.length);
      expect(second.zones[0].delay).toBeLessThan(first.zones[0].delay);
    }
    expect(names.size).toBe(7);
  });

  it('applies damage only inside active marks and preserves the hole in an expanding ripple', () => {
    const s = createGame('gauntlets', 'bare', true);
    s.pattern = createPattern(s);
    const wave = s.pattern.zones[1];
    const middle = shapeAt(wave, wave.delay + wave.duration / 2);
    expect(contains(middle, s.boss)).toBe(false);
    expect(contains(middle, { x: s.boss.x, z: s.boss.z + middle.radius - .52 })).toBe(true);
    stepGame(s, idle, 1);
    expect(s.hp).toBe(hpMax);
    stepGame(s, idle, 2);
    expect(s.hp).toBe(hpMax - 1);
  });

  it('leaves a gap after Nimbo passes and can lose a round without claiming a win', () => {
    const s = createGame('gloves', 'bare', true);
    stepGame(s, idle, 2.56);
    expect(distance(s.player, s.boss)).toBeGreaterThanOrEqual(1.98);
    stepGame(s, idle, 43);
    expect(s.mode).toBe('lost');
    expect(s.hp).toBe(0);
    expect(s.bossHp).toBe(bossMax);
  });

  it('defeats each keeper with the starting gear and allows uninterrupted recovery', () => {
    for (const id of sigils) {
      const s = createGame(id, 'bare', true);
      for (let i = 0; i < 85 && s.mode === 'arena'; i++) {
        stepGame(s, act(i % 5 === 4 ? 'gear' : 'sword'), .18);
        expect(distance(s.player, idle)).toBeLessThanOrEqual(radius + .0001);
      }
      expect(s.mode, id).toBe('won');
      expect(s.pattern).toBeUndefined();
      expect(distance(s.player, s.boss)).toBeGreaterThanOrEqual(1.98);
      stepGame(s, act('dash'), 2);
      expect(s.resultTime).toBeGreaterThan(1.5);
      expect(s.bossHp).toBe(0);
    }
  });

  it('times mixed combos and preserves the order of queued inputs', () => {
    const s = createGame('gauntlets', 'gloves', true);
    s.player = { x: 1.3, z: .61 };
    stepGame(s, act('sword'), .08);
    stepGame(s, act('gear'), .08);
    stepGame(s, act('sword'), .08);
    expect(s.queue).toEqual(['gear', 'sword']);
    expect(s.bossHp).toBe(bossMax);
    stepGame(s, idle, .5);
    expect(s.move?.key).toBe('gear');
    expect(s.streak).toBe(2);
    expect(s.bossHp).toBeLessThan(bossMax - 22);
  });

  it('makes each inherited special matter in the next arena', () => {
    for (const gear of sigils) {
      const s = createGame('cannon', gear, true);
      s.hp = 4;
      s.pattern = createPattern(s);
      const gap = distance(s.player, s.boss);
      stepGame(s, act('special'), .83);
      expect(s.charge).toBe(0);
      expect(s.bossHp, gear).toBeLessThan(bossMax);
      if (gear === 'gloves') expect(s.streak).toBe(4);
      if (gear === 'frost') expect(s.slow).toBeGreaterThan(2);
      if (gear === 'sun') expect(s.invincible).toBeGreaterThan(1);
      if (gear === 'bloom') expect(s.hp).toBe(5);
      if (gear === 'magnet' || gear === 'gauntlets') expect(s.pattern).toBeUndefined();
      if (gear === 'magnet') expect(distance(s.player, s.boss)).toBeLessThan(gap);
      if (gear === 'cannon') expect(s.move?.range).toBeGreaterThan(7);
    }
  });
});
