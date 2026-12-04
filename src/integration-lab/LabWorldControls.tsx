import type { Direction, GameControls } from '../playground/controls';
import type { LabStation, WaymarkId } from './labWorld';
import play from '../playground/playground.module.css';
import styles from './lab.module.css';

const directions = [
  { direction: 'up', label: 'Move up', symbol: '▲' },
  { direction: 'down', label: 'Move down', symbol: '▼' },
  { direction: 'left', label: 'Move left', symbol: '◀' },
  { direction: 'right', label: 'Move right', symbol: '▶' },
] satisfies Array<{ direction: Direction; label: string; symbol: string }>;

export function LabWorldControls({ controls, station, seal, ready }: {
  controls: GameControls;
  station?: LabStation;
  seal?: { id: WaymarkId; label: string };
  ready: boolean;
}) {
  return <div className={play.bottomHud}>
    <div className={play.dpad} role="group" aria-label="Movement controls">
      {directions.map(({ direction, label, symbol }) => <button key={direction} type="button" aria-label={label} className={play[direction]} disabled={!ready}
        onPointerDown={(event) => {
          event.preventDefault();
          event.currentTarget.setPointerCapture(event.pointerId);
          controls.point(event.pointerId, direction);
        }}
        onPointerUp={(event) => controls.unpoint(event.pointerId)}
        onPointerCancel={(event) => controls.unpoint(event.pointerId)}
        onLostPointerCapture={(event) => controls.unpoint(event.pointerId)}
      >{symbol}</button>)}
    </div>
    <div className={play.keyboard} aria-label="Movement keys"><kbd>WASD</kbd><span>or</span><kbd>↑ ↓ ← →</kbd><span>to move</span></div>
    <button type="button" className={`${play.interact} ${styles.interact}`} onClick={controls.interact} disabled={!ready || (!station && !seal)}>
      {station ? `Talk to ${station.name}` : seal ? `Collect ${seal.label.toLowerCase()}` : 'Interact'} <kbd aria-hidden="true">E</kbd>
    </button>
  </div>;
}
