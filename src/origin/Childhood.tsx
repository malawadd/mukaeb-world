import { useEffect, useRef, useState } from 'react';
import type { MukaebAppearance } from '../character/appearance';
import { useControls, type Direction, type GameControls } from '../playground/controls';
import { childhoodDialogue } from './childhoodDialogue';
import { childhoodLabel } from './childhoodWorld';
import { useChildhoodScene } from './useChildhoodScene';
import styles from './origin.module.css';

const directions: readonly [Direction, string][] = [['up', '↑'], ['left', '←'], ['down', '↓'], ['right', '→']];

function Movement({ controls }: { controls: GameControls }) {
  return <div className={styles.movement} role="group" aria-label="Movement">
    {directions.map(([direction, symbol]) => <button type="button" key={direction} data-direction={direction} aria-label={`Move ${direction}`}
      onPointerDown={(event) => { event.preventDefault(); event.currentTarget.setPointerCapture(event.pointerId); controls.point(event.pointerId, direction); }}
      onPointerUp={(event) => controls.unpoint(event.pointerId)} onPointerCancel={(event) => controls.unpoint(event.pointerId)}
      onLostPointerCapture={(event) => controls.unpoint(event.pointerId)}>{symbol}</button>)}
  </div>;
}

type Props = {
  appearance: MukaebAppearance; completed: boolean;
  onFinish: () => Promise<void>; onBack: () => void; onRetryConnection?: () => void;
};

export function Childhood({ appearance, completed, onFinish, onBack, onRetryConnection }: Props) {
  const scene = useChildhoodScene(appearance, completed);
  const [readScene, setReadScene] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [reportedSaved, setReportedSaved] = useState(false);
  const pending = useRef(false);
  const firstFinish = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const { snapshot, status } = scene;
  const lanternLit = snapshot.lantern === 'placed';
  const atEnd = lanternLit || readScene;
  const controls = useControls(status === 'ready' && !atEnd, snapshot.dialogue);

  async function saveChapter() {
    if (pending.current || completed || reportedSaved) return;
    pending.current = true;
    setSaving(true);
    setError('');
    try { await onFinish(); setReportedSaved(true); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not save your story checkpoint.'); }
    finally { pending.current = false; setSaving(false); }
  }

  const finishRef = useRef(saveChapter);
  finishRef.current = saveChapter;
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => { scene.controls.current = controls; }, [scene.controls, controls]);
  useEffect(() => {
    if (atEnd && !completed && !firstFinish.current) { firstFinish.current = true; void finishRef.current(); }
  }, [atEnd, completed]);

  return <main className={styles.cinema}>
    <section className={styles.area} aria-label="First steps courtyard" data-childhood-status={status} data-lantern={snapshot.lantern}
      data-player-x={snapshot.player.x.toFixed(2)} data-player-z={snapshot.player.z.toFixed(2)}>
      <div className={styles.stage} ref={scene.host} aria-hidden="true" />
      <div className={styles.shade} aria-hidden="true" />
      <header className={styles.cinemaHeader}>
        <h1 className={styles.yardTitle} ref={heading} tabIndex={-1}>A few years later</h1>
        <button className={styles.quietButton} type="button" onClick={onBack} disabled={saving}>Title menu</button>
      </header>
      {status === 'loading' && <p className={styles.centerText} role="status">Opening the courtyard…</p>}
      {status === 'unavailable' && !atEnd && <section className={styles.storyCard} aria-label="Courtyard graphics unavailable">
        <h2>First steps in Caravan Court</h2><p>The courtyard will be ready when graphics are available.</p>
        <div className={styles.actions}>
          <button type="button" onClick={scene.retry}>Retry graphics</button>
          <button type="button" onClick={() => setReadScene(true)}>Read the courtyard scene</button>
        </div>
      </section>}
      {status === 'ready' && !atEnd && <>
        <aside className={styles.objective} aria-label="Objective">
          <strong>Mom</strong>
          <p>{snapshot.lantern === 'bench' ? 'Can you fetch the lantern from the bench?' : 'Take the lantern to Dad by the gate.'}</p>
        </aside>
        {snapshot.dialogue && <section className={`${styles.storyCard} ${styles.yardDialogue}`} aria-label="Mom">
          <h2>Mom</h2><p>{childhoodDialogue.mom}</p>
          <button type="button" onClick={controls.interact}>Close dialogue</button>
        </section>}
        <footer className={styles.yardControls}>
          <span className={styles.keyboard}>Move with WASD or arrow keys</span>
          {!snapshot.dialogue && <Movement controls={controls} />}
          {!snapshot.dialogue && <button type="button" onClick={controls.interact} disabled={!snapshot.prompt}>
            {childhoodLabel(snapshot)} <kbd aria-hidden="true">E</kbd>
          </button>}
        </footer>
      </>}
      {atEnd && <section className={`${styles.storyCard}${readScene ? '' : ` ${styles.yardDialogue}`}`} aria-label="Childhood complete">
        <h2>Dad</h2>
        {readScene && <p>You take the little lantern from the bench and carry it across the courtyard. Dad hangs it at the gate and the flame catches.</p>}
        <p>{childhoodDialogue.dad}</p>
        {saving && <p role="status">Saving your story…</p>}
        {error && <p role="alert">{error}</p>}
        <div className={styles.actions}>
          {error && onRetryConnection && <button type="button" onClick={onRetryConnection}>Reconnect</button>}
          {error && <button type="button" onClick={() => void saveChapter()}>Retry checkpoint</button>}
          <button type="button" disabled={!completed && !reportedSaved} onClick={onBack}>Continue to menu</button>
        </div>
      </section>}
    </section>
  </main>;
}
