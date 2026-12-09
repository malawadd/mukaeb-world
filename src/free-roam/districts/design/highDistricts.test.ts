import { describe, expect, it } from 'vitest';
import { advanceFoot, blocked, canLand } from '../../sim/collision';
import { beginFlight, fly } from '../../sim/movement';
import { supportBelow } from '../../sim/spineSurfaces';
import { SPINE_GRADED_PATHS } from '../../sim/spineTerrain';
import type { Point, Position, RoamInput, RoamSnapshot } from '../../sim/types';
import { createRoam, EMPTY_INPUT, stepRoam } from '../../sim/world';
import { crewPose } from '../crew';
import { districtDesign } from '../designs';
import { dispatchPose } from '../dispatch';
import type { DistrictId, DistrictRun } from '../model';
import { districtPrompt, districtRecovery, districtStation, openDistrict, reachStation, stationPosition, workAt } from '../simulation';

type HighDistrict = Extract<DistrictId, 'northwatch' | 'ridge'>;
const ridge = districtDesign('ridge');
const northwatch = districtDesign('northwatch');

it('keeps defeat recovery inside an isolated district when the usual camp is outside', () => {
  const world = createRoam('settlement', { preview: { id: 'northwatch', variant: 0, changed: false } });
  const outside = { x: -4, y: 0, z: 15 };
  const safe = districtRecovery(world, outside);
  expect(safe).toMatchObject({ x: northwatch.start.x, z: northwatch.start.z });
  expect(canLand(world, safe)).toBe(true);
  expect(districtRecovery(createRoam(), outside)).toEqual(outside);
});

function visit(id: HighDistrict, variant: 0 | 1, changed: boolean) {
  return createRoam('settlement', { preview: { id, variant, changed } });
}

it('sends couriers along the selected signal or weather line on the visit clock', () => {
  const depart = (id: HighDistrict, facts: DistrictRun['facts']) => {
    const world = visit(id, 0, false);
    const run = { ...world.district!.runs[id]!, facts, completed: true, finishedTick: 100 };
    expect(dispatchPose(id, { ...run, finishedTick: undefined }, 0)).toBeUndefined();
    expect(dispatchPose(id, run, 195)?.speed).toBe(0);
    const trip = Array.from({ length: 220 }, (_, index) => dispatchPose(id, run, 196 + index * 5)!);
    for (const pose of trip) {
      const { x, y, z } = pose;
      expect(blocked(world, pose, .24, 1.45, pose.air ? 0 : .31), `${id} at ${x}, ${y}, ${z}`).toBe(false);
      expect(y).toBeGreaterThanOrEqual(supportBelow('basin', x, z, y + .3).y - .02);
    }
    expect(trip.at(-1)?.arrived).toBe(true);
    return trip;
  };
  expect(depart('northwatch', { signal: 'high' }).at(-1)?.y).toBeCloseTo(35.8);
  expect(depart('northwatch', { signal: 'lee' }).at(-1)?.y).toBeCloseTo(22.4);
  const direct = depart('ridge', { advisory: 'open' });
  const sheltered = depart('ridge', { advisory: 'sheltered' });
  expect(direct[50].x).toBeGreaterThan(sheltered[50].x + 10);
  expect(sheltered.at(-1)?.y).toBeCloseTo(58);
});

function position(x: number, z: number): Position {
  return { x, z, y: supportBelow('basin', x, z).y };
}

function withPlayer(world: RoamSnapshot, at: Position): RoamSnapshot {
  return { ...world, player: { ...world.player, ...at, speed: 0, ride: 'foot', gait: 'idle' } };
}

function walkTo(world: RoamSnapshot, goal: Point) {
  let at = world.player;
  for (let tick = 0; tick < 720; tick++) {
    const dx = goal.x - at.x, dz = goal.z - at.z;
    const remaining = Math.hypot(dx, dz);
    if (remaining <= .035) break;
    const amount = Math.min(.075, remaining) / remaining;
    at = { ...at, ...advanceFoot(world, at, dx * amount, dz * amount) };
  }
  expect(Math.hypot(goal.x - at.x, goal.z - at.z), `walk to ${goal.x}, ${goal.z}`).toBeLessThan(.05);
  return withPlayer(world, at);
}

