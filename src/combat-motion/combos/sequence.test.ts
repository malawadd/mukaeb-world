import { Euler, Quaternion } from 'three';
import { describe, expect, it } from 'vitest';
import { jointChannels, sampleClip, type Vec3 } from '../../character/animations/model';
import { curvePose } from '../curves';
import { combatMotions, getCombatMotion } from '../motions';
import { createSoloSampler } from '../soloSampler';
import { sampleSequence } from './performance';
import { activeStep, limit, moveIds, presets, sequence } from './sequence';

describe('combo choreography', () => {
  it('covers every move, uses clip links and preserves individual beats in a mixed chain', () => {
    expect(new Set(presets.flatMap(preset => preset.chain))).toEqual(new Set(moveIds));
    expect(presets.every(preset => preset.chain.length <= limit)).toBe(true);
    const track = sequence(['slash', 'return', 'twin', 'comet'], true);
    expect(track.playback).toBe('once');
    expect(track.steps.map(step => step.start)).toEqual([0, 13, 26, 52]);
    expect(track.beats.map(beat => beat.frame)).toEqual([10, 23, 34, 46, 63, 70, 77, 87]);
    expect(activeStep(track, 25.99)?.id).toEqual('return');
    expect(activeStep(track, 26)?.id).toEqual('twin');
    for (const beat of track.beats) {
      expect(activeStep(track, beat.frame)).toBe(beat.step);
    }
  });

  it('keeps each join continuous, including gear changes, spinning and loop recovery', () => {
    const rotation = (angles: Vec3) => new Quaternion().setFromEuler(new Euler(...angles));
    for (const { chain } of presets) {
      const track = sequence(chain, false);
      const sample = (time: number) => sampleSequence(track, time, 1.34);
      expect(sample(track.frames - 1)).toEqual(sample(0));
      for (const step of track.steps) {
        for (const t of [step.start, step.start + 6, step.end]) {
          const a = sample(Math.max(0, t - .0001)), b = sample(t + .0001);
          for (const id of jointChannels) {
            const x = a.pose[id], y = b.pose[id];
            expect(rotation(x.rotation).angleTo(rotation(y.rotation))).toBeLessThan(.002);
            expect(Math.max(...x.position.map((v, i) => Math.abs(v - y.position[i])))).toBeLessThan(.002);
          }
          for (const key of ['gloves', 'frost', 'gauntlets', 'sword', 'advance'] as const) {
            expect(a[key]).toBeCloseTo(b[key], 3);
          }
          expect(Math.cos(a.pose.turn - b.pose.turn)).toBeCloseTo(1);
        }
      }
    }
  });

  it('keeps the sampled past stable when queuing moves or scrubbing an empty stage', () => {
    const empty = sequence([], true);
    expect(sampleSequence(empty, 0, 1.6)).toEqual(sampleSequence(empty, 14, 1.6));
    const initial = sequence(['frost', 'aerial'], true);
    const queued = sequence(['frost', 'aerial', 'hammer'], true);
    for (let t = 0; t < initial.steps[1].end; t += 1.25) {
      expect(sampleSequence(initial, t, 1.7)).toEqual(sampleSequence(queued, t, 1.7));
    }
  });

  it('can resume from a partial recovery and return to the same resting hands', () => {
    const rest = sampleSequence(sequence([], true), 0, 1.46);
    const single = sequence(['slash'], true);
    const extended = sequence(['slash', { id: 'hook', at: 22 }], true);
    expect(sampleSequence(single, 0, 1.46)).toEqual(rest);
    expect(sampleSequence(extended, extended.frames, 1.46)).toEqual(rest);
    for (const t of [13, 16.5, 21.99, 22]) {
      expect(sampleSequence(extended, t, 1.46)).toEqual(sampleSequence(single, t, 1.46));
    }
    expect(activeStep(extended, 21.9)?.id).toBe('slash');
    expect(activeStep(extended, 22)?.id).toBe('hook');
  });
});

describe('combat motion curves', () => {
  it('preserves authored key poses and matches incoming and outgoing velocity', () => {
    for (const { clip } of combatMotions) {
      const sample = (t: number) => curvePose(clip, t, sampleClip(clip, t), 1);
      for (const [time] of clip.keys) expect(sample(time)).toEqual(sampleClip(clip, time));
      for (const [time] of clip.keys.slice(1, -1)) {
        const h = .0001, a = sample(time - h), b = sample(time), c = sample(time + h);
        const residual = (x: number, y: number, z: number) => Math.abs((z - y) - (y - x)) / h;
        const errors = jointChannels.flatMap(id => (['position', 'rotation'] as const).flatMap(key =>
          b[id][key].map((value, i) => residual(a[id][key][i], value, c[id][key][i]))));
        expect(Math.max(...errors), clip.id).toBeLessThan(.002);
        expect(c.turn).toEqual(sampleClip(clip, time + h).turn);
      }
    }
  });

  it('shows solo trails in sync with preview cues and respects the effects switch', () => {
    const motion = getCombatMotion('sword-slash-out')!;
    const solo = createSoloSampler(motion, 'elastic', '', '');
    try {
      const display = { effects: true, overlay: false, reduced: false };
      const time = motion.clip.cues.find(c => c.name === 'blade-contact')!.frame;
      const stage = solo.sample(time, 0, display);
      expect(stage.actors).toHaveLength(1);
      expect(stage.vfx?.some(item => item.phase === 'travel')).toBe(true);
      expect(stage.vfx?.some(item => item.phase === 'impact')).toBe(false);
      expect(solo.sample(time, 0, { ...display, effects: false }).vfx).toEqual([]);
    } finally { solo.destroy(); }
  });
});
