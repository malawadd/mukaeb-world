import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { AnimationTabs } from '../../animations-preview/AnimationTabs';
import { lastPreviewFrame, useClipPlayback, usePreviewClock } from '../../animations-preview/useClipPlayback';
import { appearanceKey, type MukaebAppearance } from '../../character/appearance';
import { useGraphicsTier } from '../../graphics/quality';
import ui from '../../workshop/workshop.module.css';
import { partners, type Partner } from './partners';
import { activeStep, limit, moveIds, moves, presets, sequence, type MoveId, type QueuedMove } from './sequence';
import { createArena } from './stage';
import styles from './combos.module.css';

const shortcut = (index: number) => (index + 1) % 10;

export default function ComboStudio({ appearance }: { appearance: MukaebAppearance }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const arena = useRef<ReturnType<typeof createArena> | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [partner, setPartner] = useState<Partner>(partners[2]);
  const [overhead, setOverhead] = useState(false);
  const [effects, setEffects] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [built, setBuilt] = useState<MoveId[]>(presets[0].chain);
  const [live, setLive] = useState(false);
  const [queued, setQueued] = useState<QueuedMove[]>([]);
  const chain = live ? queued : built;
  const track = useMemo(() => sequence(chain, live), [chain, live]);
  const last = chain.length ? lastPreviewFrame(track) : 0;
  const preset = presets.find(item => item.chain.join() === built.join());
  const tier = useGraphicsTier();
  const playback = useClipPlayback(track);
  const ready = status === 'ready';
  const playing = playback.playing && chain.length > 0;
  const time = usePreviewClock(track, playback, ready && chain.length > 0, speed, tier === 'high');
  const step = activeStep(track, time);
  const fresh = live && (!queued.length || time >= track.frames);
  const full = !fresh && chain.length >= limit;

  useEffect(() => { heading.current?.focus(); }, []);
  useLayoutEffect(() => {
    const fail = () => setStatus('unavailable');
    try {
      arena.current = createArena(host.current!, appearance, tier === 'low', fail);
      setStatus('ready');
    } catch (error) {
      console.error(error);
      fail();
    }
    return () => { arena.current?.destroy(); arena.current = null; };
  }, [appearance, tier, attempt]);

  useLayoutEffect(() => { arena.current?.reset(overhead); }, [overhead, tier, appearance, attempt]);
  useLayoutEffect(() => { arena.current?.show(track, partner); }, [track, partner, tier, appearance, attempt]);
  useLayoutEffect(() => {
    arena.current?.sample(time, effects);
  }, [time, track, partner, effects, tier, appearance, attempt]);

  function edit(next: MoveId[]) {
    setBuilt(next);
    playback.reset();
    if (!next.length) playback.setPlaying(false);
  }
  function chooseMode(next: boolean) {
    if (next === live) return;
    setLive(next);
    setQueued([]);
    playback.seek(0);
  }
  function add(id: MoveId) {
    if (full) return;
    if (live) {
      if (fresh) playback.reset();
      setQueued(fresh ? [{ id, at: 0 }] : [...queued, { id, at: Math.ceil(time) }]);
      playback.setPlaying(true);
    } else {
      const next = [...built, id];
      setBuilt(next);
      const start = track.steps.at(-1)?.end ?? 0;
      if (!playing) playback.seek(start + moves[id].hits[0], sequence(next, false));
    }
  }
  const press = useEffectEvent((event: KeyboardEvent) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.repeat || !/^\d$/.test(event.key)) return;
    if (event.target instanceof HTMLSelectElement || event.target instanceof HTMLInputElement) return;
    event.preventDefault();
    add(moveIds[(Number(event.key) + 9) % 10]);
  });
  useEffect(() => {
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, []);

  return <main className={ui.shell}>
    <div className={ui.mast}>
      <a href="#/">← Title menu</a>
      <AnimationTabs active="combos" />
    </div>
    <header className={ui.header}>
      <h1 ref={heading} tabIndex={-1}>Combo Studio</h1>
      <div className={ui.switch} role="group" aria-label="Preview view">
        <button type="button" aria-pressed={!overhead} onClick={() => setOverhead(false)}>3D</button>
        <button type="button" aria-pressed={overhead} onClick={() => setOverhead(true)}>2.5D</button>
      </div>
    </header>
    <div className={`${ui.workspace} ${styles.workspace}`}>
      <div className={`${ui.monitor} ${styles.monitor}`}>
        <section className={ui.stage} data-graphics={status} data-partner={partner.id} data-move={step?.id}
          data-appearance-key={appearanceKey(appearance)} aria-label="Combo stage">
          <div className={ui.host} ref={host} aria-hidden="true" />
          <div className={ui.caption}>
            <h2>{step?.move.label ?? 'Ready'}</h2>
            <span>Mukaeb vs. {partner.name}</span>
          </div>
          <label className={styles.effects}><input type="checkbox" checked={effects}
            onChange={event => setEffects(event.target.checked)} />Effects</label>
          <div className={ui.camera} role="group" aria-label="Camera controls">
            <button type="button" data-orbit aria-label="Rotate left" onClick={() => arena.current?.rotate(-1)}>⟲</button>
            <button type="button" data-orbit aria-label="Rotate right" onClick={() => arena.current?.rotate(1)}>⟳</button>
            <button type="button" onClick={() => arena.current?.reset()}>Reset view</button>
          </div>
          {!ready && <div className={ui.status} role="status">{status === 'loading' ? 'Preparing arena…' : <>
            <p>The preview needs WebGL 2.</p>
            <button type="button" onClick={() => setAttempt(a => a + 1)}>Retry view</button>
          </>}</div>}
        </section>
        <div className={styles.sequence}>
          <div className={styles.row}>
            {live ? <h2>Live queue</h2> : <select aria-label="Combo preset" value={preset?.name ?? ''}
              onChange={event => edit(presets.find(p => p.name === event.target.value)!.chain)}>
              {!preset && <option value="" disabled>Custom combo</option>}
              {presets.map(item => <option key={item.name}>{item.name}</option>)}
            </select>}
            <span>{chain.length} / {limit}</span>
            <button type="button" disabled={!chain.length} onClick={() => {
              if (live) { setQueued([]); playback.seek(0); } else edit([]);
            }}>Clear</button>
          </div>
          <ol className={styles.chain} aria-label="Combo sequence">
            {track.steps.map(({ id, index, move, start }) => <li key={index} data-type={move.clip ? 'sword' : 'hands'}
              aria-current={step?.index === index ? 'step' : undefined}>
              <button type="button" onClick={() => playback.seek(start + move.hits[0])}
                aria-label={`Preview step ${index + 1} ${move.label}`}>{move.label}</button>
              {!live && <button type="button" aria-label={`Remove step ${index + 1}`}
                onClick={() => edit(built.filter((_, i) => i !== index))}>×</button>}
            </li>)}
            {!chain.length && <li>{live ? 'Tap a move or press a number key to begin.' : 'Pick a move to start a combo.'}</li>}
          </ol>
        </div>
        <div className={ui.timeline}>
          <button type="button" className={ui.play} disabled={!ready || !chain.length} aria-label={playing ? 'Pause' : 'Play'}
            onClick={playback.toggle}><span aria-hidden="true" className={playing ? ui.pauseMark : ui.playMark} /></button>
          <button type="button" className={ui.restart} aria-label="Restart" onClick={playback.reset}>↺</button>
          <input type="range" aria-label="Playhead" min={0} max={last} value={playback.frame}
            disabled={!chain.length} onChange={event => playback.seek(event.target.valueAsNumber)} />
          <output aria-label="Current frame">{playback.frame} <span>/ {last}</span></output>
          <select aria-label="Playback speed" value={speed} onChange={event => setSpeed(Number(event.target.value))}>
            {[.25, .5, 1, 1.5, 2].map(value => <option key={value} value={value}>{value}×</option>)}
          </select>
        </div>
      </div>
      <aside className={`${ui.collection} ${styles.panel}`} aria-label="Combo settings">
        <header><h2>Sparring partner</h2><span>{partner.kind}</span></header>
        <div className={styles.roster} role="group" aria-label="Sparring partner">
          {partners.map((target, i) => <button key={target.id} type="button" aria-pressed={target === partner}
            title={target.kind} onClick={() => setPartner(target)}>
            <span style={{ backgroundPosition: `${i % 4 * 100 / 3}% ${Math.floor(i / 4) * 100}%` }} />
            {target.name}
          </button>)}
        </div>
        <header>
          <h2>Moves</h2>
          <div className={ui.switch} role="group" aria-label="Combo mode">
            <button type="button" aria-pressed={!live} onClick={() => chooseMode(false)}>Build</button>
            <button type="button" aria-pressed={live} onClick={() => chooseMode(true)}>Live</button>
          </div>
        </header>
        <div className={styles.moves}>
          {['Sword', 'Gloves'].map((group, column) => <section key={group} aria-label={group}>
            <h3>{group}</h3>
            {moveIds.slice(column * 5, column * 5 + 5).map((id, i) => <button key={id} type="button" disabled={full}
              aria-label={moves[id].label} data-active={id === step?.id} onClick={() => add(id)}>
              <kbd>{shortcut(i + column * 5)}</kbd>{moves[id].label}
            </button>)}
          </section>)}
        </div>
        <p>{full ? live ? 'Queue full. Play the next chain after this one.' : 'Combo full. Remove a step to add another move.' : live ?
          'Tap moves to chain them live. Each key queues the next move.' :
          'Add moves in order. Select a step to see its contact frame.'}</p>
      </aside>
    </div>
  </main>;
}
