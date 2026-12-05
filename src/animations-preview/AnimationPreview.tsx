import { useEffect, useMemo, useRef, useState } from 'react';
import { appearanceKey, outfits, palettes, type MukaebAppearance } from '../character/appearance';
import { animationGroups, getClip } from '../character/animations/catalog';
import { FPS, type EffectId } from '../character/animations/model';
import { PlaybackControls } from './PlaybackControls';
import { AnimationTabs } from './AnimationTabs';
import { useAnimationStage } from './useAnimationStage';
import { useClipPlayback, usePreviewClock } from './useClipPlayback';
import type { PreviewView } from './stageTypes';
import styles from './preview.module.css';

const directionLabel = ['Front', 'Front right', 'Right', 'Back right', 'Back', 'Back left', 'Left', 'Front left'];
const playbackLabel = { loop: 'Loop', once: 'One shot', hold: 'Hold' };

function readableLabel(id: string) {
  const text = id.replaceAll('-', ' ');
  return text[0].toUpperCase() + text.slice(1);
}

export function AnimationPreview({ appearance, saved }: { appearance: MukaebAppearance; saved: boolean }) {
  const title = useRef<HTMLHeadingElement>(null);
  const [clip, setClip] = useState(animationGroups[0].clips[0]);
  const [view, setView] = useState<PreviewView>('sprites');
  const [direction, setDirection] = useState(1);
  const [effectsVisible, setEffectsVisible] = useState(true);
  const [effectChoice, setEffectChoice] = useState<EffectId>();
  const effect = effectChoice && clip.effects.includes(effectChoice) ? effectChoice : clip.effects[0];
  const playback = useClipPlayback(clip);
  const frame = useMemo(() => ({ clip, direction, frame: playback.frame, effect: effectsVisible ? effect : undefined }),
    [clip, direction, playback.frame, effectsVisible, effect]);
  const stage = useAnimationStage(view, appearance, frame);
  usePreviewClock(clip, playback, stage.ready);
  useEffect(() => { title.current?.focus(); }, []);

  function chooseClip(id: string) {
    const next = getClip(id);
    if (!next) return;
    playback.reset();
    setClip(next);
  }

  const outfit = outfits.find(({ id }) => id === appearance.outfitId)?.name;
  const palette = palettes.find(({ id }) => id === appearance.paletteId)?.name;
  return (
    <main className={styles.shell}>
      <header className={styles.header}>
        <a className={styles.back} href="#/">← Title menu</a>
        <div className={styles.heading}>
          <h1 ref={title} tabIndex={-1}>Animation Preview</h1>
          <p>{saved ? `Saved Mukaeb · ${outfit} / ${palette}` : 'Original wizard'}</p>
        </div>
        <div className={styles.viewToggle} role="group" aria-label="Animation view">
          <button type="button" onClick={() => setView('sprites')} aria-pressed={view === 'sprites'}>2.5D</button>
          <button type="button" onClick={() => setView('mesh')} aria-pressed={view === 'mesh'}>3D</button>
        </div>
      </header>
      <AnimationTabs active="mukaeb" />
      <div className={styles.workspace}>
        <div className={styles.monitor}>
          <section className={styles.stage} aria-label="Animation stage" aria-busy={stage.status === 'loading'}
            data-graphics={stage.status} data-appearance-key={appearanceKey(appearance)} data-clip={clip.id}>
            <div className={styles.stageHost} ref={stage.host} aria-hidden="true" />
            {stage.status === 'loading' && <div className={styles.status} role="status">Loading {view === 'sprites' ? '2.5D' : '3D'} view…</div>}
            {stage.status === 'unavailable' && (
              <div className={styles.status}>
                <p role="status">The animation view needs WebGL 2 and compatible graphics.</p>
                <button type="button" className={styles.button} onClick={stage.retry}>Retry view</button>
              </div>
            )}
          </section>
          <PlaybackControls clip={clip} playback={playback} />
        </div>
        <aside className={styles.details} aria-label="Animation settings">
          <label className={styles.field}>
            <span>Animation clip</span>
            <select value={clip.id} onChange={(event) => chooseClip(event.currentTarget.value)}>
              {animationGroups.map(({ label, clips }) => (
                <optgroup key={label} label={label}>
                  {clips.map(({ id, label: name }) => <option key={id} value={id}>{name}</option>)}
                </optgroup>
              ))}
            </select>
          </label>
          <div className={styles.clipFacts}>
            <span>{playbackLabel[clip.playback]}</span>
            <span>{(clip.frames / FPS).toFixed(2)} s</span>
          </div>
          <label className={styles.field}>
            <span>Facing</span>
            <select value={direction} onChange={(event) => setDirection(Number(event.currentTarget.value))}>
              {directionLabel.map((label, index) => <option key={label} value={index}>{label}</option>)}
            </select>
          </label>
          <label className={styles.effectToggle}>
            <input type="checkbox" checked={effectsVisible} disabled={!effect} onChange={(event) => setEffectsVisible(event.currentTarget.checked)} />
            <span>Show spell effects</span>
          </label>
          {clip.effects.length > 1 && (
            <label className={styles.field}>
              <span>Spell effect</span>
              <select value={effect} onChange={(event) => setEffectChoice(event.currentTarget.value as EffectId)}>
                {clip.effects.map((id) => <option key={id} value={id}>{readableLabel(id)}</option>)}
              </select>
            </label>
          )}
          {clip.cues.length > 0 && (
            <section className={styles.cues} aria-labelledby="animation-cues">
              <h2 id="animation-cues">Timeline cues</h2>
              <ol>
                {clip.cues.map(({ frame, name }) => (
                  <li key={`${name}:${frame}`}>
                    <button type="button" onClick={() => playback.seek(frame)} aria-current={playback.frame === frame ? 'true' : undefined}>
                      <span>{readableLabel(name)}</span><span>Frame {frame}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </aside>
      </div>
    </main>
  );
}
