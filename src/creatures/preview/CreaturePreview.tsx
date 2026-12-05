import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimationTabs } from '../../animations-preview/AnimationTabs';
import { PlaybackControls } from '../../animations-preview/PlaybackControls';
import { usePreviewStage } from '../../animations-preview/useAnimationStage';
import { useClipPlayback, usePreviewClock } from '../../animations-preview/useClipPlayback';
import styles from '../../animations-preview/preview.module.css';
import { appearanceKey, type MukaebAppearance } from '../../character/appearance';
import { creatureClip, creatureSpecies, speciesCatalog, type SpeciesId } from '../catalog';
import { sampleEncounter, type StageFrame } from '../encounterModel';
import { encounters } from '../encounters';
import { FPS } from '../model';
import { viewNames, type View } from './stage';
import creatureStyles from './creaturePreview.module.css';

const loadView = {
  sprites: () => import('./spriteStage'),
  mesh: () => import('./meshStage'),
};

function humanLabel(name: string) {
  return name[0].toUpperCase() + name.slice(1).replaceAll('-', ' ');
}

export function CreaturePreview({ appearance, saved }: { appearance: MukaebAppearance; saved: boolean }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [mode, setMode] = useState<'solo' | 'encounter'>('solo');
  const [speciesId, setSpeciesId] = useState<SpeciesId>('salt-skitter');
  const [clipId, setClipId] = useState('idle');
  const [encounterId, setEncounterId] = useState(encounters[0].id);
  const [direction, setDirection] = useState(1);
  const [view, setView] = useState<View>('sprites');
  const species = speciesCatalog[speciesId];
  const clip = creatureClip(speciesId, clipId);
  const encounter = encounters.find(({ id }) => id === encounterId) ?? encounters[0];
  const timeline = mode === 'solo' ? clip : encounter;
  const playback = useClipPlayback(timeline);
  const frame = useMemo<StageFrame>(() => {
    if (mode === 'encounter') return sampleEncounter(encounter, playback.frame, direction);
    return {
      actors: [{ id: 'solo', species: speciesId, clip: clipId, frame: playback.frame, position: [0, 0, 0], direction: 0 }],
      props: [], effects: [], direction,
      view: { width: species.worldHeight, height: species.worldHeight, targetY: species.targetY },
    };
  }, [mode, encounter, playback.frame, direction, speciesId, clipId, species]);
  const stage = usePreviewStage(view, appearance, frame, loadView);
  usePreviewClock(timeline, playback, stage.ready);
  useEffect(() => { heading.current?.focus(); }, []);
  const hasTraveler = mode === 'encounter' && encounter.tracks.some((actor) => actor.species === 'traveler');
  const caption = mode === 'solo' ? species.label : encounter.description;

  function chooseMode(next: typeof mode) {
    if (mode === next) return;
    playback.reset();
    setMode(next);
  }

  return (
    <main className={styles.shell}>
      <header className={styles.header}>
        <a className={styles.back} href="#/">← Title menu</a>
        <div className={styles.heading}>
          <h1 ref={heading} tabIndex={-1}>Creature Animation Preview</h1>
          <p>Windscar Basin</p>
        </div>
        <div className={styles.viewToggle} role="group" aria-label="Animation view">
          <button type="button" onClick={() => setView('sprites')} aria-pressed={view === 'sprites'}>2.5D</button>
          <button type="button" onClick={() => setView('mesh')} aria-pressed={view === 'mesh'}>3D</button>
        </div>
      </header>
      <AnimationTabs active="creatures" />
      <div className={styles.workspace}>
        <div className={styles.monitor}>
          <section className={`${styles.stage} ${creatureStyles.stage}`} aria-label="Creature animation stage" aria-busy={stage.status === 'loading'}
            data-graphics={stage.status} data-selection={timeline.id} data-appearance-key={hasTraveler ? appearanceKey(appearance) : undefined}>
            <div className={styles.stageHost} ref={stage.host} aria-hidden="true" />
            {stage.status === 'loading' && <div className={styles.status} role="status">Loading {view === 'sprites' ? '2.5D' : '3D'} view…</div>}
            {stage.status === 'unavailable' && (
              <div className={styles.status}>
                <p role="status">The creature preview needs WebGL 2 and compatible graphics.</p>
                <button type="button" className={styles.button} onClick={stage.retry}>Retry view</button>
              </div>
            )}
          </section>
          <PlaybackControls clip={timeline} playback={playback} />
        </div>
        <aside className={styles.details} aria-label="Creature animation settings">
          <div className={`${styles.viewToggle} ${creatureStyles.modes}`} role="group" aria-label="Preview mode">
            <button type="button" onClick={() => chooseMode('solo')} aria-pressed={mode === 'solo'}>Solo</button>
            <button type="button" onClick={() => chooseMode('encounter')} aria-pressed={mode === 'encounter'}>Encounters</button>
          </div>
          {mode === 'solo' ? (
            <>
              <label className={styles.field}>
                <span>Creature</span>
                <select value={speciesId} onChange={(event) => {
                  setSpeciesId(event.currentTarget.value as SpeciesId);
                  setClipId('idle');
                  playback.reset();
                }}>
                  {creatureSpecies.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                </select>
              </label>
              <label className={styles.field}>
                <span>Animation clip</span>
                <select value={clipId} onChange={(event) => { setClipId(event.currentTarget.value); playback.reset(); }}>
                  {species.clips.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
                </select>
              </label>
            </>
          ) : (
            <label className={styles.field}>
              <span>Encounter</span>
              <select value={encounterId} onChange={(event) => { setEncounterId(event.currentTarget.value); playback.reset(); }}>
                {encounters.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
              </select>
            </label>
          )}
          <div className={styles.clipFacts}><span>{timeline.playback === 'loop' ? 'Loop' : timeline.playback === 'hold' ? 'Hold' : 'One shot'}</span><span>{(timeline.frames / FPS).toFixed(2)} s</span></div>
          <label className={styles.field}>
            <span>Facing</span>
            <select value={direction} onChange={(event) => setDirection(Number(event.currentTarget.value))}>
              {viewNames.map((label, index) => <option key={label} value={index}>{label}</option>)}
            </select>
          </label>
          {mode === 'encounter' && <p className={creatureStyles.caption}>{caption}{hasTraveler && <small>{saved ? 'Saved Mukaeb' : 'Original wizard'}</small>}</p>}
          {timeline.cues.length > 0 && (
            <section className={styles.cues} aria-labelledby="creature-cues">
              <h2 id="creature-cues">Timeline cues</h2>
              <ol>
                {timeline.cues.map(({ frame, name }) => (
                  <li key={`${name}:${frame}`}>
                    <button type="button" onClick={() => playback.seek(frame)} aria-current={playback.frame === frame ? 'true' : undefined}>
                      <span>{humanLabel(name)}</span><span>Frame {frame}</span>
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
