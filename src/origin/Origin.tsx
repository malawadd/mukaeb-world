import { useCallback, useEffect, useRef, useState } from 'react';
import type { MukaebAppearance } from '../character/appearance';
import { BirthCertificate, BirthCertificateReceipt } from '../story/BirthCertificate';
import type { StoryCertificate, StoryCertificateInput, StoryCertificatePolicy } from '../story/model';
import { birthCertificateTime, originDuration, originShotAt } from './shots';
import { originCaptionAt } from './sound/captions';
import { useOriginPlayback, type OriginCheckpoint } from './useOriginPlayback';
import styles from './origin.module.css';

type OriginStory = {
  checkpoint: OriginCheckpoint;
  certificate: StoryCertificate | null;
  config: StoryCertificatePolicy | null;
  onReachCertificate: () => Promise<void>;
  onSign: (input: StoryCertificateInput) => Promise<void>;
};

type Props = {
  appearance: MukaebAppearance; preview: boolean; replay: boolean;
  onFinish: () => Promise<void>; onBack: () => void; onRetryConnection?: () => void;
  onFinalFrame?: (canvas: HTMLCanvasElement) => void;
  story?: OriginStory;
};

export function Origin({ appearance, preview, replay, onFinish, onBack, onRetryConnection, onFinalFrame, story }: Props) {
  const checkpoint = story?.checkpoint;
  const [keepCertificate, setKeepCertificate] = useState(false);
  const signedPaper = keepCertificate && checkpoint === 'years-later' && !!story?.certificate;
  const signing = checkpoint === 'birth-certificate' || signedPaper;
  const playback = useOriginPlayback(appearance, preview, signing ? 'birth-certificate' : checkpoint, onFinalFrame);
  const [waiting, setWaiting] = useState(false);
  const [error, setError] = useState('');
  const pending = useRef(false);
  const autoAdvanced = useRef<OriginCheckpoint | 'standalone' | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const { seconds, status, paused } = playback;
  const shot = originShotAt(seconds);
  const caption = originCaptionAt(seconds);
  const beforeCertificate = checkpoint === 'opening';
  const stopAt = beforeCertificate ? birthCertificateTime : originDuration;
  const phase = checkpoint ?? 'standalone';
  const closeCertificate = useCallback(() => setKeepCertificate(false), []);

  async function advance() {
    if (pending.current || signing) return;
    autoAdvanced.current = phase;
    pending.current = true;
    setWaiting(true);
    setError('');
    try {
      if (story && beforeCertificate) {
        playback.seek(birthCertificateTime);
        playback.pause(false);
        await story.onReachCertificate();
      } else {
        playback.pause(true);
        await onFinish();
      }
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Could not save your story checkpoint.'); }
    finally { pending.current = false; setWaiting(false); }
  }

  const advanceRef = useRef(advance);
  advanceRef.current = advance;
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    if (!preview && !signing && seconds >= stopAt && autoAdvanced.current !== phase) void advanceRef.current();
  }, [seconds, preview, signing, stopAt, phase]);
  useEffect(() => {
    if (!preview && !replay && !checkpoint && shot.id === 'childhood') void import('./Childhood').catch(() => {});
  }, [preview, replay, checkpoint, shot.id]);

  const end = seconds >= stopAt;
  const titleVisible = seconds < 4 || status !== 'ready';
  return <main className={styles.cinema} data-origin-preview={preview} data-origin-status={status}
    data-origin-shot={shot.id} data-origin-frame={Math.floor(seconds * 24)}>
    <div className={styles.stage} ref={playback.host} aria-hidden="true" />
    <div className={styles.shade} aria-hidden="true" />
    <header className={styles.cinemaHeader}>
      <h1 className={titleVisible ? styles.title : styles.offScreen} ref={heading} tabIndex={-1}>A Light in the Court</h1>
      <button className={styles.quietButton} type="button" disabled={waiting} onClick={onBack}>{story ? 'Save slots' : 'Title menu'}</button>
    </header>
    {status === 'loading' && <p className={styles.centerText} role="status">Preparing the opening…</p>}
    {status === 'unavailable' && !signing && <section className={styles.storyCard} aria-label="Opening summary">
      <h2>A light in a Caravan Court window</h2>
      <p>{checkpoint === 'years-later' ? 'A few years later, you stand at the doorway and look out into the courtyard.'
        : 'Your first cry fills the little room. Mom draws you close, and Dad rushes in and kneels beside you. They wrap you in a family embrace.'}</p>
      <div className={styles.actions}>
        <button type="button" onClick={playback.retry} disabled={waiting}>Retry graphics</button>
        {!preview && <button type="button" onClick={() => void advance()} disabled={waiting}>
          {beforeCertificate ? 'Continue to birth certificate' : replay ? 'Return to menu' : story ? 'Continue to prologue' : 'Continue to childhood'}
        </button>}
      </div>
    </section>}
    {status === 'ready' && <>
      <div className={styles.horizon} aria-hidden="true" />
      {shot.id === 'childhood' && <p className={styles.timeCard}>A few years later</p>}
      {caption && <p className={styles.caption} role="status">{caption}</p>}
    </>}
    {checkpoint === 'years-later' && !signing && shot.id === 'embrace' && story?.certificate &&
      <BirthCertificateReceipt certificate={story.certificate} />}
    {error && <div className={styles.errorCard} role="alert">
      <p>{error}</p>
      <div className={styles.actions}>
        {onRetryConnection && <button type="button" onClick={onRetryConnection}>Reconnect</button>}
        <button type="button" onClick={() => void advance()}>Retry checkpoint</button>
      </div>
    </div>}
    {waiting && <p className={styles.caption} role="status">Saving your story…</p>}
    <footer className={styles.toolbar} aria-label="Opening controls">
      {status === 'ready' && !signing && <>
        <button type="button" disabled={waiting || (!preview && end)} onClick={() => {
          if (preview && end) playback.seek(0);
          playback.pause(!paused && !end);
        }}>{paused || end ? 'Resume' : 'Pause'}</button>
        <button type="button" onClick={() => void playback.enableSound()}>{!playback.soundReady ? 'Enable sound' : playback.muted ? 'Unmute sound' : 'Mute sound'}</button>
      </>}
      {!preview && (beforeCertificate || !story) && status !== 'unavailable' && <button type="button" disabled={waiting || end} onClick={() => void advance()}>Skip opening</button>}
      {preview && <label className={styles.timeline}>Timeline
        <input type="range" min="0" max={originDuration} step={1 / 24} value={seconds}
          onChange={(event) => { playback.pause(true); playback.seek(event.target.valueAsNumber); }} />
        <output>{seconds.toFixed(1)}s · {shot.title}</output>
      </label>}
    </footer>
    {story && signing && <BirthCertificate config={story.config} certificate={story.certificate} signed={signedPaper}
      onSign={async (input) => {
        setKeepCertificate(true);
        try { await story.onSign(input); }
        catch (failure) { setKeepCertificate(false); throw failure; }
      }} onContinue={closeCertificate} onBack={onBack} onRetryConnection={onRetryConnection} modal />}
  </main>;
}
