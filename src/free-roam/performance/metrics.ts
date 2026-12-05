import type { VisibleCounts } from '../sceneTypes';

export type PerformanceSnapshot = {
  fps: number | null;
  medianMs: number | null;
  p95Ms: number | null;
  p99Ms: number | null;
  medianDrawMs: number | null;
  frames: number;
  longFrames: number;
  chunkBuilds: number;
  chunkEvictions: number;
  readyMs: number | null;
  transitionMs: number | null;
  visible: VisibleCounts;
  peak: VisibleCounts;
};

const emptyCounts: VisibleCounts = { cells: 0, actors: 0, carts: 0, blocks: 0 };
const steadyFrames = 2;

function median(sorted: number[]) {
  const midpoint = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[midpoint] : (sorted[midpoint - 1] + sorted[midpoint]) / 2;
}

function peakCounts(first: VisibleCounts, next: VisibleCounts): VisibleCounts {
  return {
    cells: Math.max(first.cells, next.cells),
    actors: Math.max(first.actors, next.actors),
    carts: Math.max(first.carts, next.carts),
    blocks: Math.max(first.blocks, next.blocks),
    residentCells: Math.max(first.residentCells ?? 0, next.residentCells ?? 0),
    residentDetailCells: Math.max(first.residentDetailCells ?? 0, next.residentDetailCells ?? 0),
    residentTextures: Math.max(first.residentTextures ?? 0, next.residentTextures ?? 0),
  };
}

export function createPerformanceMeter(maxSamples = 480) {
  const capacity = Math.max(1, maxSamples);
  const samples: number[] = [];
  const drawSamples: (number | undefined)[] = [];
  let priorFrame: number | undefined;
  let readySince: number | undefined;
  let transitionSince: number | undefined;
  let readyMs: number | null = null;
  let transitionMs: number | null = null;
  let visible = emptyCounts;
  let peak = emptyCounts;
  let writeIndex = 0;
  let discard = steadyFrames;
  let frames = 0;
  let longFrames = 0;
  let chunkBuilds = 0;
  let chunkEvictions = 0;

  function skipElapsed() {
    priorFrame = undefined;
    discard = steadyFrames;
  }

  return {
    begin(now: number) {
      readySince = now;
      transitionSince = undefined;
      readyMs = null;
      transitionMs = null;
      samples.length = 0;
      drawSamples.length = 0;
      visible = emptyCounts;
      peak = emptyCounts;
      writeIndex = 0;
      frames = 0;
      longFrames = 0;
      chunkBuilds = 0;
      chunkEvictions = 0;
      skipElapsed();
    },
    beginTransition(now: number) {
      transitionSince = now;
      transitionMs = null;
      skipElapsed();
    },
    skipElapsed,
    recordFrame(now: number, counts: VisibleCounts, presentedAt = now, drawMs?: number) {
      visible = counts;
      peak = peakCounts(peak, counts);
      chunkBuilds += counts.builds ?? 0;
      chunkEvictions += counts.evictions ?? 0;
      if (readySince !== undefined && counts.environmentReady !== false) {
        readyMs = Math.max(0, presentedAt - readySince);
        readySince = undefined;
      }
      if (transitionSince !== undefined && counts.environmentReady !== false) {
        transitionMs = Math.max(0, presentedAt - transitionSince);
        transitionSince = undefined;
      }
      const interval = now - (priorFrame ?? now);
      priorFrame = now;
      if (discard > 0) { discard--; return; }
      if (!Number.isFinite(interval) || interval <= 0) return;
      if (interval > 33.4) longFrames++;
      samples[writeIndex] = interval;
      drawSamples[writeIndex] = drawMs !== undefined && Number.isFinite(drawMs) && drawMs >= 0 ? drawMs : undefined;
      writeIndex = (writeIndex + 1) % capacity;
      frames++;
    },
    read(): PerformanceSnapshot {
      const sorted = [...samples].sort((first, next) => first - next);
      const sortedDraw = drawSamples.filter((sample) => sample !== undefined).sort((first, next) => first - next);
      const medianMs = sorted.length ? median(sorted) : null;
      const p95Ms = sorted.length ? sorted[Math.ceil(sorted.length * .95) - 1] : null;
      const p99Ms = sorted.length ? sorted[Math.ceil(sorted.length * .99) - 1] : null;
      const medianDrawMs = sortedDraw.length ? median(sortedDraw) : null;
      return { fps: medianMs === null ? null : 1_000 / medianMs, medianMs, p95Ms, p99Ms, medianDrawMs, frames,
        longFrames, chunkBuilds, chunkEvictions, readyMs, transitionMs, visible, peak };
    },
  };
}
