import { useState } from 'react';
import type { LoadPreset, RoamView, VisibleCounts } from '../sceneTypes';
import type { BenchmarkMode } from './benchRoutes';
import { traceLabels, type ComparisonReport, type ComparisonRow } from './comparison';
import { loadPresets } from './load';
import type { PerformanceSnapshot } from './metrics';
import styles from './performance.module.css';

type Props = {
  live: PerformanceSnapshot;
  report: ComparisonReport | null;
  preset: LoadPreset;
  onPresetChange: (preset: LoadPreset) => void;
  onStart: (mode: BenchmarkMode) => void;
  onStop: () => void;
  ready: boolean;
};

const viewNames: Record<RoamView, string> = { perspective: '3D', overhead: '2.5D' };

function number(value: number | null, places: number, suffix = '') {
  return value === null ? '—' : `${value.toFixed(places)}${suffix}`;
}

function workload({ cells, actors, carts, blocks }: VisibleCounts) {
  return `${cells} cells · ${actors} actors · ${carts} carts · ${blocks.toLocaleString()} blocks`;
}

function reportStatus(report: ComparisonReport) {
  switch (report.status) {
    case 'running': return `Running ${viewNames[report.view]} · ${traceLabels[report.trace]}`;
    case 'complete': return 'Comparison complete';
    case 'stopped': return 'Comparison stopped. Partial results kept.';
    case 'stalled': return 'Frame delivery stalled. Partial results kept.';
    case 'graphics-lost': return 'Graphics became unavailable. Partial results kept.';
  }
}

function ComparisonResult({ row }: { row: ComparisonRow }) {
  const { metrics } = row;
  return (
    <tr>
      <th scope="row">{viewNames[row.view]} · {traceLabels[row.trace]}{row.partial && <small>Partial</small>}</th>
      <td>{number(metrics.fps, 1)}</td>
      <td>{number(metrics.medianMs, 1)}</td>
      <td>{number(metrics.p95Ms, 1)}</td>
      <td>{number(metrics.p99Ms, 1)}</td>
      <td>{number(metrics.medianDrawMs, 1)}</td>
      <td>{number(metrics.readyMs ?? metrics.transitionMs, 0)}</td>
      <td>{metrics.longFrames}</td>
      <td>{metrics.chunkBuilds} / {metrics.chunkEvictions}</td>
      <td>{metrics.peak.residentCells ?? 0} / {metrics.peak.residentDetailCells ?? 0} / {metrics.peak.residentTextures ?? 0}</td>
      <td>{metrics.frames > 0 ? workload(metrics.peak) : '—'}</td>
    </tr>
  );
}

export function PerformancePanel({ live, report, preset, onPresetChange, onStart, onStop, ready }: Props) {
  const [mode, setMode] = useState<BenchmarkMode>('comparison');
  const running = report?.status === 'running';
  const workloadPreset = loadPresets[preset];

  return (
    <details className={styles.panel}>
      <summary aria-label="Performance">
        <span>Performance</span>
        <span className={styles.headline} aria-hidden="true">{number(live.fps, 0, ' fps')}</span>
      </summary>
      <div className={styles.body}>
        <div className={styles.toolbar}>
          <label className={styles.option}>
            <span>Stress load</span>
            <select value={preset} onChange={(event) => onPresetChange(event.target.value as LoadPreset)} disabled={running}>
              {Object.entries(loadPresets).map(([value, { label }]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className={styles.option}>
            <span>Benchmark route</span>
            <select value={mode} onChange={(event) => setMode(event.target.value as BenchmarkMode)} disabled={running}>
              <option value="comparison">Full route comparison</option>
              <option value="stress sweep">Outdoor stress sweep</option>
              <option value="endurance">Three-minute circuit</option>
              <option value="fieldwork">Fieldwork trace</option>
              <option value="vertical">Roof, bridge and ridge replay</option>
            </select>
          </label>
          {running ? <button type="button" onClick={onStop}>Stop Comparison</button> : (
            <button type="button" onClick={() => onStart(mode)} disabled={!ready}>Run Comparison</button>
          )}
        </div>
        <p className={styles.population}>
          {preset === 'baseline' ? 'World population only' : `${workloadPreset.actors} district workers · ${workloadPreset.carts} freight carts · ${workloadPreset.blocks.toLocaleString()} yard blocks`}
        </p>
        <dl className={styles.readings}>
          <div><dt>FPS</dt><dd>{number(live.fps, 1)}</dd></div>
          <div><dt>Median frame</dt><dd>{number(live.medianMs, 1, ' ms')}</dd></div>
          <div><dt>95th percentile</dt><dd>{number(live.p95Ms, 1, ' ms')}</dd></div>
          <div><dt>99th percentile</dt><dd>{number(live.p99Ms, 1, ' ms')}</dd></div>
          <div><dt>Median CPU draw</dt><dd>{number(live.medianDrawMs, 1, ' ms')}</dd></div>
          <div><dt>First ready</dt><dd>{number(live.readyMs, 0, ' ms')}</dd></div>
          <div><dt>Last transition</dt><dd>{number(live.transitionMs, 0, ' ms')}</dd></div>
        </dl>
        <p className={styles.counts}>Visible {workload(live.visible)}</p>
        <p className={styles.counts}>Resident terrain {live.visible.residentCells ?? 0} · Details {live.visible.residentDetailCells ?? 0} · Long frames {live.longFrames}</p>
        {report && (
          <section className={styles.result} aria-label={`${loadPresets[report.preset].label} comparison`}
            data-benchmark-report={JSON.stringify(report)}>
            <p role="status" className={styles.reportStatus}>{reportStatus(report)}</p>
            {report.rows.length > 0 && (
              <div className={styles.tableScroll} tabIndex={0} role="region" aria-label="Comparison results">
                <table>
                  <caption>{loadPresets[report.preset].label} load</caption>
                  <thead><tr><th scope="col">View and route</th><th scope="col">FPS</th><th scope="col">Median ms</th><th scope="col">95th ms</th><th scope="col">99th ms</th><th scope="col">CPU draw ms</th><th scope="col">Ready / transition ms</th><th scope="col">Long frames</th><th scope="col">Builds / evictions</th><th scope="col">Peak terrain / details / textures</th><th scope="col">Peak visible</th></tr></thead>
                  <tbody>{report.rows.map((row) => <ComparisonResult key={`${row.view}:${row.trace}`} row={row} />)}</tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </div>
    </details>
  );
}
