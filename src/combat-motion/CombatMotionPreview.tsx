import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimationTabs } from '../animations-preview/AnimationTabs';
import { useClipPlayback, usePreviewClock } from '../animations-preview/useClipPlayback';
import styles from '../animations-preview/preview.module.css';
import type { MukaebAppearance } from '../character/appearance';
import type { View } from '../creatures/preview/stage';
import type { SpellId } from '../free-roam/sim/spells/types';
import { getStudy } from '../vfx/catalog';
import { CombatCompare, dadFights } from './CombatCompare';
import { DisplayControls, FacingControl, GapControl } from './CombatControls';
import { CombatStage } from './CombatStage';
import { CombatTransport } from './CombatTransport';
import { ElasticTrial } from './ElasticTrial';
import { actorGap } from './contacts';
import { combatMotions, getCombatMotion } from './motions';
import { combatStyles, motionProfiles, type CombatStyle } from './poses';
import { createSceneSampler } from './sceneSampler';
import { combatScenes } from './scenes';
import { createSoloSampler, spellChoices } from './soloSampler';
import motionStyles from './combatMotion.module.css';

type Mode = 'scene' | 'solo' | 'compare' | 'trial';
const modes = [['scene', 'Encounters'], ['solo', 'Solo'], ['compare', 'Compare'], ['trial', 'Elastic Trial']] as const;
const groups = [...new Set(combatMotions.map(({ group }) => group))];
const labelCue = (name: string) => name[0].toUpperCase() + name.slice(1).replaceAll('-', ' ');

