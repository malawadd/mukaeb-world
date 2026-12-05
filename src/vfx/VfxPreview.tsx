import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimationTabs } from '../animations-preview/AnimationTabs';
import { PlaybackControls } from '../animations-preview/PlaybackControls';
import { usePreviewStage } from '../animations-preview/useAnimationStage';
import { useClipPlayback, usePreviewClock } from '../animations-preview/useClipPlayback';
import styles from '../animations-preview/preview.module.css';
import { appearanceKey, type MukaebAppearance } from '../character/appearance';
import { viewNames, type View } from '../creatures/preview/stage';
import { getStudy, vfxGroups } from './catalog';
import { measureStudy } from './framing';
import { phases, type Phase } from './model';
import { createStudySampler, studyStage } from './sampler';
import vfx from './vfxPreview.module.css';

const views = {
  sprites: () => import('../creatures/preview/spriteStage'),
  mesh: () => import('../creatures/preview/meshStage'),
};
const phaseNames = { all: 'All phases', tell: 'Warning', cast: 'Cast', travel: 'Travel', impact: 'Contact', aftermath: 'Aftermath' };
const statusLabels = { playable: 'Playable reference', library: 'Animation study', adventure: 'Adventure study' };

export function VfxPreview({ appearance, saved }: { appearance: MukaebAppearance; saved: boolean }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [studyId, setStudy] = useState('ember-bolt');
  const [variantId, setVariant] = useState('');
  const [phase, setPhase] = useState<Phase | 'all'>('all');
  const [view, setView] = useState<View>('sprites');
  const [direction, setDirection] = useState(1);
  const [onlyEffects, setOnlyEffects] = useState(false);
  const [warning, setWarning] = useState(false);
  const [surface, setSurface] = useState<'sand' | 'cistern'>('sand');
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  const study = getStudy(studyId);
  const variant = study.variants.find(({ id }) => id === variantId) ?? study.variants[0];
  const sampler = useMemo(() => createStudySampler(study, variant), [study, variant]);
  const fit = useMemo(() => measureStudy(sampler, true, true), [sampler]);
  const playback = useClipPlayback(sampler.timeline);
  const warningFx = useMemo(() => {
    if (!warning || phase !== 'all' && phase !== 'tell') return;
    const enemy = getStudy('shardback-charge');
    const secondary = createStudySampler(enemy, enemy.variants[0]);
    try {
      const warningCue = secondary.timeline.cues.find(({ phase }) => phase === 'tell');
      return secondary.sample((warningCue?.frame ?? 0) + 3, reduced, 'tell');
    } finally {
      secondary.destroy();
    }
  }, [warning, phase, reduced]);
  const frame = useMemo(() => studyStage(sampler, fit, playback.frame, direction, { reduced, onlyEffects, phase, warning: warningFx }),
    [sampler, fit, playback.frame, direction, reduced, onlyEffects, phase, warningFx]);
  const stage = usePreviewStage(view, appearance, frame, views);
  usePreviewClock(sampler.timeline, playback, stage.ready);
  useEffect(() => () => sampler.destroy(), [sampler]);
  useEffect(() => {
    heading.current?.focus();
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const change = () => setReduced(media.matches);
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);

  return (
    <main className={styles.shell}>
      <header className={styles.header}>
        <a className={styles.back} href="#/">← Title menu</a>
        <div className={styles.heading}>
          <h1 ref={heading} tabIndex={-1}>VFX Preview</h1>
          <p>{saved ? 'Saved Mukaeb' : 'Original wizard'}</p>
        </div>
        <div className={styles.viewToggle} role="group" aria-label="Animation view">
          <button type="button" onClick={() => setView('sprites')} aria-pressed={view === 'sprites'}>2.5D</button>
          <button type="button" onClick={() => setView('mesh')} aria-pressed={view === 'mesh'}>3D</button>
        </div>
      </header>
      <AnimationTabs active="vfx" />
      <div className={styles.workspace}>
        <div className={styles.monitor}>
          <section className={`${styles.stage} ${vfx[surface]}`} aria-label="VFX animation stage"
            data-graphics={stage.status} data-study={study.id} data-variant={variant.id} data-appearance-key={appearanceKey(appearance)}
            aria-busy={stage.status === 'loading'}>
            <div className={styles.stageHost} ref={stage.host} aria-hidden="true" />
            {stage.status === 'loading' && <div className={styles.status} role="status">Loading {view === 'sprites' ? '2.5D' : '3D'} view…</div>}
            {stage.status === 'unavailable' && <div className={styles.status}>
              <p role="status">The preview needs WebGL 2 and compatible graphics.</p>
              <button type="button" className={styles.button} onClick={stage.retry}>Retry view</button>
            </div>}
          </section>
          <PlaybackControls clip={sampler.timeline} playback={playback} />
        </div>
        <aside className={styles.details} aria-label="VFX preview settings">
          <label className={styles.field}><span>Effect study</span>
            <select value={study.id} onChange={(event) => {
              setStudy(event.currentTarget.value);
              setVariant('');
              setPhase('all');
              playback.reset();
            }}>
              {vfxGroups.map((group) => <optgroup key={group.id} label={group.label}>
                {group.studies.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
              </optgroup>)}
            </select>
          </label>
          <div className={styles.clipFacts}><span>{statusLabels[study.status]}</span></div>
          <label className={styles.field}><span>Outcome</span>
            <select value={variant.id} onChange={(event) => { setVariant(event.currentTarget.value); playback.reset(); }}>
              {study.variants.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
          <div className={vfx.options}>
            <label className={styles.field}><span>Phase</span>
              <select value={phase} onChange={(event) => setPhase(event.currentTarget.value as typeof phase)}>
                {(['all', ...phases] as const).map((name) => <option key={name} value={name}>{phaseNames[name]}</option>)}
              </select>
            </label>
            <label className={styles.field}><span>Facing</span>
              <select value={direction} onChange={(event) => setDirection(Number(event.currentTarget.value))}>
                {viewNames.map((label, index) => <option key={label} value={index}>{label}</option>)}
              </select>
            </label>
          </div>
          <label className={styles.field}><span>Backdrop</span>
            <select value={surface} onChange={(event) => setSurface(event.currentTarget.value === 'sand' ? 'sand' : 'cistern')}>
              <option value="sand">Bright sand</option><option value="cistern">Dark cistern</option>
            </select>
          </label>
          <div className={vfx.flags}>
            <label><input type="checkbox" checked={onlyEffects} onChange={(event) => setOnlyEffects(event.currentTarget.checked)} /> Effects only</label>
            <label><input type="checkbox" checked={reduced} onChange={(event) => setReduced(event.currentTarget.checked)} /> Reduced effects</label>
            <label><input type="checkbox" checked={warning} onChange={(event) => setWarning(event.currentTarget.checked)} /> Enemy warning overlay</label>
          </div>
          {sampler.timeline.cues.length > 0 && (
            <section className={styles.cues} aria-labelledby="vfx-cues">
              <h2 id="vfx-cues">Timeline cues</h2>
              <ol>{sampler.timeline.cues.map(({ frame, name, phase }) => (
                <li key={`${frame}:${name}:${phase}`}><button type="button" onClick={() => playback.seek(frame)} aria-current={playback.frame === frame ? 'true' : undefined}>
                  <span>{name}</span><span>Frame {frame}</span>
                </button></li>
              ))}</ol>
            </section>
          )}
        </aside>
      </div>
    </main>
  );
}
