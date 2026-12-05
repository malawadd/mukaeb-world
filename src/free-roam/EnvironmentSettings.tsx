import {
  classicLook, environmentLook, environmentPreset, environmentStyles, environmentTimes,
  type EnvironmentLook, type EnvironmentStyle, type EnvironmentTime,
} from './environment';
import styles from './roam.module.css';

const presets = {
  classic: 'Classic Windscar', sunlit: 'Sunlit Caravan', saltglass: 'Saltglass', honey: 'Honey Dunes',
};
const choices: Record<keyof EnvironmentLook, { label: string; options: Record<EnvironmentStyle, string> }> = {
  lighting: { label: 'Lighting', options: { classic: 'Classic', sunlit: 'Warm daylight', saltglass: 'Cool reflected light', honey: 'Amber light' } },
  textures: { label: 'Textures', options: { classic: 'Classic', sunlit: 'Painted clay', saltglass: 'Saltwashed stone', honey: 'Wind-rippled sand' } },
  sky: { label: 'Sky & haze', options: { classic: 'Classic', sunlit: 'Clear cyan sky', saltglass: 'Pale horizon', honey: 'Peach haze' } },
};
const times = { live: 'Live', dawn: 'Dawn', noon: 'Noon', sunset: 'Sunset', night: 'Night' };

export type EnvironmentSettingsProps = {
  look: EnvironmentLook; onLook: (look: EnvironmentLook) => void;
  time: EnvironmentTime; onTime: (time: EnvironmentTime) => void;
  showClassic: boolean; onShowClassic: (show: boolean) => void;
};

export function EnvironmentSettings({ look, onLook, time, onTime, showClassic, onShowClassic, disabled }:
EnvironmentSettingsProps & { disabled: boolean }) {
  const preset = environmentPreset(look);
  const changeLook = (next: EnvironmentLook) => { onShowClassic(false); onLook(next); };

  return <details className={styles.environment}>
    <summary>Environment</summary>
    <fieldset className={styles.environmentFields} disabled={disabled} aria-label="Environment appearance">
      <label className={styles.quality}>Preset
        <select aria-label="Preset" value={preset} onChange={(event) => changeLook(environmentLook(event.target.value as EnvironmentStyle))}>
          {environmentStyles.map((id) => <option key={id} value={id}>{presets[id]}</option>)}
          {preset === 'custom' && <option disabled value="custom">Custom</option>}
        </select>
      </label>
      {(Object.keys(choices) as (keyof EnvironmentLook)[]).map((key) => <label className={styles.quality} key={key}>
        {choices[key].label}
        <select aria-label={choices[key].label} value={look[key]} onChange={(event) => changeLook({ ...look, [key]: event.target.value as EnvironmentStyle })}>
          {environmentStyles.map((id) => <option key={id} value={id}>{choices[key].options[id]}</option>)}
        </select>
      </label>)}
      <label className={styles.quality}>Time of day
        <select aria-label="Time of day" value={time} onChange={(event) => onTime(event.target.value as EnvironmentTime)}>
          {environmentTimes.map((id) => <option key={id} value={id}>{times[id]}</option>)}
        </select>
      </label>
      <div className={styles.environmentActions}>
        <button className={styles.button} type="button" aria-pressed={showClassic} disabled={preset === 'classic'}
          onClick={() => onShowClassic(!showClassic)}>Compare with Classic</button>
        <button className={styles.button} type="button" disabled={preset === 'classic'}
          onClick={() => changeLook(classicLook)}>Reset appearance</button>
      </div>
    </fieldset>
  </details>;
}
