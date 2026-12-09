import { classicAppearance, type EnvironmentAppearance } from '../environment';
import type { DistrictPreview } from '../districts/model';
import { newDistrictVisit } from '../districts/simulation';
import type { ExperimentalLevel, LoadPreset, RoamView, VisibleCounts } from '../sceneTypes';
import { stepRoam } from '../sim/world';
import type { Position } from '../sim/types';
import { ticksFor, traceCamera, traceInput, traceOrder, traceStart, type BenchmarkMode, type Trace } from './benchRoutes';
import { createPerformanceMeter, type PerformanceSnapshot } from './metrics';
import { verticalComplete, verticalTimes } from './verticalReplay';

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
  vertical?: { ticks: number; activityTicks: readonly (number | null)[]; maximumY: number; landings: readonly Position[] };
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
  district?: 'joined';
};

const views: readonly RoamView[] = ['perspective', 'overhead'];
const slowFrameMs = 130;
const slowRunLimitMs = 2_400;
const frameStallMs = 2_500;

export function createComparison(preset: LoadPreset, now: number, mode: BenchmarkMode = 'comparison',
  experimental: ExperimentalLevel = 0, environment: EnvironmentAppearance = classicAppearance, preview?: DistrictPreview) {
  const joined = preview?.id === 'joined' ? preview : undefined;
  function startTrace(trace: Trace) {
    const initial = traceStart(trace);
    return joined ? { ...initial, district: { ...newDistrictVisit(joined), allowLegacyTrials: trace === 'vertical' || trace === 'field' } } : initial;
  }
  const traces = traceOrder[mode];
  const samples = mode === 'endurance' ? 24_000 : 5_000;
  let status: Status = 'running';
  let viewIndex = 0;
  let traceIndex = 0;
  let traceTick = 0;
  let distance = 0;
  let spellsCast = 0;
  let maximumY = 0;
  let landings: Position[] = [];
  let previousFrame: number | undefined;
  let slowRun = 0;
  let world = startTrace(traces[traceIndex]);
  let meter = createPerformanceMeter(samples);
  meter.begin(now);
  const rows: ComparisonRow[] = [];

  function saveRow(partial: boolean) {
    const trace = traces[traceIndex];
    rows.push({ view: views[viewIndex], trace: traces[traceIndex], metrics: meter.read(), partial,
      deliveries: world.life.delivery.completed, distance, spellsCast,
      finds: world.field.finds.length, activities: Object.keys(world.field.bestTimes).length,
      ...(trace === 'vertical' ? { vertical: { ticks: traceTick, activityTicks: verticalTimes(world), maximumY, landings } } : {}) });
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
    world = startTrace(traces[traceIndex]);
    distance = 0;
    spellsCast = 0;
    maximumY = 0;
    landings = [];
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
      return { preset, mode, experimental, environment, status, view: views[viewIndex], trace: traces[traceIndex], rows: [...rows],
        ...(joined && { district: 'joined' as const }) };
    },
    step() {
      const trace = traces[traceIndex];
      if (status !== 'running' || traceTick >= ticksFor(trace) || (trace === 'vertical' && verticalComplete(world))) return;
      const next = stepRoam(world, traceInput(trace, traceTick++, world));
      if (trace === 'vertical') {
        const { x, y, z, ride } = next.player;
        maximumY = Math.max(maximumY, y);
        if (world.player.ride === 'flight' && ride === 'foot') landings.push({ x, y, z });
      }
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
      else {
        const trace = traces[traceIndex];
        if (traceTick >= ticksFor(trace) || (trace === 'vertical' && verticalComplete(world))) nextPhase(presentedAt);
      }
    },
    skipElapsed() {
      previousFrame = undefined;
      slowRun = 0;
      meter.skipElapsed();
    },
    end,
  };
}
