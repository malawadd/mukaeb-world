import { useRef } from 'react';
import { GraphicsQuality } from '../graphics/GraphicsQuality';
import { EnvironmentSettings, type EnvironmentSettingsProps } from './EnvironmentSettings';
import type { BasinPreferences } from './preferences';
import type { ExperimentalLevel } from './sceneTypes';
import styles from './roam.module.css';

export function BasinSettings({ value, onChange, onCenter, disabled, environment }: {
  value: BasinPreferences; onChange: (value: BasinPreferences) => void; onCenter: () => void; disabled: boolean;
  environment: EnvironmentSettingsProps;
}) {
  const settings = useRef<HTMLDetailsElement>(null);
  const trigger = useRef<HTMLElement>(null);
  return <details ref={settings} className={styles.settings} onKeyDown={(event) => {
    const onSummary = event.target === trigger.current;
    if (!onSummary || event.key === ' ' || event.key === 'Enter') event.stopPropagation();
    if (event.key === 'Escape' && settings.current?.open) {
      event.stopPropagation();
      event.preventDefault();
      settings.current.open = false;
      trigger.current?.focus();
    }
  }}>
    <summary ref={trigger}>View &amp; sound</summary>
    <div className={styles.settingsBody}>
      <label><input type="checkbox" checked={value.muted} onChange={(event) => onChange({ ...value, muted: event.target.checked })} /> Mute sound</label>
      <label><input type="checkbox" checked={value.reduced} onChange={(event) => onChange({ ...value, reduced: event.target.checked })} disabled={disabled} /> Reduce scene motion</label>
      <GraphicsQuality disabled={disabled} />
      <label className={styles.quality}>Detail preset
        <select disabled={disabled} value={value.experimental} onChange={(event) => onChange({ ...value, experimental: Number(event.target.value) as ExperimentalLevel })}>
          <option value={0}>Default</option><option value={1}>Experimental 1</option>
          <option value={2}>Experimental 2</option><option value={3}>Experimental 3</option>
        </select>
      </label>
      <EnvironmentSettings {...environment} disabled={disabled} />
      <button className={styles.button} type="button" onClick={onCenter} disabled={disabled}>Center camera</button>
    </div>
  </details>;
}
