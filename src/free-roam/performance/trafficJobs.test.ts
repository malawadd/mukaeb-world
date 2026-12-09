import { expect, it } from 'vitest';
import { POINTS, ROADS } from '../sim/layout';
import { groundHeight, nearestSegment } from '../sim/terrain';
import { getRoamLoad, sampleTraffic, TRAFFIC_STATIONS, type Traffic } from './load';
import { clearTrafficPoint } from './trafficClearance';
import { toward } from './trafficSchedule';

const angleDifference = (from: number, to: number) => Math.atan2(Math.sin(from - to), Math.cos(from - to));
const sampled = (unit: Traffic, step = .2) => Array.from({ length: Math.ceil(unit.schedule.period / step) },
  (_, frame) => sampleTraffic(unit, frame * step - unit.offset));

it('gives every worker fixed station-facing poses, two destinations and a tangible handoff', () => {
  const { actors } = getRoamLoad('max');
  const stations = new Map(TRAFFIC_STATIONS.map((station) => [station.id, station]));
  expect(new Set(actors.map(({ job }) => job))).toEqual(new Set(['market', 'cargo', 'maintenance', 'gathering']));
  expect(new Set(actors.map(({ district }) => district)).size).toBe(7);
  const seenHeights = new Set<number>();
  for (const unit of actors) {
    const poses = sampled(unit);
    const action = new Set(poses.map(({ activity }) => activity));
    const work = poses.filter(({ activity }) => activity === 'work');
    expect(action, unit.id).toEqual(new Set(['work', 'carry', 'rest', 'walk']));
    expect(new Set(work.map(({ station }) => station)).size).toBe(2);
    expect(poses.some(({ activity, cargo }) => activity === 'carry' && cargo !== null)).toBe(true);
    expect(poses.some(({ activity, cargo }) => activity === 'walk' && cargo === null)).toBe(true);
    for (const pose of work) {
      const station = stations.get(pose.station!)!;
      expect(pose.speed).toBe(0);
      expect(angleDifference(pose.yaw, toward(pose, station))).toBeCloseTo(0, 6);
      expect(Math.hypot(pose.x - station.x, pose.z - station.z)).toBeLessThan(station.surface ? 3.6 : 4.4);
      seenHeights.add(pose.y);
    }
    for (const [index, before] of poses.slice(0, -1).entries()) {
      const after = poses[index + 1];
      expect(Math.hypot(after.x - before.x, after.z - before.z)).toBeLessThan(.54);
      if (before.speed === 0 && after.speed === 0 && before.station === after.station) {
        expect([after.x, after.y, after.z, after.yaw]).toEqual([before.x, before.y, before.z, before.yaw]);
      }
    }
  }
  expect(Math.max(...seenHeights)).toBeGreaterThan(40);
});

it('queues, loads, hauls to a different dock, unloads and returns a wagon with no idle spins', () => {
  const { carts } = getRoamLoad('max');
  for (const unit of carts) {
    const poses = sampled(unit);
    const load = poses.filter(({ activity }) => activity === 'load');
    const unload = poses.filter(({ activity }) => activity === 'unload');
    expect(new Set(poses.map(({ activity }) => activity)), unit.id).toEqual(new Set(['queue', 'load', 'travel', 'unload']));
    expect(load[0].station).not.toBe(unload[0].station);
    expect(Math.hypot(load[0].x - unload[0].x, load[0].z - unload[0].z)).toBeGreaterThan(25);
    expect([load[0].cargo, load.at(-1)?.cargo, unload[0].cargo, unload.at(-1)?.cargo]).toEqual([null, 'crate', 'crate', null]);
    let usedEmptyLeg = false;
    for (const pose of poses) {
      if (pose.activity === 'travel') {
        if (pose.cargo === null) usedEmptyLeg = true;
      } else {
        const matching = poses.find(({ activity }) => activity === pose.activity)!;
        expect([pose.x, pose.y, pose.z, pose.yaw, pose.speed]).toEqual([matching.x, matching.y, matching.z, matching.yaw, 0]);
      }
      expect(clearTrafficPoint(pose, 1.12, 2.5), `${unit.id} at (${pose.x}, ${pose.z})`).toBe(true);
      const x = pose.x + Math.sin(pose.yaw) * 2.05, z = pose.z + Math.cos(pose.yaw) * 2.05;
      expect(clearTrafficPoint({ x, z, y: groundHeight(x, z) }, .72, 2.35), `${unit.id} horse at (${x}, ${z})`).toBe(true);
    }
    expect(usedEmptyLeg).toBe(true);
  }
  for (let time = 0; time < 60; time += .25) {
    const stops = carts.map((cart) => sampleTraffic(cart, time)).filter(({ speed }) => speed === 0);
    expect(new Set(stops.map(({ x, z }) => `${x},${z}`)).size).toBe(stops.length);
  }
});

it('keeps low stacks grouped on the shoulders and preserves load tier counts', () => {
  const max = [...getRoamLoad('max').blocksByCell.values()].flat();
  const base = max.filter(({ lift }) => lift === 0);
  expect(base).toHaveLength(2_048);
  const nodeKeys = new Set(max.map(({ x, z, lift }) => `${x},${z},${lift}`));
  expect(nodeKeys.size).toBe(max.length);
  expect(Math.max(...max.map(({ lift, h }) => lift + h))).toBeLessThan(.6);
  for (const at of base) {
    expect(nodeKeys.has(`${at.x},${at.z},0.084`)).toBe(true);
    expect(Math.hypot(at.x - POINTS.spawn.x, at.z - POINTS.spawn.z)).toBeGreaterThan(4.2);
    for (const { points, width } of ROADS) {
      for (let i = 1; i < points.length; i++) {
        expect(nearestSegment(at.x, at.z, points[i - 1], points[i]).distance).toBeGreaterThanOrEqual(width * .5 + 1.15);
      }
    }
  }
});
