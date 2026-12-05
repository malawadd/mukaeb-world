import { useEffect, useRef, useState } from 'react';
import type { MukaebAppearance } from '../character/appearance';
import { originDuration, originShotAt } from './shots';
import { originCaptionAt } from './sound/captions';
import { useOriginPlayback } from './useOriginPlayback';
import styles from './origin.module.css';

type Props = {
  appearance: MukaebAppearance; preview: boolean; replay: boolean;
  onFinish: () => Promise<void>; onBack: () => void; onRetryConnection?: () => void;
};

export function Origin({ appearance, preview, replay, onFinish, onBack, onRetryConnection }: Props) {
  const playback = useOriginPlayback(appearance, preview);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const autoFinished = useRef(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const { seconds, status, paused } = playback;
  const shot = originShotAt(seconds);
  const caption = originCaptionAt(seconds);

  async function finish() {
    if (pending.current) return;
    autoFinished.current = true;
    pending.current = true;
    playback.pause(true);
    setWaiting(true);
    setError('');
    try { await onFinish(); }
    catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not save your story checkpoint.'); }
    finally { pending.current = false; setWaiting(false); }
  }

  const finishRef = useRef(finish);
  finishRef.current = finish;
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    if (!preview && seconds >= originDuration && !autoFinished.current) void finishRef.current();
  }, [seconds, preview]);
  useEffect(() => {
    if (!preview && !replay && shot.id === 'childhood') void import('./Childhood').catch(() => {});
  }, [preview, replay, shot.id]);

  const end = seconds >= originDuration;
  const titleVisible = seconds < 4 || status !== 'ready';
  return <main className={styles.cinema} data-origin-preview={preview} data-origin-status={status}
    data-origin-shot={shot.id} data-origin-frame={Math.floor(seconds * 24)}>
    <div className={styles.stage} ref={playback.host} aria-hidden="true" />
    <div className={styles.shade} aria-hidden="true" />
    <header className={styles.cinemaHeader}>
      <h1 className={titleVisible ? styles.title : styles.offScreen} ref={heading} tabIndex={-1}>A Light in the Court</h1>
      <button className={styles.quietButton} type="button" disabled={waiting} onClick={onBack}>Title menu</button>
    </header>
    {status === 'loading' && <p className={styles.centerText} role="status">Preparing the opening…</p>}
    {status === 'unavailable' && <section className={styles.storyCard} aria-label="Opening summary">
      <h2>A light in a Caravan Court window</h2>
      <p>Your first cry fills the little room. Mom draws you close, and Dad rushes in and kneels beside you. They wrap you in a family embrace. A few years later, you stand at that same doorway.</p>
      <div className={styles.actions}>
        <button type="button" onClick={playback.retry} disabled={waiting}>Retry graphics</button>
        {!preview && <button type="button" onClick={() => void finish()} disabled={waiting}>{replay ? 'Return to menu' : 'Continue to childhood'}</button>}
      </div>
    </section>}
    {status === 'ready' && <>
      <div className={styles.horizon} aria-hidden="true" />
      {shot.id === 'childhood' && <p className={styles.timeCard}>A few years later</p>}
      {caption && <p className={styles.caption} role="status">{caption}</p>}
    </>}
    {error && <div className={styles.errorCard} role="alert">
      <p>{error}</p>
      <div className={styles.actions}>
        {onRetryConnection && <button type="button" onClick={onRetryConnection}>Reconnect</button>}
        <button type="button" onClick={() => void finish()}>Retry checkpoint</button>
      </div>
    </div>}
    {waiting && <p className={styles.caption} role="status">Saving your story…</p>}
    <footer className={styles.toolbar} aria-label="Opening controls">
      {status === 'ready' && <>
        <button type="button" disabled={waiting || (!preview && end)} onClick={() => {
          if (preview && end) playback.seek(0);
          playback.pause(!paused && !end);
        }}>{paused || end ? 'Resume' : 'Pause'}</button>
        <button type="button" onClick={() => void playback.enableSound()}>{!playback.soundReady ? 'Enable sound' : playback.muted ? 'Unmute sound' : 'Mute sound'}</button>
      </>}
      {!preview && status !== 'unavailable' && <button type="button" disabled={waiting} onClick={() => void finish()}>Skip opening</button>}
      {preview && <label className={styles.timeline}>Timeline
        <input type="range" min="0" max={originDuration} step={1 / 24} value={seconds}
          onChange={(event) => { playback.pause(true); playback.seek(event.target.valueAsNumber); }} />
        <output>{seconds.toFixed(1)}s · {shot.title}</output>
      </label>}
    </footer>
  </main>;
}
