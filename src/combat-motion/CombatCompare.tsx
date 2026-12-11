import { useEffect, useMemo, useState } from 'react';
import type { useClipPlayback } from '../animations-preview/useClipPlayback';
import styles from '../animations-preview/preview.module.css';
import type { MukaebAppearance } from '../character/appearance';
import type { View } from '../creatures/preview/stage';
import { DisplayControls, FacingControl, GapControl } from './CombatControls';
import { CombatStage } from './CombatStage';
import { CombatTransport } from './CombatTransport';
import { actorGap, outcomeLabel } from './contacts';
import { combatStyles, motionProfiles, type CombatStyle } from './poses';
import { createSceneSampler, type CombatDisplay } from './sceneSampler';
import { combatScenes, type CombatScene } from './scenes';
import motionStyles from './combatMotion.module.css';

export const dadFights = combatScenes.filter(({ id }) => id === 'dad-spacing' || id === 'dad-guard');

type Props = {
  scene: CombatScene;
  chooseFight: (id: string) => void;
  gap: number;
  setGap: (gap: number) => void;
  direction: number;
  setDirection: (direction: number) => void;
  appearance: MukaebAppearance;
  view: View;
  playback: ReturnType<typeof useClipPlayback>;
  time: number;
  speed: number;
  setSpeed: (speed: number) => void;
  display: CombatDisplay;
  showEffects: (visible: boolean) => void;
  showOverlay: (visible: boolean) => void;
  onReady: (ready: boolean) => void;
};

export function CombatCompare({ scene, chooseFight, gap, setGap, direction, setDirection, appearance, view, playback,
  time, speed, setSpeed, display, showEffects, showOverlay, onReady }: Props) {
  const samplers = useMemo(() => combatStyles.map((style) => createSceneSampler(scene, style, gap)), [scene, gap]);
  const [ready, setReady] = useState<Partial<Record<CombatStyle, boolean>>>({});
  const report = useMemo(() => combatStyles.map((style) => (available: boolean) => {
    setReady((previous) => previous[style] === available ? previous : { ...previous, [style]: available });
  }), []);
  const allReady = combatStyles.every((style) => ready[style]);
  useEffect(() => onReady(allReady), [allReady, onReady]);
  useEffect(() => () => onReady(false), [onReady]);
  useEffect(() => () => samplers.forEach((sampler) => sampler.destroy()), [samplers]);

  const { effects, overlay, reduced } = display;
  const frames = useMemo(() => samplers.map((sampler) => sampler.sample(time, direction, {
    effects, overlay, reduced, alignedTimeline: true,
  })), [samplers, time, direction, effects, overlay, reduced]);
  const separation = actorGap(frames[0].actors, scene.gap?.target);

  return <div className={motionStyles.comparison}>
    <div className={motionStyles.comparisonSettings} aria-label="Comparison settings" role="group">
      <label className={styles.field}><span>Dad fight</span>
        <select value={scene.id} onChange={(event) => chooseFight(event.currentTarget.value)}>
          {dadFights.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>
      <div className={motionStyles.gap}><GapControl gap={gap} setGap={setGap} /></div>
      <FacingControl direction={direction} setDirection={setDirection} />
      <DisplayControls effects={effects} showEffects={showEffects} overlay={overlay} showOverlay={showOverlay} canOverlay />
    </div>
    <div className={`${styles.monitor} ${motionStyles.comparisonMonitor}`}>
      <CombatTransport timeline={scene} playback={playback} separation={separation} speed={speed} setSpeed={setSpeed} showContact={overlay} />
    </div>
    <section className={motionStyles.comparisonGrid} aria-label="Dad fight comparison">
      {combatStyles.map((style, index) => {
        const outcome = samplers[index].stateAt(time)?.outcome;
        const { label } = motionProfiles[style];
        return <div className={motionStyles.comparisonCard} key={style}>
          <div className={motionStyles.comparisonHeading}>
            <h2>{label}</h2>
            {outcome && <span className={motionStyles[outcome]}>{outcomeLabel[outcome]}</span>}
          </div>
          <CombatStage appearance={appearance} view={view} frame={frames[index]} label={label} selection={scene.id}
            style={style} time={playback.frame} outcome={outcome} gap={gap} compare onReady={report[index]}
            className={`${motionStyles.court} ${motionStyles.comparisonStage}`} />
        </div>;
      })}
    </section>
    <section className={`${styles.cues} ${motionStyles.comparisonCues}`} aria-label="Timeline cues">
      <h2>Timeline cues</h2>
      <ol>{scene.cues.map(({ frame, name }) => <li key={`${name}:${frame}`}>
        <button type="button" onClick={() => playback.seek(frame)} aria-current={playback.frame === frame ? 'true' : undefined}>
          <span>{name}</span><span>Frame {frame}</span>
        </button>
      </li>)}</ol>
    </section>
  </div>;
}
