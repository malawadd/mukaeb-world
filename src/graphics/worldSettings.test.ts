import { afterEach, describe, expect, it, vi } from 'vitest';
import { createQualityMonitor, setGraphicsMode, worldGraphics } from './quality';
import { renderScale, sunSettings, validOverrides, worldDefaults } from './worldSettings';

afterEach(() => {
  vi.unstubAllGlobals();
  setGraphicsMode('auto');
});

describe('world graphics preferences', () => {
  it('permits lit scenery with inexpensive materials and no postprocessing', () => {
    setGraphicsMode('low', { shadows: 'high', filter: 'pcf' });
    const { settings } = worldGraphics();
    expect(settings).toMatchObject({ materials: false, contact: false, grade: false });
    expect(sunSettings(settings, true)).toEqual({ shadowQuality: 'high', shadowFilter: 'pcf', castShadow: true });
    setGraphicsMode('low');
    expect(sunSettings(worldGraphics().settings, true).castShadow).toBe(false);
  });

  it('keeps explicit overrides when auto lowers the base quality, even without storage', () => {
    vi.stubGlobal('navigator', { hardwareConcurrency: 8, deviceMemory: 8 });
    vi.stubGlobal('localStorage', { setItem() { throw new Error('Blocked'); } });
    setGraphicsMode('auto');
    setGraphicsMode('auto', { shadows: 'high', scale: '75' });
    const monitor = createQualityMonitor();
    for (let ms = 0; ms <= 8500; ms += 50) monitor(ms);
    expect(worldGraphics().settings).toEqual({ ...worldDefaults(false), shadows: 'high', scale: '75' });
    setGraphicsMode('high');
    expect(worldGraphics().settings).toEqual(worldDefaults(true));
  });

  it('rejects invalid saved options and unbounded sizes', () => {
    expect(validOverrides(null)).toEqual({});
    expect(validOverrides({ scale: '900', shadows: 'max', filter: [], contact: 1, grade: 'yes', fps: true, cost: 4 }))
      .toEqual({ fps: true });
    expect(renderScale('75', true, 2)).toBe(.75);
    expect(renderScale('150', false, 1)).toBe(1.5);
    expect(renderScale('auto', false, 3)).toBe(1);
    expect(renderScale('auto', true, 3)).toBe(1.5);
  });
});
