import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createQualityMonitor, graphicsTier, setGraphicsMode } from './quality';

beforeEach(() => {
  vi.stubGlobal('navigator', { hardwareConcurrency: 8, deviceMemory: 8 });
  vi.stubGlobal('localStorage', { setItem: vi.fn() });
  setGraphicsMode('auto');
});

afterEach(() => vi.unstubAllGlobals());

it.each([[2, 8], [8, 4], [4, undefined]])('starts low for %i threads and %s GiB', (hardwareConcurrency, deviceMemory) => {
  vi.stubGlobal('navigator', { hardwareConcurrency, deviceMemory });
  setGraphicsMode('auto');
  expect(graphicsTier()).toBe('low');
  setGraphicsMode('high');
  expect(graphicsTier()).toBe('high');
});

it('ignores a short slowdown and a long pause, then stays low after two slow windows', () => {
  const monitor = createQualityMonitor();
  const frames = (from: number, to: number, interval: number) => {
    for (let time = from; time <= to; time += interval) monitor(time);
  };
  frames(0, 5000, 50);
  frames(5020, 8000, 20);
  frames(8050, 11000, 50);
  expect(graphicsTier()).toBe('high');
  frames(30000, 35000, 50);
  expect(graphicsTier()).toBe('high');
  frames(35050, 38000, 50);
  expect(graphicsTier()).toBe('low');
  frames(38020, 48000, 20);
  expect(graphicsTier()).toBe('low');
  expect(localStorage.setItem).toHaveBeenCalledTimes(1);
  setGraphicsMode('auto');
  expect(graphicsTier()).toBe('high');
});

it('honors manual overrides even when storage is blocked and frames are slow', () => {
  vi.stubGlobal('localStorage', { setItem() { throw new Error('Blocked'); } });
  const monitor = createQualityMonitor();
  setGraphicsMode('low');
  expect(graphicsTier()).toBe('low');
  setGraphicsMode('high');
  for (let time = 0; time <= 12000; time += 100) monitor(time);
  expect(graphicsTier()).toBe('high');
});