function windframe(world: RoamSnapshot, to: Position) {
  const player = beginFlight(world);
  expect(player?.ride).toBe('flight');
  if (!player) throw Error('Could not deploy the windframe');
  world = { ...world, player };
  const tickFlight = (input: Partial<RoamInput>) => {
    world = { ...world, tick: world.tick + 1, player: fly(world, { ...EMPTY_INPUT, ...input }) };
  };
  for (let step = 0; step < 240 && world.player.y < 65; step++) tickFlight({ ascend: true });
  expect(world.player.y).toBeGreaterThanOrEqual(65);
  for (let step = 0; step < 340; step++) {
    const x = to.x - world.player.x, z = to.z - world.player.z;
    if (Math.hypot(x, z) < .27) break;
    tickFlight({ x, z });
  }
  expect(Math.hypot(world.player.x - to.x, world.player.z - to.z)).toBeLessThan(.30);
  expect(reachStation(world, { ...to, id: 'landing', label: 'Landing', visual: 'beacon' })).toBe(false);
  for (let step = 0; step < 240 && world.player.ride === 'flight'; step++) tickFlight({ descend: true });
  expect(world.player).toMatchObject({ ride: 'foot', y: to.y });
  return world;
}

function choose(world: RoamSnapshot, choice: string) {
  const work = workAt(world.district!)!;
  expect(reachStation(world, work.station), work.station.id).toBe(true);
  const opened = stepRoam(world, { ...EMPTY_INPUT, interact: true });
  expect(opened.district?.opened).toBe(work.stage.id);
  const next = stepRoam(opened, { ...EMPTY_INPUT, districtChoice: choice });
  expect(next.district?.steps).toBe(opened.district!.steps + 1);
  return next;
}

function activeSite(world: RoamSnapshot) {
  return stationPosition(workAt(world.district!)!.station);
}

describe('Ridge approach and wind advisories', () => {
  it('walks up the switchback and completes the direct route through real launch and landing in both variants', () => {
    for (const variant of [0, 1] as const) {
      let world = withPlayer(visit('ridge', variant, false), position(112, -109));
      for (const goal of [{ x: 112, z: -127 }, { x: 111, z: -130 }]) world = walkTo(world, goal);
      expect(world.player.y).toBeCloseTo(43);
      world = choose(world, 'direct');
      expect(world.district?.runs.ridge?.facts).toMatchObject({ line: 'exposed', strips: variant === 0 ? 1 : 2 });
      world = windframe(world, activeSite(world));
      world = choose(world, 'post');
      world = windframe(world, activeSite(world));
      world = choose(world, 'signal');
      expect(world.district?.runs.ridge).toMatchObject({ attempts: 0, completed: true, facts: { advisory: 'open', airRoute: 1 } });
    }
  });

  it('lets a failed crossing recover through the sheltered shelf and changes the final advisory', () => {
    let world = visit('ridge', 0, true);
    world = choose(walkTo(world, activeSite(world)), 'direct');
    world = choose(windframe(world, activeSite(world)), 'post');
    expect(world.district?.runs.ridge).toMatchObject({ stage: 'middle', attempts: 1, facts: { line: 'lee' } });
    world = choose(windframe(world, activeSite(world)), 'record');
    world = choose(windframe(world, activeSite(world)), 'post');
    world = choose(windframe(world, activeSite(world)), 'signal');
    expect(world.district?.runs.ridge).toMatchObject({ completed: true, attempts: 1, facts: { advisory: 'sheltered' } });

    const sheltered = visit('ridge', 1, true);
    const first = choose(walkTo(sheltered, activeSite(sheltered)), 'lee');
    expect(workAt(first.district!)?.station.id).toBe('lee-pad');
    expect(first.district?.runs.ridge?.attempts).toBe(0);
  });

  it('pushes a flying player in the exposed span only under the changed conditions', () => {
    const flight = (changed: boolean): RoamSnapshot => {
      const world = visit('ridge', 0, changed);
      return { ...world, player: { ...world.player, x: 115, y: 65, z: -139, ride: 'flight' } };
    };
    const before = stepRoam(flight(false), { ...EMPTY_INPUT, z: 1 });
    const gust = stepRoam(flight(true), { ...EMPTY_INPUT, z: 1 });
    expect(before.player.x).toBe(115);
    expect(gust.player.x).toBeGreaterThan(before.player.x + .008);
    expect(gust.player.z).toBe(before.player.z);
  });
});