export function CombatMotionPreview({ appearance, saved }: { appearance: MukaebAppearance; saved: boolean }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const [mode, setMode] = useState<Mode>('scene');
  const [sceneId, setSceneId] = useState('dad-spacing');
  const [fightId, setFightId] = useState('dad-spacing');
  const [compareGap, setCompareGap] = useState(2.55);
  const [motionId, setMotionId] = useState('sword-slash-out');
  const [style, setStyle] = useState<CombatStyle>('elastic');
  const [gap, setGap] = useState(2.55);
  const [view, setView] = useState<View>('sprites');
  const [singleReady, setSingleReady] = useState(false);
  const [compareReady, setCompareReady] = useState(false);
  const [direction, setDirection] = useState(2);
  const [spell, setSpell] = useState<SpellId | ''>('');
  const [variant, setVariant] = useState('');
  const [speed, setSpeed] = useState(1);
  const [effects, showEffects] = useState(true);
  const [overlay, showOverlay] = useState(false);
  const [reduced, setReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const compare = mode === 'compare';
  const scene = combatScenes.find(({ id }) => id === sceneId) ?? combatScenes[0];
  const fight = dadFights.find(({ id }) => id === fightId) ?? dadFights[0];
  const motion = getCombatMotion(motionId) ?? combatMotions[0];
  const choices = mode === 'solo' ? spellChoices(motion.id) : [];
  const study = spell && choices.some(({ id }) => id === spell) ? getStudy(spell) : undefined;
  const outcome = study?.variants.find(({ id }) => id === variant) ?? study?.variants[0];
  const sampler = useMemo(() => {
    if (mode === 'scene') return createSceneSampler(scene, style, gap);
    if (mode === 'solo') return createSoloSampler(motion, style, spell, variant);
  }, [mode, scene, style, gap, motion, spell, variant]);
  const timeline = sampler?.timeline ?? fight;
  const playback = useClipPlayback(timeline);
  const time = usePreviewClock(timeline, playback, mode !== 'trial' && (compare ? compareReady : singleReady), speed, view === 'mesh');
  const canOverlay = mode === 'scene' && Boolean(scene.strikes.length || scene.casts?.length);
  const showContact = canOverlay && overlay;
  const frame = useMemo(() => sampler?.sample(time, direction, { effects, overlay: showContact, reduced }),
    [sampler, time, direction, effects, showContact, reduced]);
  const contact = sampler?.stateAt(playback.frame);
  const duel = mode === 'scene' && Boolean(scene.gap);
  const profile = motionProfiles[style];
  const separation = duel && frame ? actorGap(frame.actors, scene.gap?.target) : undefined;

  useEffect(() => () => sampler?.destroy(), [sampler]);
  useEffect(() => {
    heading.current?.focus();
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const change = () => setReduced(media.matches);
    media.addEventListener('change', change);
    return () => media.removeEventListener('change', change);
  }, []);

  function chooseMode(next: Mode) {
    if (mode === next) return;
    if (mode === 'scene' && next === 'compare' && dadFights.some(({ id }) => id === scene.id)) {
      setFightId(scene.id);
      setCompareGap(gap);
    } else if (mode === 'compare' && next === 'scene' && fight.id === scene.id) {
      setGap(compareGap);
    } else {
      playback.reset();
    }
    setMode(next);
  }

  function chooseView(next: View) {
    if (view === next) return;
    if (compare) setCompareReady(false);
    else setSingleReady(false);
    setView(next);
  }

  return (
    <main className={styles.shell}>
      <header className={styles.header}>
        <a className={styles.back} href="#/">← Title menu</a>
        <div className={styles.heading}>
          <h1 ref={heading} tabIndex={-1}>Combat Motion</h1>
          <p>{saved ? 'Saved Mukaeb' : 'Original wizard'}</p>
        </div>
        <div className={styles.viewToggle} role="group" aria-label="Animation view">
          <button type="button" onClick={() => chooseView('sprites')} aria-pressed={view === 'sprites'}>2.5D</button>
          <button type="button" onClick={() => chooseView('mesh')} aria-pressed={view === 'mesh'}>3D</button>
        </div>
      </header>
      <AnimationTabs active="combat" />
      <div className={motionStyles.modeBar}>
        <div className={`${styles.viewToggle} ${motionStyles.mode}`} role="group" aria-label="Preview mode">
          {modes.map(([id, label]) => <button type="button" key={id} onClick={() => chooseMode(id)} aria-pressed={mode === id}>{label}</button>)}
        </div>
      </div>
      {mode === 'trial' ? <ElasticTrial appearance={appearance} view={view} reduced={reduced} /> : compare ? <CombatCompare key={view} scene={fight} gap={compareGap} setGap={setCompareGap}
        chooseFight={(id) => { setFightId(id); playback.reset(); }} direction={direction} setDirection={setDirection}
        appearance={appearance} view={view} playback={playback} time={time} speed={speed} setSpeed={setSpeed}
        display={{ effects, overlay, reduced }} showEffects={showEffects} showOverlay={showOverlay} onReady={setCompareReady}
      /> : frame && <div className={styles.workspace}>
        <div className={styles.monitor}>
          <CombatStage appearance={appearance} view={view} frame={frame} label="Combat motion stage" selection={timeline.id}
            style={style} time={playback.frame} outcome={contact?.outcome} onReady={setSingleReady}
            className={sceneId === 'warden-sweep' && mode === 'scene' ? motionStyles.cistern : motionStyles.court} />
          <CombatTransport timeline={timeline} playback={playback} speed={speed} setSpeed={setSpeed} separation={separation}
            outcome={contact?.outcome} showContact={showContact} />
        </div>
        <aside className={`${styles.details} ${motionStyles.settings}`} aria-label="Combat motion settings">
          {mode === 'scene' ? <>
            <label className={styles.field}><span>Encounter</span>
              <select value={scene.id} onChange={(event) => {
                const next = combatScenes.find(({ id }) => id === event.currentTarget.value)!;
                setSceneId(next.id);
                setGap(next.gap?.initial ?? profile.gap);
                playback.reset();
              }}>{combatScenes.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}</select>
            </label>
            <p className={motionStyles.description}>{scene.description}</p>
          </> : <label className={styles.field}><span>Motion study</span>
            <select value={motion.id} onChange={(event) => {
              const id = event.currentTarget.value;
              setMotionId(id);
              setSpell(spellChoices(id)[0]?.id ?? '');
              setVariant('');
              playback.reset();
            }}>{groups.map((group) => <optgroup key={group} label={group}>
              {combatMotions.filter((item) => item.group === group).map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </optgroup>)}</select>
          </label>}
          {choices.length > 0 && <label className={styles.field}><span>Spell treatment</span>
            <select value={spell} onChange={(event) => { setSpell(event.currentTarget.value as SpellId | ''); setVariant(''); playback.reset(); }}>
              <option value="">Gesture study</option>
              {choices.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>}
          {study && outcome && <label className={styles.field}><span>Spell outcome</span>
            <select value={outcome.id} onChange={(event) => { setVariant(event.currentTarget.value); playback.reset(); }}>
              {study.variants.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>}
          <div className={motionStyles.row}>
            <label className={styles.field}><span>Reach style</span>
              <select value={style} onChange={(event) => setStyle(event.currentTarget.value as CombatStyle)}>
                {combatStyles.map((name) => <option key={name} value={name}>{motionProfiles[name].label}</option>)}
              </select>
            </label>
            <FacingControl direction={direction} setDirection={setDirection} />
          </div>
          {duel && <div className={motionStyles.gap}>
            <GapControl gap={gap} setGap={setGap} />
            <button type="button" className={motionStyles.suggested} onClick={() => setGap(profile.gap)}>Use {profile.label} gap ({profile.gap.toFixed(2)})</button>
          </div>}
          <DisplayControls effects={effects} showEffects={showEffects} overlay={overlay} showOverlay={showOverlay} canOverlay={canOverlay} />
          <section className={styles.cues} aria-labelledby="combat-cues">
            <h2 id="combat-cues">Timeline cues</h2>
            <ol>{timeline.cues.map(({ frame: at, name }) => <li key={`${name}:${at}`}>
              <button type="button" onClick={() => playback.seek(at)} aria-current={playback.frame === at ? 'true' : undefined}>
                <span>{labelCue(name)}</span><span>Frame {at}</span>
              </button>
            </li>)}</ol>
          </section>
        </aside>
      </div>}
    </main>
  );
}
