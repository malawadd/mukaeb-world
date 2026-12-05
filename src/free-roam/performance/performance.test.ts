import { describe, expect, it } from 'vitest';
import type { VisibleCounts } from '../sceneTypes';
import type { RoamSnapshot } from '../sim/types';
import { ROAM_STEP } from '../sim/world';
import { ticksFor, traceOrder } from './benchRoutes';
import { createComparison } from './comparison';
import { getRoamLoad, loadCellKey, loadPresets, sampleTraffic } from './load';
import { createPerformanceMeter } from './metrics';

const counts: VisibleCounts = { cells: 4, actors: 6, carts: 1, blocks: 10 };

describe('Windscar workload', () => {
  it('keeps exact seeded populations, indexes the blocks, and adds traffic deterministically', () => {
    const busy = getRoamLoad('busy');
    for (const preset of ['baseline', 'busy', 'dense', 'max'] as const) {
      const load = getRoamLoad(preset);
      expect(getRoamLoad(preset)).toBe(load);
      expect(load.actors).toHaveLength(loadPresets[preset].actors);
      expect(load.carts).toHaveLength(loadPresets[preset].carts);
      expect([...load.blocksByCell.values()].flat()).toHaveLength(loadPresets[preset].blocks);
      for (const [key, blocks] of load.blocksByCell) {
        for (const block of blocks) expect(key).toBe(loadCellKey(Math.floor(block.x / 16), Math.floor(block.z / 16)));
      }
    }
    expect(getRoamLoad('max').actors.slice(0, busy.actors.length)).toEqual(busy.actors);
    const cart = busy.carts[0];
    expect(sampleTraffic(cart, 2)).toEqual(sampleTraffic(getRoamLoad('max').carts[0], 2));
    expect(sampleTraffic(cart, 3)).not.toEqual(sampleTraffic(cart, 2));
  });
});

describe('frame timing', () => {
  it('reports elapsed startup and transition time outside steady frame samples', () => {
    const meter = createPerformanceMeter();
    meter.begin(100);
    meter.recordFrame(500, counts, 524, 42);
    meter.recordFrame(572, counts, 575, 37);
    meter.recordFrame(588, counts, 591, 3);
    meter.beginTransition(610);
    meter.recordFrame(630, { ...counts, carts: 4 }, 659, 66);
    meter.recordFrame(720, counts, 752, 32);
    meter.recordFrame(740, counts, 741, 1);
    expect(meter.read()).toMatchObject({
      readyMs: 424, transitionMs: 49, frames: 2, medianMs: 18, p95Ms: 20, medianDrawMs: 2,
      visible: counts, peak: { ...counts, carts: 4 },
    });
  });
});

describe('renderer comparison', () => {
  it('keeps moving throughout the three-minute circuit', () => {
    const run = createComparison('baseline', 0, 'endurance');
    let stoppedTicks = 0;
    let now = 0;
    for (let tick = 0; tick < ticksFor('endurance'); tick++) {
      now += ROAM_STEP * 1_000;
      run.step();
      if (tick > 4 && run.world.player.speed < 1) stoppedTicks++;
      run.recordFrame(now, counts);
    }
    expect(stoppedTicks).toBe(0);
    expect(run.report().rows[0].distance).toBeGreaterThan(2650);
  });

  it('plays each trace in both views on identical fixed-step inputs', () => {
    const run = createComparison('dense', 70);
    const lastTicks = new Map<string, RoamSnapshot>();
    let now = 70;
    let highestFlight = 0;
    for (let stage = 0; stage < traceOrder.comparison.length * 2; stage++) {
      const { trace, view } = run.report();
      const steps = ticksFor(trace);
      for (let tick = 0; tick < steps; tick++) {
        now += ROAM_STEP * 1_000;
        run.step();
        if (run.world.player.ride === 'flight') highestFlight = Math.max(highestFlight, run.world.player.y);
        if (tick === steps - 1) lastTicks.set(`${view}:${trace}`, run.world);
        run.recordFrame(now, counts, now + 3, 3);
      }
    }
    expect(run.active).toBe(false);
    const report = run.report();
    expect(report.status).toBe('complete');
    expect(report.rows.map(({ view, trace }) => `${view}:${trace}`)).toEqual(
      ['perspective', 'overhead'].flatMap((view) => traceOrder.comparison.map((trace) => `${view}:${trace}`)),
    );
    for (const trace of traceOrder.comparison) {
      expect(lastTicks.get(`overhead:${trace}`)).toEqual(lastTicks.get(`perspective:${trace}`));
    }
    expect(lastTicks.get('perspective:road')?.player.x).toBeGreaterThan(35);
    expect(highestFlight).toBeGreaterThan(32);
    expect(report.rows.find(({ view, trace }) => view === 'perspective' && trace === 'ridge')?.distance).toBeGreaterThan(55);
    expect(lastTicks.get('perspective:dungeon')?.breakables.find(({ id }) => id === 'entry-pot')?.broken).toBe(true);
    expect(lastTicks.get('perspective:dungeon')?.breakables.find(({ id }) => id === 'crumbly-gate')?.broken).toBe(true);
    expect(lastTicks.get('perspective:dungeon')?.monsters.find(({ id }) => id === 'amber-warden')?.health).toBe(0);
    expect(lastTicks.get('perspective:delivery')?.life.delivery.completed).toBeGreaterThan(0);
    for (const row of report.rows.filter(({ trace }) => trace === 'field')) {
      expect(row.finds).toBe(1);
      expect(row.activities).toBe(1);
      expect(row.spellsCast).toBeGreaterThan(0);
    }
    expect(report.rows[0].metrics.fps).toBeCloseTo(60);
    expect(report.rows[0].metrics.medianDrawMs).toBe(3);
    expect(report.rows[0].partial).toBe(false);
  });

  it('keeps a partial row when the renderer stalls or its context is lost', () => {
    const stalled = createComparison('max', 0);
    for (const timestamp of [50, 66, 82, 3000]) stalled.recordFrame(timestamp, counts);
    expect(stalled.report()).toMatchObject({ status: 'stalled', rows: [{ partial: true, metrics: { frames: 2 } }] });
    stalled.end('stopped');
    expect(stalled.report().rows).toHaveLength(1);

    const lost = createComparison('baseline', 0);
    lost.end('graphics-lost');
    expect(lost.report()).toMatchObject({ status: 'graphics-lost', rows: [{ partial: true, metrics: { fps: null } }] });
  });
});
