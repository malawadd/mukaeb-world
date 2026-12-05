import { classicAppearance, type EnvironmentAppearance } from '../environment';
import type { ExperimentalLevel, LoadPreset, RoamView, VisibleCounts } from '../sceneTypes';
import { stepRoam } from '../sim/world';
import { ticksFor, traceCamera, traceInput, traceOrder, traceStart, type BenchmarkMode, type Trace } from './benchRoutes';
import { createPerformanceMeter, type PerformanceSnapshot } from './metrics';

export { traceLabels } from './benchRoutes';
type EndReason = 'stopped' | 'stalled' | 'graphics-lost';
type Status = 'running' | 'complete' | EndReason;

export type ComparisonRow = {
  view: RoamView;
  trace: Trace;
  partial: boolean;
  metrics: PerformanceSnapshot;
  deliveries: number;
  distance: number;
  finds: number;
  activities: number;
  spellsCast: number;
};

export type ComparisonReport = {
  preset: LoadPreset;
  mode: BenchmarkMode;
  experimental: ExperimentalLevel;
  environment: EnvironmentAppearance;
  status: Status;
  view: RoamView;
  trace: Trace;
  rows: readonly ComparisonRow[];
};

const views: readonly RoamView[] = ['perspective', 'overhead'];
const slowFrameMs = 130;
const slowRunLimitMs = 2_400;
const frameStallMs = 2_500;

export function createComparison(preset: LoadPreset, now: number, mode: BenchmarkMode = 'comparison',
  experimental: ExperimentalLevel = 0, environment: EnvironmentAppearance = classicAppearance) {
  const traces = traceOrder[mode];
  const samples = mode === 'endurance' ? 24_000 : 5_000;
  let status: Status = 'running';
  let viewIndex = 0;
  let traceIndex = 0;
  let traceTick = 0;
  let distance = 0;
  let spellsCast = 0;
  let previousFrame: number | undefined;
  let slowRun = 0;
  let world = traceStart(traces[traceIndex]);
  let meter = createPerformanceMeter(samples);
  meter.begin(now);
  const rows: ComparisonRow[] = [];

  function saveRow(partial: boolean) {
    rows.push({ view: views[viewIndex], trace: traces[traceIndex], metrics: meter.read(), partial,
      deliveries: world.life.delivery.completed, distance, spellsCast,
      finds: world.field.finds.length, activities: Object.keys(world.field.bestTimes).length });
  }

  function end(reason: EndReason) {
    if (status !== 'running') return;
    status = reason;
    saveRow(true);
  }

  function nextPhase(now: number) {
    saveRow(false);
    if (traceIndex === traces.length - 1 && viewIndex === views.length - 1) {
      status = 'complete';
      return;
    }
    const nextView = traceIndex === traces.length - 1;
    if (nextView) viewIndex++;
    traceIndex = nextView ? 0 : traceIndex + 1;
    traceTick = 0;
    world = traceStart(traces[traceIndex]);
    distance = 0;
    spellsCast = 0;
    previousFrame = undefined;
    slowRun = 0;
    meter = createPerformanceMeter(samples);
    if (nextView) meter.begin(now);
    else meter.beginTransition(now);
  }

  return {
    environment,
    get view() { return views[viewIndex]; },
    get world() { return world; },
    get camera() { return traceCamera(traces[traceIndex], traceTick); },
    get active() { return status === 'running'; },
    report(): ComparisonReport {
      return { preset, mode, experimental, environment, status, view: views[viewIndex], trace: traces[traceIndex], rows: [...rows] };
    },
    step() {
      if (status !== 'running' || traceTick >= ticksFor(traces[traceIndex])) return;
      const next = stepRoam(world, traceInput(traces[traceIndex], traceTick++, world));
      if (next.sound !== world.sound) {
        spellsCast += next.sound.events.filter(({ id, cue }) => id >= world.sound.nextId && cue.endsWith('-release')).length;
      }
      if (next.zone === world.zone) distance += Math.hypot(next.player.x - world.player.x, next.player.z - world.player.z);
      else meter.beginTransition(previousFrame ?? now);
      world = next;
    },
    recordFrame(now: number, counts: VisibleCounts, presentedAt = now, drawMs?: number) {
      if (status !== 'running') return;
      meter.recordFrame(now, counts, presentedAt, drawMs);
      const interval = now - (previousFrame ?? now);
      previousFrame = now;
      slowRun = interval >= slowFrameMs ? slowRun + interval : 0;
      if (interval >= frameStallMs || slowRun >= slowRunLimitMs) end('stalled');
      else if (traceTick >= ticksFor(traces[traceIndex])) nextPhase(presentedAt);
    },
    skipElapsed() {
      previousFrame = undefined;
      slowRun = 0;
      meter.skipElapsed();
    },
    end,
  };
}
