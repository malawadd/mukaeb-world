import { expect, it, vi } from 'vitest';
import { createAshglass, ashglassGuide } from '../dungeon/kilnSimulation';
import { readAshglassCheckpoint, advanceAshglassCheckpoint } from './ashglassCheckpoint';
import { emptyQuestBook } from './questBook';
import { restoreQuestBook, saveQuestBook } from './questSave';

it('keeps each completed coat on reload and reopens with safely banked bellows', () => {
  const partial = { west: 1, east: 2, north: 0, pockets: 0, dry: true } as const;
  const restored = createAshglass(false, partial);
  expect(restored.kiln).toMatchObject({ dry: true, phase: 'glaze', bellows: { west: 0, east: 0, north: 0 },
    fractures: { west: { layers: 1, phase: 'bare' }, east: { layers: 2, phase: 'sealed' }, north: { layers: 0, phase: 'bare' } } });
  expect(ashglassGuide(restored).detail).toContain('Under cover');
  const stale = { ...partial, east: 1 as const };
  expect(advanceAshglassCheckpoint(partial, stale)).toBe(partial);
  expect(readAshglassCheckpoint({ ...partial, pockets: 1 })).toBeUndefined();
});

it('keeps the real Cold Flue pocket and its dry route through the quest save', () => {
  const values = new Map<string, string>();
  vi.stubGlobal('localStorage', { getItem: (key: string) => values.get(key), setItem: (key: string, value: string) => values.set(key, value) });
  try {
    const book = { ...emptyQuestBook(), tracked: 'ashglass', flags: { kilnAccepted: true as const }, progress: { ashglass: 'kiln' },
      ashglassCheckpoint: { west: 2, east: 2, north: 2, pockets: 1, dry: true } as const };
    saveQuestBook('kiln-keeper', book);
    const saved = restoreQuestBook('kiln-keeper');
    expect(saved.ashglassCheckpoint).toEqual(book.ashglassCheckpoint);
    const resumed = createAshglass(false, saved.ashglassCheckpoint);
    expect(resumed.kiln).toMatchObject({ phase: 'release', dry: true, releaseLeg: 1, cinderwing: { x: 8.4, z: -.3, behavior: 'riding' } });
    expect(ashglassGuide(resumed).objective).toContain('west pocket');
  } finally { vi.unstubAllGlobals(); }
});
