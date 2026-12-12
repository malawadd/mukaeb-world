import { useState } from 'react';
import { initialTier, setGraphicsMode, useGraphicsMode, useWorldGraphics, type GraphicsMode } from './quality';
import { worldDefaults, type Overrides, type WorldSettings } from './worldSettings';
import styles from './graphicsControls.module.css';

const presets = { auto: 'Auto', low: 'Low', high: 'High' };
const resolutions = { off: 'Off', low: 'Low · 512', medium: 'Medium · 1024', high: 'High · 2048' };
const filters = { default: 'Scene default', hard: 'Crisp', pcf: 'Soft', 'pcf-high': 'Extra soft' };
const scales = ['auto', '75', '100', '125', '150', '200'] as const;
type SwitchKey = { [K in keyof WorldSettings]: WorldSettings[K] extends boolean ? K : never }[keyof WorldSettings];

export function GraphicsControls({ onApply }: { onApply?: () => void }) {
  const mode = useGraphicsMode();
  const { enhanced, overrides } = useWorldGraphics();
  const [draft, setDraft] = useState({ preset: mode, changes: overrides });
  const { preset, changes } = draft;
  const high = preset === 'auto' ? (mode === 'auto' ? enhanced : initialTier() === 'high') : preset === 'high';
  const base = worldDefaults(high);
  const options = { ...base, ...changes };
  const custom = Object.keys(changes).length > 0;
  const dirty = mode !== preset || (Object.keys(base) as (keyof Overrides)[]).some(k => changes[k] !== overrides[k]);

  function choose<K extends keyof Overrides>(key: K, value: WorldSettings[K]) {
    const next = { ...changes, [key]: value };
    if (base[key] === value) delete next[key];
    setDraft({ preset, changes: next });
  }
  function toggle(key: SwitchKey, label: string) {
    return <button type="button" className={styles.toggle} role="switch" aria-checked={options[key]}
      onClick={() => choose(key, !options[key])}>
      {label}<span aria-hidden="true" />
    </button>;
  }
  function apply() {
    setGraphicsMode(preset, changes);
    onApply?.();
  }
  return <section className={styles.editor} aria-label="World graphics" onKeyDown={event => {
    if (event.key !== 'Escape') event.stopPropagation();
  }}>
    <div className={styles.body}>
      <div className={styles.cap}>
        <h3>Quality</h3>
        <span>{custom ? 'Custom · ' : ''}{high ? 'High' : 'Low'}</span>
      </div>
      <div className={styles.presets} role="group" aria-label="Graphics preset">
        {(Object.keys(presets) as GraphicsMode[]).map(id =>
          <button key={id} type="button" aria-pressed={preset === id}
            onClick={() => setDraft({ preset: id, changes: {} })}>{presets[id]}</button>)}
      </div>
      <div className={styles.cap}><h3>Lighting</h3><span>3D</span></div>
      <label className={styles.row}>Sun shadows
        <select value={options.shadows} onChange={e => choose('shadows', e.target.value as WorldSettings['shadows'])}>
          {Object.entries(resolutions).map(([id, name]) => <option value={id} key={id}>{name}</option>)}
        </select>
      </label>
      <label className={styles.row}>Shadow edges
        <select value={options.filter} disabled={options.shadows === 'off'}
          onChange={e => choose('filter', e.target.value as WorldSettings['filter'])}>
          {Object.entries(filters).map(([id, name]) => <option value={id} key={id}>{name}</option>)}
        </select>
      </label>
      {toggle('contact', 'Ambient occlusion')}
      <div className={styles.cap}><h3>Display</h3><span>2.5D &amp; 3D</span></div>
      <label className={styles.row}>Render scale
        <select value={options.scale} onChange={e => choose('scale', e.target.value as WorldSettings['scale'])}>
          {scales.map(scale => <option value={scale} key={scale}>{scale === 'auto' ? 'Auto' : scale + '%'}</option>)}
        </select>
      </label>
      <div className={styles.grid}>
        {toggle('antialias', 'Anti-aliasing')}
        {toggle('materials', 'Material detail')}
        {toggle('grade', 'Color grading')}
        {toggle('fps', 'FPS counter')}
      </div>
      {toggle('shade2d', '2.5D scenery shadows')}
    </div>
    <footer className={styles.actions}>
      <button type="button" onClick={() => setDraft({ preset, changes: {} })} disabled={!custom}>Reset to preset</button>
      <button type="button" onClick={apply} disabled={!dirty}>Apply changes</button>
    </footer>
  </section>;
}
