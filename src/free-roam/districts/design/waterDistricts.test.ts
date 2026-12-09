import { describe, expect, it } from 'vitest';
import { advanceFoot, canLand } from '../../sim/collision';
import type { Point, Position, RoamSnapshot } from '../../sim/types';
import { createRoam } from '../../sim/world';
import { newDistrictVisit, openDistrict, chooseDistrict, stationPosition, workAt } from '../simulation';
import type { DistrictPreview } from '../model';
import { waterDistricts } from './waterDistricts';

const [canyon, spring] = waterDistricts;
const highCanyon = [
  { x: 32, z: -30 }, { x: 37, z: -29 }, { x: 46, z: -29 }, { x: 53, z: -32 }, { x: 56, z: -32 }, { x: 56, z: -37 }, { x: 55.5, z: -37 },
  { x: 37.5, z: -37, y: 10.8 }, { x: 34.5, z: -35.7, y: 10.8 }, { x: 23, z: -35.7, y: 10.8 },
];
const highSpring = [
  { x: -128, z: 111 }, { x: -128, z: 105.5 }, { x: -128, z: 93.5, y: 27.2 },
  { x: -128, z: 91, y: 27.2 }, { x: -129.8, z: 92.7, y: 27.2 },
];

function walkLeg(world: RoamSnapshot, from: Position, goal: Point) {
  let at = from;
  for (let tick = 0; tick < 520; tick++) {
    const dx = goal.x - at.x, dz = goal.z - at.z;
    const distance = Math.hypot(dx, dz);
    if (distance < .04) break;
    const scale = Math.min(distance, .075) / distance;
    at = advanceFoot(world, at, dx * scale, dz * scale);
  }
  expect(Math.hypot(at.x - goal.x, at.z - goal.z), `walking toward ${goal.x}, ${goal.z}`).toBeLessThan(.05);
  return at;
}

function walkRoute(world: RoamSnapshot, points: readonly (Point & { y?: number })[]) {
  const [start, ...rest] = points;
  return rest.reduce<Position>((at, goal) => walkLeg(world, at, goal), stationPosition({
    ...start, id: 'start', label: 'start', visual: 'desk',
  }));
}

function visit(scenario: DistrictPreview): RoamSnapshot {
  const world = createRoam();
  return { ...world, district: newDistrictVisit(scenario) };
}

function atWork(world: RoamSnapshot): RoamSnapshot {
  const { station } = workAt(world.district!)!;
  return { ...world, zone: station.zone ?? 'basin', player: { ...world.player, ...stationPosition(station) } };
}

function complete(world: RoamSnapshot, id: string, choices: readonly string[]) {
  for (const choice of choices) {
    const opened = openDistrict(atWork(world), id);
    world = chooseDistrict(opened, choice);
    expect(world.district?.steps).toBe(opened.district!.steps + 1);
  }
  return world;
}

describe('Canyon and West Spring district work', () => {
  it('keeps every new work and discovery station on clear ground or a real deck', () => {
    for (const design of waterDistricts) {
      for (const station of design.stations) {
        const world = createRoam(station.zone === 'cistern' ? 'dungeon' : 'settlement');
        expect(canLand(world, stationPosition(station)), station.id).toBe(true);
      }
    }
  });

  it('leaves traversable lower paths and round trips to the raised jobs', () => {
    const world = createRoam();
    expect(walkRoute(world, canyon.route).y).toBeLessThan(1);
    expect(walkRoute(world, spring.route).y).toBeCloseTo(26.3, 1);
    expect(walkRoute(world, highCanyon).y).toBeCloseTo(10.8);
    expect(walkRoute(world, [...highCanyon].reverse()).y).toBeLessThan(1);
    expect(walkRoute(world, highSpring).y).toBeCloseTo(27.2);
    expect(walkRoute(world, [...highSpring].reverse()).y).toBeCloseTo(26.3, 1);
  });

  it('requires a cleared cistern gate and lets a bad pressure choice recover', () => {
    const scenario = { id: 'canyon', variant: 1, changed: true } as const;
    let world = complete(visit(scenario), 'canyon', ['clear-vault']);
    const locked = openDistrict(atWork(world), 'canyon');
    expect(locked.district?.opened).toBeNull();
    expect(locked.notice).toContain('barrier');
    world = { ...world, breakables: world.breakables.map((item) => item.id === 'crumbly-gate' ? { ...item, broken: true } : item) };
    world = complete(world, 'canyon', ['prime-return', 'purge-silt', 'record-outfall']);
    expect(world.district?.runs.canyon).toMatchObject({ attempts: 1, completed: true,
      facts: { good: 'cistern-water', flow: 'full', grade: 'refined', units: 2 } });
    expect(chooseDistrict(world, 'record-outfall')).toBe(world);
  });

  it('makes a short Canyon route supply the trough while the upper terrace yields the refined grade', () => {
    const scenario = { id: 'canyon', variant: 0, changed: false } as const;
    const bypass = complete(visit(scenario), 'canyon', ['take-bypass', 'narrow-gate', 'seal-water-run']);
    const upper = complete(visit(scenario), 'canyon', ['take-bridge', 'set-main', 'seal-water-run']);
    expect(bypass.district?.runs.canyon?.facts).toMatchObject({ flow: 'bypass', allocation: 'trough', grade: 'regular', units: 3 });
    expect(upper.district?.runs.canyon?.facts).toMatchObject({ flow: 'full', allocation: 'workshops', grade: 'refined', units: 2 });
  });

  it('makes the dry spring change both the right water choice and the resulting harvest', () => {
    const outcome = (changed: boolean, choices: readonly string[]) =>
      complete(visit({ id: 'spring', variant: 0, changed }), 'spring', choices).district?.runs.spring;
    expect(outcome(false, ['kitchen-share', 'long-draw', 'pack-case'])?.facts).toMatchObject({ grade: 'regular', units: 4 });
    expect(outcome(true, ['kitchen-share', 'long-draw', 'short-draw', 'pack-case'])).toMatchObject({
      attempts: 1, completed: true, facts: { good: 'spring-produce', grade: 'regular', units: 2, flow: 'kitchen' },
    });
    expect(outcome(true, ['orchard-share', 'prime-orchard', 'dampen-lining', 'pack-case'])?.facts)
      .toMatchObject({ good: 'spring-produce', grade: 'refined', units: 1, flow: 'orchard' });
  });

  it('makes a shared shift visibly wet both terraces and trade variety for grade', () => {
    const scenario = { id: 'spring', variant: 1, changed: false } as const;
    const split = complete(visit(scenario), 'spring', ['share-shift', 'reserve-half', 'release-half', 'stamp-harvest']);
    const orchard = complete(visit(scenario), 'spring', ['orchard-shift', 'trunk-line', 'stamp-harvest']);
    expect(split.district?.runs.spring?.facts).toMatchObject({ flow: 'shared', allocation: 'shared', grade: 'regular', units: 4 });
    expect(orchard.district?.runs.spring?.facts).toMatchObject({ flow: 'orchard', allocation: 'orchard', grade: 'refined', units: 3 });
  });
});
