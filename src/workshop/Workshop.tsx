import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimationTabs } from '../animations-preview/AnimationTabs';
import { useClipPlayback, usePreviewClock } from '../animations-preview/useClipPlayback';
import { FPS } from '../character/animations/model';
import { appearanceKey, type MukaebAppearance } from '../character/appearance';
import { useGraphicsTier } from '../graphics/quality';
import { library, motions, motionSeconds, views, type Item, type Mode, type Motion, type View } from './catalog';
import { createStudio, type CameraAction } from './studio';
import { Collection } from './Collection';
import styles from './workshop.module.css';

type Props = { mode: Mode; saved: boolean; appearance: MukaebAppearance };
const shotLabels = { Scene: '3D', Overhead: '2.5D', Tile: 'Texture tile' };
const motionLabels = { idle: 'Idle', equip: 'Equip', celebrate: 'Celebrate', attack: 'Attack', special: 'Special' };

export default function Workshop({ mode, appearance, saved }: Props) {
  const hands = mode === 'hands';
  const tier = useGraphicsTier();
  const heading = useRef<HTMLHeadingElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const studio = useRef<ReturnType<typeof createStudio> | null>(null);
  const [item, setItem] = useState(library[mode][0]);
  const [view, setView] = useState<View>('Scene');
  const [motion, setMotion] = useState<Motion>('action');
  const [speed, setSpeed] = useState(1);
  const [plain, setPlain] = useState(false);
  const [repeat, setRepeat] = useState(2);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const seconds = hands ? motionSeconds[motion] : 4;
  const timeline = useMemo(() => ({ frames: seconds * FPS, playback: 'loop' as const }), [seconds]);
  const playback = useClipPlayback(timeline);
  const ready = status === 'ready';
  usePreviewClock(timeline, playback, ready, speed);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);

  useLayoutEffect(() => {
    try {
      studio.current = createStudio(host.current!, tier === 'low', () => setStatus('unavailable'));
    } catch (error) {
      console.error(error);
      setStatus('unavailable');
    }
    return () => {
      studio.current?.destroy();
      studio.current = null;
    };
  }, [attempt, tier]);

  useLayoutEffect(() => {
    if (!studio.current) return;
    try {
      const shown = studio.current.show(item, appearance, motion, view);
      setStatus(shown ? 'ready' : 'unavailable');
    } catch (error) {
      console.error(error);
      setStatus('unavailable');
    }
  }, [appearance, item, motion, view, attempt, tier]);

  useLayoutEffect(() => {
    if (ready) studio.current?.sample(playback.frame / timeline.frames, repeat);
  }, [ready, playback.frame, timeline.frames, repeat, appearance, item, motion, view, attempt, tier]);

  function choose(next: Item) {
    setItem(next);
    playback.reset();
    if (window.matchMedia('(max-width: 53rem)').matches) host.current?.scrollIntoView({ block: 'nearest' });
  }

  function adjust(action: CameraAction) { studio.current?.adjust(action); }
  const tile = view === 'Tile';
  return (
    <main className={styles.shell}>
      <div className={styles.mast}>
        <a href="#/">← Title menu</a>
        <AnimationTabs active={mode} />
      </div>
      <header className={styles.header}>
        <h1 ref={heading} tabIndex={-1}>{hands ? 'Hand Gear Preview' : 'Texture Preview'}</h1>
        <div className={styles.switch} role="group" aria-label="Preview view">
          {views.filter(v => !hands || v !== 'Tile').map(v => (
            <button key={v} type="button" aria-pressed={v === view} onClick={() => setView(v)}>{shotLabels[v]}</button>
          ))}
        </div>
      </header>
      <div className={styles.workspace}>
        <div className={styles.monitor}>
          <section className={styles.stage} aria-label={hands ? 'Hand gear stage' : 'Texture stage'}
            data-graphics={status} data-appearance-key={hands ? appearanceKey(appearance) : undefined}
            data-item={item.id} data-motion={hands ? motion : undefined} data-view={view} data-plain={plain}>
            <div className={styles.host} ref={host} aria-hidden="true" data-tile={tile} />
            <div className={styles.caption} aria-live="polite">
              <h2>{item.label}</h2>
              <span>{hands ? saved ? 'Saved Mukaeb' : 'Original Mukaeb' : tile ? `${item.material} · 128 × 128` : item.category}</span>
            </div>
            {ready && (tile ? (
              <div className={styles.camera} role="group" aria-label="Tile repeats">
                {[1, 2, 4].map(n => <button key={n} type="button" aria-pressed={repeat === n}
                  onClick={() => setRepeat(n)}>{n}×</button>)}
              </div>
            ) : <>
              <div className={styles.camera} role="group" aria-label="Camera controls">
                <button type="button" data-orbit aria-label="Rotate left" title="Rotate left" onClick={() => adjust('left')}>⟲</button>
                <button type="button" data-orbit aria-label="Rotate right" title="Rotate right" onClick={() => adjust('right')}>⟳</button>
                <button type="button" aria-label="Zoom out" title="Zoom out" onClick={() => adjust('out')}>−</button>
                <button type="button" aria-label="Zoom in" title="Zoom in" onClick={() => adjust('in')}>+</button>
                <button type="button" onClick={() => adjust('reset')}>Reset view</button>
              </div>
              <button type="button" className={styles.backdrop} title="Plain backdrop" aria-pressed={plain} onClick={() => setPlain(!plain)}>
                <i aria-hidden="true" />Plain backdrop
              </button>
            </>)}
            {!ready && <div className={styles.status} role="status">
              {status === 'loading' ? 'Preparing preview…' : <>
                <p>The preview needs WebGL 2.</p>
                <button type="button" onClick={() => { setStatus('loading'); setAttempt(a => a + 1); }}>Retry view</button>
              </>}
            </div>}
          </section>
          {hands && <div className={styles.motion} role="group" aria-label="Hand animation">
            {motions.map(id => <button key={id} type="button" aria-pressed={motion === id}
              onClick={() => { setMotion(id); playback.reset(); }}>
              {(id === 'attack' || id === 'special') && <small>{motionLabels[id]}</small>}
              {id === 'attack' || id === 'special' || id === 'action' ? item[id] : motionLabels[id]}
            </button>)}
          </div>}
          <div className={styles.timeline}>
            <button type="button" className={styles.play} disabled={!ready} aria-label={playback.playing ? 'Pause' : 'Play'}
              title={playback.playing ? 'Pause' : 'Play'} onClick={playback.toggle}>
              <span aria-hidden="true" className={playback.playing ? styles.pauseMark : styles.playMark} />
            </button>
            <button type="button" className={styles.restart} title="Restart" aria-label="Restart" onClick={playback.reset}>↺</button>
            <input type="range" aria-label="Playhead" min={0} max={timeline.frames - 1} value={playback.frame}
              onChange={e => playback.seek(e.target.valueAsNumber)} />
            <output aria-label="Current frame" aria-live="off">{playback.frame} <span>/ {timeline.frames - 1}</span></output>
            <select aria-label="Playback speed" value={speed} onChange={e => setSpeed(Number(e.target.value))}>
              {[.25, .5, 1, 1.5, 2].map(n => <option key={n} value={n}>{n}×</option>)}
            </select>
          </div>
        </div>
        <Collection mode={mode} item={item} onSelect={choose} />
      </div>
    </main>
  );
}
