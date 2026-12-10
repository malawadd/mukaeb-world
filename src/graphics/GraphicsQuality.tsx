import { setGraphicsMode, useGraphicsMode, useGraphicsTier, type GraphicsMode } from './quality';
import styles from './quality.module.css';

export function GraphicsQuality({ disabled }: { disabled?: boolean }) {
  const mode = useGraphicsMode();
  const tier = useGraphicsTier();
  return <label className={styles.field}>
    Graphics quality
    <select disabled={disabled} value={mode}
      onKeyDown={event => { if (event.key !== 'Escape') event.stopPropagation(); }}
      onChange={event => setGraphicsMode(event.target.value as GraphicsMode)}>
      <option value="auto">{mode === 'auto' ? `Auto (${tier === 'low' ? 'Low' : 'High'})` : 'Auto'}</option>
      <option value="low">Low</option>
      <option value="high">High</option>
    </select>
  </label>;
}
