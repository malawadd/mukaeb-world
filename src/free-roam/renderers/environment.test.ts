import { describe, expect, it } from 'vitest';
import { classicAppearance, classicLook, environmentLook, environmentPreset, readEnvironmentLook } from '../environment';
import type { RoamFrame } from '../sceneTypes';
import { createRoam, EMPTY_INPUT, stepRoam } from '../sim/world';
import { appearanceLightKey, storybookAtmosphere } from './storybookAtmosphere';

const frame: RoamFrame = { elapsed: 0, load: 'baseline', reducedMotion: false, environment: classicAppearance };

describe('Windscar presentation options', () => {
  it('loads old preferences and falls back independently for unknown style IDs', () => {
    expect(readEnvironmentLook(undefined)).toEqual(classicLook);
    const saved = readEnvironmentLook({ lighting: 'sunlit', textures: 'missing', sky: 'honey' });
    expect(saved).toEqual({ lighting: 'sunlit', textures: 'classic', sky: 'honey' });
    expect(environmentPreset(saved)).toBe('custom');
    expect(environmentPreset(environmentLook('saltglass'))).toBe('saltglass');
  });

  it('mixes the selected fill and sky independently and preserves the Classic noon values', () => {
    const world = createRoam();
    const noon: RoamFrame = { ...frame, environment: { ...classicAppearance, time: 'noon' } };
    const legacy = storybookAtmosphere(world, noon);
    expect(legacy).toMatchObject({ sky: 0x6ca8c7, sun: 0xffd9ab, fogNear: 65, fogFar: 292, tint: 0xfaf1e6 });
    const skyOnly = storybookAtmosphere(world, { ...noon, environment: { ...classicAppearance, time: 'noon', sky: 'honey' } });
    expect(skyOnly).toMatchObject({ sky: 0x809acf, sun: legacy.sun, ambientIntensity: legacy.ambientIntensity });
    const lightOnly = storybookAtmosphere(world, { ...noon, environment: { ...classicAppearance, time: 'noon', lighting: 'saltglass' } });
    expect(lightOnly).toMatchObject({ sky: legacy.sky, fogNear: legacy.fogNear, sun: 0xfff6e5, ambientIntensity: 1.12 });
  });

  it('previews night with lanterns while the live simulation advances and uses a fixed indoor palette', () => {
    const world = createRoam();
    const next = stepRoam(world, EMPTY_INPUT);
    const preview: RoamFrame = { ...frame, environment: { ...classicAppearance, time: 'night', sky: 'honey' } };
    expect(storybookAtmosphere(next, preview).lanterns).toBe(1);
    expect(storybookAtmosphere(next, preview)).toEqual(storybookAtmosphere(world, preview));
    expect(next.life.day.phase).toBe(world.life.day.phase);
    expect(next.tick).toBeGreaterThan(world.tick);
    expect(appearanceLightKey(world, preview)).not.toBe(appearanceLightKey(world, frame));

    const inside = { ...world, zone: 'cistern' } as const;
    expect(storybookAtmosphere(inside, preview)).toEqual(storybookAtmosphere(inside, frame));
    expect(appearanceLightKey(inside, preview)).toBe(appearanceLightKey(inside, frame));
  });
});
