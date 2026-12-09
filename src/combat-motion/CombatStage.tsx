import { useEffect } from 'react';
import { usePreviewStage } from '../animations-preview/useAnimationStage';
import styles from '../animations-preview/preview.module.css';
import { appearanceKey, type MukaebAppearance } from '../character/appearance';
import type { StageFrame } from '../creatures/encounterModel';
import type { View } from '../creatures/preview/stage';
import type { Outcome } from './contacts';
import type { CombatStyle } from './poses';

const loaders = {
  sprites: () => import('../creatures/preview/spriteStage'),
  mesh: () => import('../creatures/preview/meshStage'),
};
const comparisonLoaders = {
  ...loaders,
  sprites: () => import('../creatures/preview/spriteStage').then(({ mountShared }) => ({ mount: mountShared })),
};

type Props = {
  appearance: MukaebAppearance;
  view: View;
  frame: StageFrame;
  label: string;
  selection: string;
  style: CombatStyle;
  time: number;
  outcome?: Outcome;
  gap?: number;
  compare?: boolean;
  onReady(ready: boolean): void;
  className?: string;
};

export function CombatStage({ appearance, view, frame, label, selection, style, time, outcome, gap, compare, onReady, className }: Props) {
  const stage = usePreviewStage(view, appearance, frame, compare ? comparisonLoaders : loaders);

  useEffect(() => {
    onReady(stage.ready);
    if (stage.ready) return () => onReady(false);
  }, [stage.ready, onReady]);

  return (
    <section className={className ? `${styles.stage} ${className}` : styles.stage}
      aria-label={label} aria-busy={stage.status === 'loading'} data-graphics={stage.status}
      data-selection={selection} data-style={style} data-frame={time} data-outcome={outcome} data-gap={gap}
      data-appearance-key={appearanceKey(appearance)}>
      <div className={styles.stageHost} ref={stage.host} aria-hidden="true" />
      {stage.status === 'loading' && <div className={styles.status} role="status">Loading {view === 'sprites' ? '2.5D' : '3D'} view…</div>}
      {stage.status === 'unavailable' && <div className={styles.status}>
        <p role="status">The preview needs WebGL 2 and compatible graphics.</p>
        <button type="button" className={styles.button} onClick={stage.retry}>Retry view</button>
      </div>}
    </section>
  );
}
