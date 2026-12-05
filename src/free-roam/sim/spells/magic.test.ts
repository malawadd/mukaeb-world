import { describe, expect, it } from 'vitest';
import { getClip } from '../../../character/animations/catalog';
import { FPS } from '../../../character/animations/model';
import { FIELD_ACTIVITIES } from '../field/activities';
import { heightAt } from '../terrain';
import type { RoamSnapshot } from '../types';
import { EMPTY_INPUT, createRoam, stepRoam } from '../world';
import { BEAM_PULSE_TICKS, CHARGE_TICKS, FOCUS_TICKS, getSpell, MAX_FOCUS, SPELLS } from './catalog';
import { spellPlayback } from './playback';
import { restoreFocus } from './state';
import type { SpellId } from './types';

function advance(world: RoamSnapshot, ticks: number) {
  for (let i = 0; i < ticks; i++) world = stepRoam(world);
  return world;
}

function cast(world: RoamSnapshot, spell: SpellId) {
  return stepRoam(world, { ...EMPTY_INPUT, selectSpell: spell, cast: true });
}

function downstairs(z: number, x = 0): RoamSnapshot {
  const world = createRoam('dungeon');
  return { ...world, player: { ...world.player, x, z, yaw: Math.PI } };
}

describe('Windscar offensive magic', () => {
  it.each(SPELLS)('matches the live $label clip release cue and spends its Focus once', (spell) => {
    const clip = getClip(spell.clip)!;
    const cue = clip.cues.find(({ name }) => name === 'release' || name === 'effect-start')!;
    const offset = spell.id === 'ridge-lightning' ? CHARGE_TICKS : 0;
    expect(spell.release).toBe(offset + Math.ceil(cue.frame / FPS * 60));
    const started = cast(createRoam(), spell.id);
    expect(started.magic.focus).toBe(MAX_FOCUS - spell.cost);
    expect(started.magic.cast?.id).toBe(spell.id);
    expect(spellPlayback(started, false)?.clip.id).toBe(offset ? 'cast-charge' : spell.clip);
    const releaseCue = `${spell.id}-release`;
    if (spell.release) {
      const before = advance(started, spell.release - 1);
      expect(before.magic.effects).toHaveLength(0);
      expect(before.sound.events.some(({ cue }) => cue === releaseCue)).toBe(false);
      const released = advance(before, 1);
      expect(released.magic.effects[0]?.id).toBe(spell.id);
      expect(released.sound.events.filter(({ cue }) => cue === releaseCue)).toHaveLength(1);
    } else {
      expect(started.magic.effects[0]?.kind).toBe('beam');
    }
    const settled = advance(started, spell.duration);
    expect(settled.magic.cast).toBeNull();
    expect(settled.magic.focus).toBe(MAX_FOCUS - spell.cost);
  });

  it('locks movement and rejects another cast or sword swing during wind-up', () => {
    const start = cast(downstairs(15), 'ridge-lightning');
    const other = stepRoam(start, { ...EMPTY_INPUT, selectSpell: 'fault-ring', cast: true, attack: true, x: 1 });
    expect(other.magic.selected).toBe('fault-ring');
    expect(other.magic.cast).toEqual(start.magic.cast);
    expect(other.magic.focus).toBe(5);
    expect(other.player.x).toBe(start.player.x);
    expect(other.player.swingTick).toBeNull();
  });

  it('blocks casting while carrying cargo, in flight, mounted, or talking', () => {
    const start = createRoam();
    const carrying = { ...start, life: { ...start.life, delivery: { ...start.life.delivery, helpOwner: 'player' as const } } };
    const talking = { ...start, dialogue: { speaker: 'Nima', text: 'Ready?' } };
    const mounted = { ...start, player: { ...start.player, ride: 'horse' as const } };
    const flying = { ...start, player: { ...start.player, ride: 'flight' as const, y: 14 } };
    for (const world of [carrying, talking, mounted, flying]) {
      expect(cast(world, 'ember-bolt').magic).toMatchObject({ cast: null, focus: 8 });
    }
  });

  it('stops a bolt at the cistern barrier and leaves the sword-only gate intact', () => {
    const start = downstairs(4.3);
    const finished = advance(cast(start, 'ember-bolt'), 41);
    const gate = finished.breakables.find(({ id }) => id === 'crumbly-gate')!;
    const impact = finished.magic.effects.find(({ kind }) => kind === 'impact');
    expect(impact?.at.z).toBeGreaterThan(0);
    expect(gate.health).toBe(gate.maxHealth);
    expect(finished.monsters.find(({ id }) => id === 'vault-warden')?.health).toBe(3);
  });

  it('hits and slows a warden once with a Frost Shard', () => {
    const start = downstairs(11);
    const monster = { ...start.monsters[0], x: 0, z: 6, yaw: 0 };
    const aimed = { ...start, monsters: [monster] };
    const after = advance(cast(aimed, 'frost-shard'), 47);
    expect(after.monsters[0].health).toBe(2);
    expect(after.monsters[0].slowUntil).toBeGreaterThan(after.tick);
    expect(after.magic.projectiles).toHaveLength(0);
    expect(advance(after, 5).monsters[0].health).toBe(2);
  });

  it('limits the channel to four pulses and keeps one active beam', () => {
    let world = cast(createRoam(), 'sunthread-beam');
    const startedAt = world.tick;
    const pulses = new Set<number>();
    for (let i = 0; i < getSpell('sunthread-beam').duration; i++) {
      expect(world.magic.effects).toHaveLength(1);
      pulses.add(world.magic.effects[0].startedTick - startedAt);
      world = stepRoam(world);
    }
    expect([...pulses]).toEqual([0, BEAM_PULSE_TICKS, BEAM_PULSE_TICKS * 2, BEAM_PULSE_TICKS * 3]);
    expect(world.magic.cast).toBeNull();
    expect(world.magic.effects).toHaveLength(0);
  });

  it('completes the six authored Spellcraft Yard targets with actual casts', () => {
    const yard = FIELD_ACTIVITIES.find((entry) => entry.mode === 'practice')!;
    const start = createRoam();
    let world: RoamSnapshot = {
      ...start, field: { ...start.field, activeTrial: { id: yard.id, nextGate: 0, startedTick: null } },
    };
    for (const [index, target] of yard.targets.entries()) {
      const gap = target.spell === 'clay-orb' ? 7.6 : target.spell === 'fault-ring' ? 2 : 4;
      const x = target.x, z = target.z + gap;
      world = restoreFocus({ ...world, player: { ...world.player, x, z, y: heightAt('basin', x, z), yaw: Math.PI } });
      world = advance(cast(world, target.spell), getSpell(target.spell).duration + 34);
      expect(world.field.activeTrial?.nextGate, target.spell).toBe(index + 1 === yard.targets.length ? undefined : index + 1);
    }
    expect(world.field.activeTrial).toBeNull();
  });

  it('requires consecutive quiet ticks, interrupts a charge on a hit, and refills at rest', () => {
    const start = cast(createRoam(), 'ridge-lightning');
    const due = start.tick + 1;
    const hit = { ...start, player: { ...start.player, hitTick: due } };
    const interrupted = stepRoam(hit);
    expect(interrupted.magic).toMatchObject({ cast: null, focus: 5, quietSince: due });
    const almost = advance(interrupted, FOCUS_TICKS - 1);
    expect(almost.magic.focus).toBe(5);
    expect(stepRoam(almost).magic.focus).toBe(6);
    expect(restoreFocus(interrupted).magic.focus).toBe(8);
  });
});
