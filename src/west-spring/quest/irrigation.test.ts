import { describe, expect, it } from 'vitest';
import type { Point } from '../../free-roam/sim/types';
import { outsideSpring, springBlocked } from '../scenery';
import { springHeightAt } from '../terrain';
import {
  irrigationGuide, irrigationNeed, irrigationPrompt, irrigationStations, newIrrigation, stepIrrigation,
  type Irrigation, type IrrigationScenario,
} from './irrigation';
import { irrigationArt, irrigationEffects, irrigationSolids } from './irrigationArt';

type StationId = keyof typeof irrigationStations;
function at(station: StationId) {
  const p = irrigationStations[station];
  return { ...p, y: springHeightAt(p.x, p.z), ride: 'foot' as const };
}

function blockedByOrchard(x: number, z: number) {
  const y = springHeightAt(x, z);
  return irrigationSolids.some((solid) => {
    if (solid.y + solid.h <= y || solid.y >= y + 2.66) return false;
    const gapX = Math.max(0, Math.abs(solid.x - x) - solid.w * .5);
    const gapZ = Math.max(0, Math.abs(solid.z - z) - solid.d * .5);
    return Math.hypot(gapX, gapZ) < .37;
  });
}

function operator(condition: IrrigationScenario) {
  let state = newIrrigation(condition), tick = 0;
  function step(hold: boolean, station: StationId) {
    const result = stepIrrigation(state, at(station), { interact: hold }, ++tick);
    state = result.state;
    return result;
  }
  return {
    get state(): Irrigation { return state; },
    get tick() { return tick; },
    use(station: StationId) { return step(true, station); },
    wait(ticks: number) { for (let i = 0; i < ticks; i++) step(false, 'inlet'); },
  };
}

describe('East orchard waterworks', () => {
  it('uses the real control positions and refuses interactions above or outside them', () => {
    const state = newIrrigation(false);
    const player = at('inlet');
    expect(irrigationPrompt(state, player, 0)?.id).toBe('inlet');
    expect(irrigationPrompt(state, { ...player, x: player.x - 3.4 }, 0)).toBeNull();
    expect(irrigationPrompt(state, { ...player, y: player.y + 2.2 }, 0)).toBeNull();
    expect(irrigationPrompt(state, { ...player, ride: 'flight' }, 0)).toBeNull();
    expect(stepIrrigation(state, at('seed'), { interact: true }, 1)).toEqual({ state, consumed: false });
    for (const id of Object.keys(irrigationStations) as StationId[]) {
      const { x, z } = at(id);
      expect(blockedByOrchard(x, z), id).toBe(false);
    }
    expect(new Set(irrigationArt.map(({ id }) => id)).size).toBe(irrigationArt.length);
  });

  it('leaves an avatar-wide route through the works, between both controls and into either bed', () => {
    const center = (x: number, z: number): Point => ({ x, z });
    const path = [center(76, 8.8), irrigationStations.inlet, center(76, -.25), center(79, -.25),
      irrigationStations.seed, center(79, -14), irrigationStations.seed, center(79, -.25),
      center(87, -.25), irrigationStations.return, center(87, -.25), center(96, -.25),
      irrigationStations.market, center(96, -14)];
    let previousHeight = springHeightAt(path[0].x, path[0].z);
    for (let i = 1; i < path.length; i++) {
      const a = path[i - 1], b = path[i];
      const samples = Math.ceil(Math.hypot(a.x - b.x, a.z - b.z) / .15);
      for (let point = 0; point <= samples; point++) {
        const t = point / samples, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
        const y = springHeightAt(x, z), label = `x${x.toFixed(2)} z${z.toFixed(2)}`;
        expect(outsideSpring(x, z, .37) || springBlocked({ x, y, z }, .37, 2.66) || blockedByOrchard(x, z), label).toBe(false);
        expect(Math.abs(y - previousHeight), label).toBeLessThan(.15);
        previousHeight = y;
      }
    }
  });

  it('waters both full-pool beds concurrently and records a nursery-first result only once', () => {
    const work = operator('full');
    expect(work.use('inlet').consumed).toBe(true);
    work.use('seed');
    work.use('market');
    work.wait(irrigationNeed.seed);
    expect(work.state).toMatchObject({ gates: { seed: false, market: true }, first: 'seed', faults: 0 });
    expect(irrigationGuide(work.state, work.tick)).toMatchObject({ warning: false, nursery: 100 });
    work.wait(irrigationNeed.market - irrigationNeed.seed);
    expect(work.state.phase).toBe('ready');
    work.use('inlet');
    expect(work.state).toMatchObject({
      phase: 'complete', result: { first: 'seed', seedReserve: 5, marketCitrus: 3, quality: 'clean' },
    });
    const recorded = work.state;
    expect(work.use('inlet')).toEqual({ state: recorded, consumed: false });
  });

  it('lets a dry-shift player prioritize citrus by feeding each turnout separately', () => {
    const work = operator('dry');
    work.use('inlet');
    work.use('market');
    work.wait(irrigationNeed.market);
    work.use('seed');
    work.wait(irrigationNeed.seed);
    work.use('inlet');
    expect(work.state.result).toMatchObject({ first: 'market', seedReserve: 3, marketCitrus: 5, quality: 'clean' });
  });

  it('warns about a low reserve and preserves wet soil through a safe reset', () => {
    const work = operator('dry');
    work.use('inlet');
    work.use('seed');
    work.wait(150);
    work.use('market');
    expect(irrigationGuide(work.state, work.tick)).toMatchObject({ warning: true });
    work.wait(120);
    expect(work.state).toMatchObject({ phase: 'latched', gates: { seed: false, market: false }, faults: 1 });
    const wet = work.state.wet;
    work.use('inlet');
    expect(work.state.phase).toBe('latched');
    work.wait(work.state.releaseTick - work.tick + 1);
    expect(work.state.wet).toBe(wet);
    work.use('inlet');
    work.use('seed');
    work.wait(irrigationNeed.seed);
    work.use('market');
    work.wait(irrigationNeed.market);
    work.use('inlet');
    expect(work.state.result).toMatchObject({ first: 'seed', quality: 'recovered' });
  });

  it('makes the silted return a real condition and rewards clearing it before a dual draw', () => {
    const trouble = operator('silted');
    trouble.use('inlet');
    trouble.use('seed');
    trouble.use('market');
    trouble.wait(10);
    expect(irrigationGuide(trouble.state, trouble.tick).instruction).toContain('backing up');
    trouble.wait(90);
    expect(trouble.state.phase).toBe('latched');
    const work = operator('silted');
    work.use('return');
    work.use('inlet');
    work.use('seed');
    work.use('market');
    work.wait(irrigationNeed.market);
    work.use('inlet');
    expect(work.state).toMatchObject({ phase: 'complete', cleared: true, faults: 0 });
  });

  it('renders static running water in reduced motion and omits the dry branch', () => {
    const work = operator('full');
    work.use('inlet');
    work.use('seed');
    const shown = irrigationEffects(work.state, work.tick, false);
    const quiet = irrigationEffects(work.state, work.tick, true);
    expect(shown.some(({ id }) => id.startsWith('irrigation-seed-') && id.endsWith('-water'))).toBe(true);
    expect(shown.some(({ id }) => id.startsWith('irrigation-market-') && id.endsWith('-water'))).toBe(false);
    expect(quiet.map(({ id }) => id)).toEqual(shown.map(({ id }) => id));
    expect(quiet.find(({ id }) => id.endsWith('-water'))?.boxes).toHaveLength(1);
  });
});
