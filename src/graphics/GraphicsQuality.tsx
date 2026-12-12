import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { setGraphicsMode, useGraphicsMode, useWorldGraphics, type GraphicsMode } from './quality';
import { GraphicsControls } from './GraphicsControls';
import styles from './quality.module.css';

function GraphicsDialog({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    return () => element.close();
  }, []);
  return createPortal(<dialog className={styles.dialog} aria-label="Graphics settings" ref={dialog}
    onCancel={event => { event.preventDefault(); close(); }} onKeyDown={event => event.stopPropagation()}>
    <header>World graphics
      <button type="button" onClick={close} aria-label="Close graphics settings">×</button>
    </header>
    <GraphicsControls onApply={close} />
  </dialog>, document.body);
}

export function GraphicsQuality({ disabled, basic }: { disabled?: boolean; basic?: boolean }) {
  const mode = useGraphicsMode();
  const { enhanced, overrides } = useWorldGraphics();
  const [editing, setEditing] = useState(false);
  const custom = !basic && Object.keys(overrides).length > 0;
  return <div className={styles.bar}><label className={styles.field}>
    Graphics quality
    <select disabled={disabled} value={mode}
      onKeyDown={event => { if (event.key !== 'Escape') event.stopPropagation(); }}
      onChange={event => setGraphicsMode(event.target.value as GraphicsMode)}>
      <option value="auto">{mode === 'auto' ? `Auto (${enhanced ? 'High' : 'Low'})` : 'Auto'}</option>
      <option value="low">Low</option>
      <option value="high">High</option>
    </select>
  </label>
    {!basic && <button type="button" className={styles.adjust} data-custom={custom} disabled={disabled}
      onClick={() => setEditing(true)} aria-label="Graphics settings" title={custom ? 'Custom graphics settings' : 'Graphics settings'}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M4 4v16M12 4v16M20 4v16M1 9h6m2 6h6m2-8h6" />
      </svg>
    </button>}
    {editing && <GraphicsDialog close={() => setEditing(false)} />}
  </div>;
}
