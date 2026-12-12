import { SHADOW_QUALITY_SIZE } from '@pixi/3d';
import { SsaoEffect } from '@pixi/3d/extras';
import { describe, expect, it } from 'vitest';
import { marketShadow, outdoorShadow, shadowBias, worldPasses } from './worldLight';

describe('lighting controls', () => {
  it('keeps contact shadows and color grading independent, with grading after contact', () => {
    expect(worldPasses(false)).toHaveLength(0);
    const high = worldPasses(true);
    expect(high).toHaveLength(2);
    expect(high[0]).toBeInstanceOf(SsaoEffect);
    const contact = { contact: true, grade: false };
    const grade = { contact: false, grade: true };
    expect(worldPasses(false, true, contact)).toEqual([expect.any(SsaoEffect)]);
    expect(worldPasses(false, true, grade)).toEqual([expect.any(high[1].constructor)]);
    expect(worldPasses(true, true, { contact: false, grade: false })).toHaveLength(0);
    expect(worldPasses(true, false, contact)).toHaveLength(0);
    expect(worldPasses(true, false, grade)).toHaveLength(1);
  });

  it('scales bias with filter width and map size and keeps Pixi’s per-cascade normal offset', () => {
    for (const quality of ['low', 'medium', 'high'] as const) {
      const biases = (['hard', 'pcf', 'pcf-high'] as const).map(filter => shadowBias(quality, filter));
      expect(biases[0]).toBeLessThan(biases[1]);
      expect(biases[1]).toBeLessThan(biases[2]);
      expect(biases[1] * SHADOW_QUALITY_SIZE[quality]).toBeCloseTo(1);
      for (const preset of [marketShadow, outdoorShadow]) {
        const shadow = preset(quality, 'pcf');
        expect(shadow).not.toHaveProperty('normalBias');
        expect(shadow.cascades).toBeGreaterThan(1);
        expect(shadow.bias).toBe(biases[1]);
      }
    }
  });
});
