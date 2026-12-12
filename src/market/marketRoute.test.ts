import { describe, expect, it } from 'vitest';
import { isGuildDesk } from './guild/guildDeskClerks';
import { guildEntrance, guildWorkBays } from './guild/guildLayout';
import { marketCanWalk, marketSegmentWalkable, withinMarketArea } from './marketCollision';
import { guildMainApproach, marketLandmarks, marketSpawn } from './marketLayout';
import { marketMapPoint } from './marketMapDrawing';
import { gatheringDestinations } from './marketMapDestinations';
import { advanceMarketRoute, findMarketRoute, marketRouteGuide } from './marketRoute';
import { allMarketPlaces } from './marketWorld';

describe('Caravan Exchange map routes', () => {
  it('routes listeners to the open side of each meeting place from the gate and Guild', () => {
    for (const origin of [marketSpawn, guildEntrance]) {
      for (const point of gatheringDestinations) {
        const route = findMarketRoute(origin, point);
        expect(marketCanWalk(point.x, point.z, .6), point.label).toBe(true);
        expect(route?.points.at(-1), point.label).toMatchObject({ x: point.x, z: point.z });
      }
    }
  });

  it('leaves a full trading lane from the plaza to each outer court', () => {
    for (const offset of [-.5, 0, .5]) {
      for (const [x, center] of [[-22, 6.48], [21, 4.1]]) {
        const z = center + offset;
        expect(marketSegmentWalkable({ x: marketSpawn.x, z }, { x, z }, .5)).toBe(true);
      }
      const x = marketSpawn.x + offset;
      expect(marketSegmentWalkable({ x, z: marketSpawn.z }, { x, z: 24.2 }, .5)).toBe(true);
    }
  });

  it('routes from the square down the public avenue and fits through the main doors with room', () => {
    const entrance = { x: guildEntrance.x, z: guildEntrance.z - 1.8 };
    expect(marketSegmentWalkable(marketSpawn, entrance)).toBe(false);
    const route = findMarketRoute(marketSpawn, entrance)!;
    expect(route.points.at(-1)).toEqual(entrance);
    expect(route.points.some((point) => guildMainApproach.some((road) => withinMarketArea(point, road)))).toBe(true);
    for (const offset of [-1.2, 0, 1.2]) {
      const x = guildEntrance.x + offset;
      expect(marketSegmentWalkable({ x, z: -5.4 }, { x, z: entrance.z }, .56)).toBe(true);
    }
    expect(route.points.length).toBeLessThan(9);
  });

  it('routes to every named counter with collision clearance', () => {
    for (const place of allMarketPlaces) {
      const target = place.kind === 'guild' && isGuildDesk(place.id) ? guildWorkBays[place.id].publicPoint : place;
      const route = findMarketRoute(marketSpawn, target);
      expect(route, place.id).not.toBeNull();
      route!.points.forEach((point, index) => {
        if (index) expect(marketSegmentWalkable(route!.points[index - 1], point), place.id).toBe(true);
      });
      const guide = marketRouteGuide(route!);
      expect(guide && marketCanWalk(guide.x, guide.z), place.id).toBe(true);
      const last = route!.points.at(-1)!;
      expect(Math.hypot(last.x - target.x, last.z - target.z), place.id).toBeLessThan(1.25);
    }
  });

  it('updates progress along a valid route and rejects an indoor wall as a target', () => {
    const route = findMarketRoute(marketSpawn, guildEntrance)!;
    const near = marketRouteGuide(route)!;
    const moved = advanceMarketRoute(route, near)!;
    expect(moved.distance).toBeLessThan(route.distance);
    expect(moved.points.at(-1)).toEqual(guildEntrance);
    expect(findMarketRoute(marketSpawn, marketLandmarks.hall)).toBeNull();
  });

  it('keeps east-west and north-south distances at the same scale', () => {
    for (const variant of ['compass', 'chart'] as const) {
      const center = marketMapPoint({ x: 0, z: 0 }, variant);
      const east = marketMapPoint({ x: 10, z: 0 }, variant);
      const north = marketMapPoint({ x: 0, z: -10 }, variant);
      expect(east.x - center.x).toBeCloseTo(center.y - north.y);
    }
  });
});
