import { useEffect, useRef } from 'react';
import type { MukaebAppearance } from '../character/appearance';
import { GraphicsQuality } from '../graphics/GraphicsQuality';
import { useControls, type Direction, type GameControls } from './controls';
import { usePlaygroundScene } from './usePlaygroundScene';
import styles from './playground.module.css';
import { keeperDialogue } from './dialogue';

const dpad: { direction: Direction; label: string; symbol: string }[] = [
  { direction: 'up', label: 'Move up', symbol: '▲' },
  { direction: 'left', label: 'Move left', symbol: '◀' },
  { direction: 'down', label: 'Move down', symbol: '▼' },
  { direction: 'right', label: 'Move right', symbol: '▶' },
];

function TouchControls({ controls, disabled }: { controls: GameControls; disabled: boolean }) {
  return (
    <div className={styles.dpad} role="group" aria-label="Movement controls">
      {dpad.map(({ direction, label, symbol }) => (
        <button
          key={direction}
          type="button"
          aria-label={label}
          className={styles[direction]}
          disabled={disabled}
          onPointerDown={(event) => {
            event.preventDefault();
            event.currentTarget.setPointerCapture(event.pointerId);
            controls.point(event.pointerId, direction);
          }}
          onPointerUp={(event) => controls.unpoint(event.pointerId)}
          onPointerCancel={(event) => controls.unpoint(event.pointerId)}
          onLostPointerCapture={(event) => controls.unpoint(event.pointerId)}
        >{symbol}</button>
      ))}
    </div>
  );
}

type Hud = ReturnType<typeof usePlaygroundScene>['hud'];
const prompts = {
  guide: 'Talk to the keeper', pickup: 'Pick up the sun cube', socket: 'Inspect the socket', gate: 'Inspect the gate',
};

function objective(hud: Hud) {
  if (hud.complete) return 'You reached the overlook.';
  if (hud.gateOpen) return 'Walk through the gate to the overlook.';
  if (hud.cube === 'held') return 'Carry the sun cube to the gate socket.';
  if (hud.clueSeen) return 'Find the sun cube on the sandstone pedestal.';
  return 'Talk to the keeper or explore the courtyard.';
}

function actionLabel(hud: Hud) {
  if (hud.dialogue) return 'Close dialogue';
  if (hud.prompt === 'socket' && hud.cube === 'held') return 'Place the sun cube';
  return hud.prompt ? prompts[hud.prompt] : 'Interact';
}

export function Playground({ appearance, onBack }: { appearance: MukaebAppearance; onBack: () => void }) {
  const scene = usePlaygroundScene(appearance);
  const controls = useControls(scene.status === 'ready', scene.hud.dialogue);
  const heading = useRef<HTMLHeadingElement>(null);
  const { hud } = scene;

  useEffect(() => { heading.current?.focus(); }, []);
  useEffect(() => { scene.attachControls(controls); }, [scene.attachControls, controls]);

  return (
    <main className={styles.playground}>
      <header className={styles.bar}>
        <button type="button" className={styles.ghost} onClick={onBack}>Title menu</button>
        <h1 ref={heading} tabIndex={-1}>Saltglass Gate</h1>
        <div className={styles.switcher} role="group" aria-label="Playground view">
          <button type="button" aria-pressed={scene.view === 'overhead'} onClick={() => scene.chooseView('overhead')}>2.5D</button>
          <button type="button" aria-pressed={scene.view === 'perspective'} onClick={() => scene.chooseView('perspective')}>3D <span>Beta</span></button>
        </div>
      </header>
      <section className={styles.world} aria-label="Saltglass Gate courtyard" data-graphics={scene.status}>
        <div className={styles.canvas} ref={scene.host} aria-hidden="true" />
        <div className={styles.topHud}>
          <div className={styles.objective} aria-live="polite">
            <span className={styles.diamond} aria-hidden="true" />
            <span>{objective(hud)}</span>
          </div>
          <div className={styles.tools}>
            <GraphicsQuality />
            <button type="button" className={styles.ghost} onClick={scene.restart}>Restart</button>
          </div>
        </div>

        {scene.status === 'loading' && <div className={styles.loading} role="status">Loading the courtyard…</div>}
        {scene.status === 'unavailable' && (
          <div className={styles.loading}>
            <p role="status">{scene.view === 'perspective' ? 'The 3D view needs WebGL 2 and compatible graphics.' : 'The 2.5D renderer could not start on this device.'}</p>
            <button type="button" className={styles.ghost} onClick={scene.retry}>Retry view</button>
          </div>
        )}

        {scene.status === 'ready' && (
          <>
            {hud.dialogue && (
              <div className={styles.dialogue} aria-live="polite">
                <strong>Saltglass keeper</strong>
                <p>{keeperDialogue}</p>
              </div>
            )}
            {hud.complete && (
              <div className={styles.dialogue} role="status">
                <strong>Saltglass Gate opened</strong>
                <p>Mukaeb made it to the overlook.</p>
                <button type="button" className={styles.ghost} onClick={scene.restart}>Play again</button>
              </div>
            )}
            {hud.notice && <p className={styles.notice} role="status">The gate socket needs the sun cube.</p>}

            <div className={styles.bottomHud}>
              <TouchControls controls={controls} disabled={hud.dialogue || hud.complete} />
              <div className={styles.keyboard} aria-label="Movement keys"><kbd>WASD</kbd><span>or</span><kbd>↑ ↓ ← →</kbd><span>to move</span></div>
              <div className={styles.actionArea}>
                {hud.cube === 'held' && <span className={styles.held}>Sun cube in hand</span>}
                <button type="button" className={styles.interact} onClick={controls.interact} disabled={!hud.prompt && !hud.dialogue}>
                  {actionLabel(hud)} <kbd aria-hidden="true">E</kbd>
                </button>
              </div>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
