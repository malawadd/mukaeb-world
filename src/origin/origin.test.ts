import { describe, expect, it } from 'vitest';
import { advanceStory } from '../profiles/storyProgress';
import { createChildhood, readLantern, stepChildhood } from './childhoodWorld';
import { createPlaybackClock } from './playbackClock';
import { birthCertificateTime, originDuration, originShotAt, originShots } from './shots';

describe('origin timeline', () => {
  it('has continuous shots, clamps the ending and resumes from the presented timestamp', () => {
    expect(originShots.map(({ start }) => start)).toEqual([0, 7, 19, 31, 43, 55]);
    expect(originShots.slice(1).every((shot, index) => shot.start === originShots[index].end)).toBe(true);
    expect(originShotAt(originDuration).id).toBe('childhood');
    const clock = createPlaybackClock(originDuration, 42.95);
    clock.tick(1_000, true);
    expect(clock.tick(1_050, true)).toBeCloseTo(43);
    clock.tick(1_100, false);
    expect(clock.tick(9_000, true)).toBeCloseTo(43);
    clock.resetFrame();
    expect(clock.tick(10_000, true)).toBeCloseTo(43);
    clock.seek(61);
    expect(clock.seconds).toBe(60);
  });

  it('holds the last family frame until the certificate checkpoint advances', () => {
    const clock = createPlaybackClock(originDuration, 52.6);
    clock.tick(1_000, true, birthCertificateTime);
    expect(clock.tick(2_000, true, birthCertificateTime)).toBe(53);
    expect(originShotAt(clock.seconds).id).toBe('embrace');
    expect(clock.tick(8_000, false, birthCertificateTime)).toBe(53);
    expect(clock.tick(8_000, true)).toBe(53);
    expect(originShotAt(clock.tick(10_000, true)).id).toBe('childhood');
  });
});

describe('childhood and story progress', () => {
  it('carries the lantern from the bench to the gate and places it only once', () => {
    let state = createChildhood();
    const rest = { x: 0, z: 0, interact: false };
    function hold(x: number, z: number, ticks: number) {
      for (let index = 0; index < ticks; index++) state = stepChildhood(state, { ...rest, x, z });
    }
    expect(stepChildhood(state, { ...rest, interact: true }).lantern).toBe('bench');
    hold(-1, 0, 31);
    hold(0, 1, 55);
    expect(state.prompt).toBe('lantern');
    state = stepChildhood(state, { ...rest, interact: true });
    expect(state.lantern).toBe('held');
    hold(1, 0, 43);
    hold(0, 1, 81);
    expect(state.prompt).toBe('gate');
    state = stepChildhood(state, { ...rest, interact: true });
    expect(state.lantern).toBe('placed');
    expect(readLantern(state).y).toBeGreaterThan(1);
    expect(stepChildhood(state, { ...rest, interact: true })).toBe(state);
  });

  it('accepts repeat acknowledgements without rearming an opening or granting later milestones early', () => {
    expect(advanceStory('opening', 'childhood')).toBe('childhood');
    expect(advanceStory('childhood', 'complete')).toBe('complete');
    expect(advanceStory('complete', 'childhood')).toBe('complete');
    expect(() => advanceStory('opening', 'complete')).toThrow();
    expect(() => advanceStory('legacy', 'childhood')).toThrow();
  });
});
