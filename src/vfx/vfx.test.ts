import { describe, expect, it } from 'vitest';
import { actorSampleFrames, CELL, DIRECTIONS } from '../character/animations/framing';
import { ATTACK_CONTACT_TICK } from '../free-roam/sim/combat';
import { BASIN_SWORD, FRONTIER_ATTACKS, WARDEN_ATTACK } from '../free-roam/sim/attackTiming';
import { BEAM_PULSE_TICKS, SPELLS } from '../free-roam/sim/spells/catalog';
import { getStudy, vfxGroups, vfxStudies } from './catalog';
import { atlasProjection, measureStudy } from './framing';
import { frameAtTick, type Phase } from './model';
import { createStudySampler, studyStage } from './sampler';

describe('VFX study catalog', () => {
  it('covers the seven approved families and all playable spell outcomes', () => {
    expect(vfxGroups.map(({ studies }) => studies.length)).toEqual([6, 7, 11, 8, 10, 3, 9]);
    expect(new Set(vfxStudies.map(({ id }) => id)).size).toBe(54);
    expect(vfxGroups[0].studies.map(({ id }) => id)).toEqual(SPELLS.map(({ id }) => id));
    for (const spell of SPELLS) {
      const study = getStudy(spell.id);
      expect(study.status).toBe('playable');
      expect(study.variants.map(({ id }) => id)).toContain('receiver');
      const timed = study.cues.some(({ frame, sourceTick }) => frame === frameAtTick(spell.release) && sourceTick === spell.release);
      expect(timed, spell.id).toBe(true);
    }
    const releases = getStudy('sunthread-beam').cues.map(({ sourceTick }) => sourceTick);
    expect(releases).toEqual(expect.arrayContaining([0, BEAM_PULSE_TICKS, BEAM_PULSE_TICKS * 2]));
    const playableAttacks = vfxStudies.filter(({ family, status }) => (family === 'attacks' || family === 'enemies') && status === 'playable');
    expect(playableAttacks).toHaveLength(4);
    expect(playableAttacks.flatMap(({ cues }) => cues.filter(({ phase }) => phase === 'impact').map(({ sourceTick }) => sourceTick)))
      .toEqual(expect.arrayContaining([ATTACK_CONTACT_TICK, WARDEN_ATTACK.contactTick,
        FRONTIER_ATTACKS['silt-hound'].contactTick, FRONTIER_ATTACKS.shardback.contactTick]));
    expect(getStudy('sword-slash-out').radius).toBe(BASIN_SWORD.reach);
    expect(getStudy('cistern-warden-sweep').radius).toBe(WARDEN_ATTACK.reach);
  });

  it('samples all outcomes deterministically and fits authored geometry in the correct atlas columns', () => {
    for (const study of vfxStudies) {
      expect(new Set(study.variants.map(({ id }) => id)).size).toBe(study.variants.length);
      for (const variant of study.variants) {
        const key = `${study.id}/${variant.id}`;
        const sampler = createStudySampler(study, variant);
        try {
          const sample = actorSampleFrames(sampler.timeline);
          for (const { frame } of sampler.timeline.cues) expect(sample, key).toContain(frame);
          const fit = measureStudy(sampler, study.directional);
          expect(fit.worldHeight, key).toBeGreaterThan(0);
          const directions = (study.directional ? DIRECTIONS : [0]).map((direction) => atlasProjection(fit, direction));
          let marks = 0;
          for (const frame of sample) {
            const effects = sampler.sample(frame);
            marks += effects.length;
            sampler.actors(frame);
            for (const primitive of effects) {
              for (const { at } of directions) for (const point of primitive.points) {
                const { x, y } = at(point);
                if (!Number.isFinite(x + y) || x < 8 || x > CELL - 8 || y < 8 || y > CELL - 8) {
                  throw new Error(`${key} leaves the sprite area at ${frame}`);
                }
              }
            }
          }
          const before = sampler.sample(sample[Math.floor(sample.length / 2)]);
          sampler.sample(0);
          expect(sampler.sample(sample[Math.floor(sample.length / 2)]), key).toEqual(before);
          expect(marks, key).toBeGreaterThan(0);
        } finally {
          sampler.destroy();
        }
      }
    }
  });

  it('preserves ground warnings and phase anchors in the reduced and effects-only views', () => {
    const study = getStudy('fault-ring');
    const sampler = createStudySampler(study, study.variants[0]);
    try {
      const warning = sampler.timeline.cues.find(({ phase }) => phase === 'tell')?.frame ?? 0;
      const full = sampler.sample(warning + 1, false, 'tell');
      const reduced = sampler.sample(warning + 1, true, 'tell');
      expect(full.some(({ layer }) => layer === 'ground')).toBe(true);
      expect(reduced.some(({ layer }) => layer === 'ground')).toBe(true);
      const fit = measureStudy(sampler);
      const normal = studyStage(sampler, fit, warning + 1, 5, { reduced: true, onlyEffects: false, phase: 'tell' });
      const isolated = studyStage(sampler, fit, warning + 1, 5, { reduced: true, onlyEffects: true, phase: 'tell' });
      expect(isolated.vfx).toEqual(normal.vfx);
      expect(isolated.actors).toEqual([]);
      expect(isolated.props).toEqual([]);
      expect(normal.actors.length).toBeGreaterThan(0);
      expect(isolated.vfx?.every(({ phase }) => phase === 'tell' satisfies Phase)).toBe(true);
    } finally {
      sampler.destroy();
    }
  });

  it('keeps material impacts on their matching prop without spawning enemy targets', () => {
    for (const study of vfxGroups.find(({ id }) => id === 'materials')!.studies) {
      for (const variant of study.variants) {
        const sampler = createStudySampler(study, variant);
        try {
          expect(sampler.props, study.id).toHaveLength(1);
          expect(sampler.actors(0).some(({ id }) => id === 'vfx-target'), study.id).toBe(false);
        } finally {
          sampler.destroy();
        }
      }
    }
  });
});