describe('Northwatch foothills and courier signals', () => {
  const lee = SPINE_GRADED_PATHS.find(({ id }) => id === 'northwatch-relay-walk')!.points;
  const ramp = [{ x: -128, z: -77 }, { x: -128, z: -95 }, { x: -128, z: -97 }];

  it('walks the published approach, then reaches the high signal without a windframe', () => {
    const [start] = northwatch.route;
    let world = withPlayer(visit('northwatch', 0, false), position(start.x, start.z));
    const refuge = stationPosition(districtStation(northwatch, 'refuge'));
    const end = northwatch.route.findIndex(({ x, z }) => Math.hypot(x - refuge.x, z - refuge.z) <= 2.6);
    expect(end).toBeGreaterThan(0);
    for (const goal of northwatch.route.slice(1, end + 1)) world = walkTo(world, goal);
    world = walkTo(world, refuge);
    world = choose(world, 'survey');
    for (const goal of [...lee.slice(1, -1), activeSite(world)]) world = walkTo(world, goal);
    world = choose(choose(world, 'check'), 'high');
    expect(world.district?.runs.northwatch?.facts.tracks).toBe('old');
    for (const goal of [...lee.slice(0, -1)].reverse()) world = walkTo(world, goal);
    for (const goal of ramp) world = walkTo(world, goal);
    expect(world.player.y).toBeCloseTo(35.8);
    world = choose(world, 'light');
    for (const goal of [...ramp].reverse()) world = walkTo(world, goal);
    world = choose(walkTo(world, refuge), 'send');
    expect(world.district?.runs.northwatch).toMatchObject({ completed: true, facts: { signal: 'high', courier: 2 } });
  });

  it('routes an unsafe high attempt into the lee detour in the dispatch variant', () => {
    let world = visit('northwatch', 1, true);
    world = choose(walkTo(world, activeSite(world)), 'survey');
    expect(world.district?.runs.northwatch?.stage).toBe('choose');
    world = choose(world, 'high');
    for (const goal of ramp) world = walkTo(world, goal);
    world = choose(world, 'light');
    expect(world.district?.runs.northwatch).toMatchObject({ stage: 'detour', attempts: 1, facts: { route: 'detour' } });
    for (const goal of [...ramp].reverse()) world = walkTo(world, goal);
    for (const goal of lee.slice(1)) world = walkTo(world, goal);
    world = choose(world, 'light');
    for (const goal of [...lee].reverse()) world = walkTo(world, goal);
    world = choose(walkTo(world, activeSite(world)), 'send');
    expect(world.district?.runs.northwatch).toMatchObject({ completed: true, attempts: 1, facts: { signal: 'lee', courier: 1 } });
  });

  it('uses fresh track evidence to complete the lee branch without an attempted high crossing', () => {
    let world = visit('northwatch', 0, true);
    world = choose(walkTo(world, activeSite(world)), 'survey');
    for (const goal of [...lee.slice(1, -1), activeSite(world)]) world = walkTo(world, goal);
    world = choose(choose(world, 'check'), 'low');
    expect(workAt(world.district!)?.station.id).toBe('detour');
    world = choose(walkTo(world, activeSite(world)), 'light');
    for (const goal of [...lee].reverse()) world = walkTo(world, goal);
    world = choose(walkTo(world, activeSite(world)), 'send');
    expect(world.district?.runs.northwatch).toMatchObject({ completed: true, attempts: 0,
      facts: { tracks: 'fresh', signal: 'lee', courier: 1 } });
  });
});

describe('High district station and crew guards', () => {
  it('provides safe spawn, work and crew positions for the local foot interactions', () => {
    for (const id of ['ridge', 'northwatch'] as const) {
      const world = visit(id, 0, false);
      expect(canLand(world, world.player), `${id} spawn`).toBe(true);
      const design = districtDesign(id);
      for (const station of design.stations) expect(canLand(world, stationPosition(station)), station.id).toBe(true);
      for (const crew of design.crew ?? []) for (const phase of [.2, .64, .88]) {
        for (const tick of [0, 120, 490, 690]) expect(blocked(world, crewPose(design, crew, tick, phase)), crew.id).toBe(false);
      }
    }
  });

  it('requires live crew reach in the right zone, altitude and travel state', () => {
    for (const id of ['ridge', 'northwatch'] as const) {
      const world = visit(id, 0, false);
      const design = districtDesign(id);
      const visitState = world.district!;
      const crew = design.crew!.find(({ id }) => id === 'mira' || id === 'halim')!;
      const tick = 120, day = { ...world.life.day, progress: .64 };
      const point = crewPose(design, crew, tick, day.progress);
      const current = withPlayer({ ...world, tick, life: { ...world.life, day },
        district: { ...visitState, finds: (design.discoveries ?? []).map(({ id }) => id) } }, point);
      const interaction = `crew/${crew.id}`;
      expect(districtPrompt(current, true)?.id).toBe(interaction);
      expect(openDistrict(current, interaction).dialogue?.npcId).toBe(crew.id);
      const far = [
        withPlayer(current, { ...point, x: point.x + 2.01 }),
        withPlayer(current, { ...point, y: point.y + .81 }),
        { ...current, zone: 'cistern' as const },
        { ...current, player: { ...current.player, ride: 'flight' as const } },
      ];
      for (const invalid of far) {
        expect(districtPrompt(invalid, true)?.id).not.toBe(interaction);
        expect(openDistrict(invalid, interaction).dialogue).toBeNull();
      }
    }
  });
});
