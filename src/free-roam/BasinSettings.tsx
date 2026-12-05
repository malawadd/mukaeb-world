import type { BasinPreferences } from './preferences';
import type { ExperimentalLevel } from './sceneTypes';
import styles from './roam.module.css';

export function BasinSettings({ value, onChange, onCenter, disabled }: {
  value: BasinPreferences; onChange: (value: BasinPreferences) => void; onCenter: () => void; disabled: boolean;
}) {
  return <details className={styles.settings}>
    <summary>View &amp; sound</summary>
    <div className={styles.settingsBody}>
      <label><input type="checkbox" checked={value.muted} onChange={(event) => onChange({ ...value, muted: event.target.checked })} /> Mute sound</label>
      <label><input type="checkbox" checked={value.reduced} onChange={(event) => onChange({ ...value, reduced: event.target.checked })} disabled={disabled} /> Reduce scene motion</label>
      <label className={styles.quality}>Detail preset
        <select disabled={disabled} value={value.experimental} onChange={(event) => onChange({ ...value, experimental: Number(event.target.value) as ExperimentalLevel })}>
          <option value={0}>Default</option><option value={1}>Experimental 1</option>
          <option value={2}>Experimental 2</option><option value={3}>Experimental 3</option>
        </select>
      </label>
      <button className={styles.button} type="button" onClick={onCenter} disabled={disabled}>Center camera</button>
    </div>
  </details>;
}
