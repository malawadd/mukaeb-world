import { describe, expect, it } from 'vitest';
import { guildStall } from './guild/guildStallArt';
import { guildPitchWaypoint } from './guild/guildLayout';
import { marketCanWalk, marketSegmentWalkable } from './marketCollision';
import { marketBounds, marketSpawn } from './marketLayout';
import { findMarketRoute } from './marketRoute';
import { createMarketWorld, projectMarketPlaces, stepMarketWithTargets, type VisualShop } from './marketWorld';

const sign: VisualShop = { pitch: 25, name: 'Saffron Annex', agent: 'Suri', status: 'active',
  appearance: { outfit: 'weaver', decor: 'lanterns' } };

describe('market neighborhoods', () => {
  it('keeps the larger district walkable after clerk booths, architecture and clearance are deducted', () => {
    // Same eighth-unit grid sampled against the pre-expansion collision map produced 62,181 clear points.
    const previous = 62_181;
    let clear = 0;
    for (let ix = Math.floor(marketBounds.minX * 8); ix <= marketBounds.maxX * 8; ix++) {
      for (let iz = Math.floor(marketBounds.minZ * 8); iz <= marketBounds.maxZ * 8; iz++) {
        if (marketCanWalk(ix / 8, iz / 8)) clear++;
      }
    }
    expect(clear / previous).toBeGreaterThan(3.1);
  });

  it('loads distant shop identities into a reachable neighborhood and opens the exact public pitch', () => {
    for (const pitch of [25, 28_202, 65_532]) {
      const shop = { ...sign, pitch };
      const target = guildPitchWaypoint(pitch, shop.name)!;
      const wards = [1, 2, 3, 4];
      wards[(target.ward! - 2) % 3 + 1] = target.ward!;
      const places = projectMarketPlaces(wards, [shop]);
      const found = places.find((place) => place.kind === 'guild' && place.pitch === pitch);
      expect(found).toMatchObject({ name: 'Suri', service: 'Saffron Annex', tradeCostume: 'weaver', decor: 'lanterns' });
      expect(places.filter((p) => p.kind === 'guild' && p.pitch)).toHaveLength(24);
      const route = findMarketRoute(marketSpawn, target)!;
      expect(route.points.at(-1)).toMatchObject({ x: target.x, z: target.z });
      expect(route.points.slice(1).every((p, i) => marketSegmentWalkable(route.points[i], p))).toBe(true);
      const world = createMarketWorld();
      const arrived = { ...world, player: { ...world.player, x: target.x, z: target.z } };
      expect(stepMarketWithTargets(arrived, { x: 0, z: 0, interact: true }, 1/60, places).open).toBe(found!.id);
    }
  });

  it('preserves a clerk’s facial variation after an outfit change and distinguishes neighboring owners', () => {
    const shops = [{ ...sign }, { ...sign, pitch: 26 }];
    const clerks = projectMarketPlaces([1, 5, 3, 4], shops);
    const one = clerks.find((p) => p.id === 'guild-pitch-25')!;
    const two = clerks.find((p) => p.id === 'guild-pitch-26')!;
    expect(one.tradeVariant).not.toBe(two.tradeVariant);
    const changed = projectMarketPlaces([1, 5, 3, 4], [{ ...sign, appearance: { outfit: 'porter', decor: 'pottery' } }]);
    expect(changed.find((p) => p.id === one.id)).toMatchObject({ tradeVariant: one.tradeVariant, tradeCostume: 'porter' });
  });

  it('folds a packed shop, removes the clerk and retains the address for reopening', () => {
    const desk = projectMarketPlaces([1, 5, 3, 4], [{ ...sign, packed: true }]).find((p) => p.id === 'guild-pitch-25');
    expect(desk).toMatchObject({ id: 'guild-pitch-25', vacant: true, packed: true });
    if (desk?.kind !== 'guild') throw new Error('Missing reserved pitch');
    expect(guildStall(desk).boxes.every((p) => p.y + p.h < 1)).toBe(true);
  });
});
