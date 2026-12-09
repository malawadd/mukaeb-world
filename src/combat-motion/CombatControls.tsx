import styles from '../animations-preview/preview.module.css';
import { viewNames } from '../creatures/preview/stage';
import motionStyles from './combatMotion.module.css';

export function FacingControl({ direction, setDirection }: { direction: number; setDirection: (direction: number) => void }) {
  return <label className={styles.field}><span>Facing</span>
    <select value={direction} onChange={(event) => setDirection(Number(event.currentTarget.value))}>
      {viewNames.map((name, index) => <option key={name} value={index}>{name}</option>)}
    </select>
  </label>;
}

export function GapControl({ gap, setGap }: { gap: number; setGap: (gap: number) => void }) {
  return <label className={styles.field}><span>Starting gap <strong>{gap.toFixed(2)} units</strong></span>
    <input type="range" min={1.6} max={4.6} step={.05} value={gap} onChange={(event) => setGap(event.currentTarget.valueAsNumber)} />
  </label>;
}

export function DisplayControls({ effects, showEffects, overlay, showOverlay, canOverlay }: {
  effects: boolean;
  showEffects: (effects: boolean) => void;
  overlay: boolean;
  showOverlay: (overlay: boolean) => void;
  canOverlay: boolean;
}) {
  return <div className={motionStyles.flags}>
    <label className={styles.effectToggle}><input type="checkbox" checked={effects} onChange={(event) => showEffects(event.currentTarget.checked)} /> Effects</label>
    {canOverlay && <label className={styles.effectToggle}><input type="checkbox" checked={overlay}
      onChange={(event) => showOverlay(event.currentTarget.checked)} /> Contact overlays</label>}
  </div>;
}
