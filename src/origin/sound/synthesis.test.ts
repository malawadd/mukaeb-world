import { describe, expect, test } from 'vitest';
import { babyReveal } from '../character/blocking';
import { originDuration, originShots } from '../shots';
import { originCaptionAt } from './captions';
import { cueWindows, originCues, type ClipName } from './cues';
import { createOriginClip } from './synthesis';

const fakeContext = {
  createBuffer(_channels: number, length: number, sampleRate: number) {
    const samples = new Float32Array(length);
    return { duration: length / sampleRate, getChannelData: () => samples };
  },
} as unknown as AudioContext;

describe('opening soundscape', () => {
  test('aligns the first cry and daylight ambience with the actor and picture cuts', () => {
    expect(cueWindows.firstCry[0]).toBe(babyReveal);
    expect(cueWindows.courtyard).toEqual([originShots[5].start, originDuration]);
    expect(originCues.every((cue, index) => index === 0 || cue.at >= originCues[index - 1].at)).toBe(true);
    expect(originCaptionAt(babyReveal)).toContain('newborn');
    expect(originCaptionAt(originDuration)).toBeNull();
  });

  test('produces bounded tonal and effect samples with quiet edges', () => {
    const clips = new Set<ClipName>(['air', 'wind', ...originCues.map(({ clip }) => clip)]);
    for (const id of clips) {
      const samples = createOriginClip(fakeContext, id).getChannelData(0);
      let peak = 0;
      for (const value of samples) peak = Math.max(peak, Math.abs(value));
      expect(peak, id).toBeLessThanOrEqual(1);
      expect(peak, id).toBeGreaterThan(.025);
      expect(Math.abs(samples[0]), id).toBe(0);
      expect(Math.abs(samples[samples.length - 1]), id).toBeLessThan(.002);
    }
  });
});
