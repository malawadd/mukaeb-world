import { describe, expect, it } from 'vitest';
import { FIELD_SITES } from './field/sites';
import { spineAtlas } from './spineAtlas';
import { SPINE_SURFACES, supportBelow } from './spineSurfaces';
import { BASIN_HALF, groundHeight } from './terrain';

describe('Wind and Water Spine atlas', () => {
  it('assigns the authored field sites and destination cues to seven six-cluster districts', () => {
    const seen = new Set<string>();
    for (const district of spineAtlas) {
      const keys = [district.activity, ...district.existing, ...district.cues.map(([id]) => id)];
      expect(keys, district.name).toHaveLength(6);
      for (const key of keys) {
        expect(seen.has(key), key).toBe(false);
        seen.add(key);
      }
    }
    expect(seen.size).toBe(42);
    expect(FIELD_SITES.map(({ id }) => id).filter((id) => !seen.has(id))).toEqual([]);
  });

  it('has broad landing options in every district without going beyond the existing world bounds', () => {
    const pads = SPINE_SURFACES.filter(({ axis, id, w, d }) => !axis && !id.includes('bridge') && w >= 6 && d >= 6);
    expect(pads.length).toBeGreaterThanOrEqual(9);
    for (const pad of pads) {
      expect(Math.abs(pad.x) + pad.w / 2).toBeLessThanOrEqual(BASIN_HALF);
      expect(Math.abs(pad.z) + pad.d / 2).toBeLessThanOrEqual(BASIN_HALF);
      expect(groundHeight(pad.x, pad.z), pad.id).toBeLessThan(pad.y);
      expect(supportBelow('basin', pad.x, pad.z, pad.y + .03)).toEqual({ id: pad.id, y: pad.y });
    }
  });
});
