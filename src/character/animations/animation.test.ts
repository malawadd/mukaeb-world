import { describe, expect, it } from 'vitest';
import { animationClips, animationGroups } from './catalog';
import { actorSampleFrames, CELL, DIRECTIONS, PAGE_ROWS, PIVOT } from './framing';
import { effectIds, sampleClip, sampleTravel } from './model';

describe('character animation catalog', () => {
  it('includes the full set of uniquely addressable clips and spell layers', () => {
    expect(animationGroups.map(({ clips }) => clips.length)).toEqual([10, 12, 12, 13, 8, 14, 12]);
    expect(new Set(animationClips.map(({ id }) => id)).size).toBe(81);
    expect([...new Set(animationClips.flatMap(({ effects }) => effects))].sort()).toEqual([...effectIds].sort());
    expect(DIRECTIONS).toHaveLength(8);
    expect(CELL * PAGE_ROWS).toBe(2048);
    expect(PIVOT.x).toBe(CELL / 2);
    expect(PIVOT.y).toBeGreaterThan(CELL / 2);
    expect(PIVOT.y).toBeLessThan(CELL);
  });

  it('keeps ordered keys, seamless loops, and exact samples for contact cues', () => {
    for (const clip of animationClips) {
      const keyFrames = clip.keys.map(([frame]) => frame);
      const samples = actorSampleFrames(clip);
      expect(keyFrames[0], clip.id).toBe(0);
      expect(keyFrames.at(-1), clip.id).toBe(clip.frames);
      expect(keyFrames, clip.id).toEqual([...new Set(keyFrames)].sort((a, b) => a - b));
      expect(samples[0], clip.id).toBe(0);
      for (const { frame, name } of clip.cues) {
        const at = clip.playback === 'loop' && frame === clip.frames ? 0 : frame;
        expect(samples, `${clip.id} ${name}`).toContain(at);
      }
      if (clip.playback === 'loop') {
        expect(samples.at(-1), clip.id).toBeLessThan(clip.frames);
        expect(sampleClip(clip, clip.frames), clip.id).toEqual(sampleClip(clip, 0));
        expect(sampleClip(clip, clip.frames + 2), clip.id).toEqual(sampleClip(clip, 2));
      } else {
        expect(samples.at(-1), clip.id).toBe(clip.frames);
        expect(sampleClip(clip, clip.frames + 2), clip.id).toEqual(sampleClip(clip, clip.frames));
      }
      const travel = clip.travel.map(([frame]) => frame);
      expect(travel, clip.id).toEqual([...new Set(travel)].sort((a, b) => a - b));
      expect(sampleTravel(clip, clip.frames).every(Number.isFinite), clip.id).toBe(true);
      const empty = samples.some((frame) => sampleClip(clip, frame).hidden);
      expect(empty, clip.id).toBe(clip.id === 'cast-blink-out' || clip.id === 'cast-blink-in');
    }
  });
});
