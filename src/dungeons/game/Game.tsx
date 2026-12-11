import { useEffect, useEffectEvent, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { MukaebAppearance } from '../../character/appearance';
import { createQualityMonitor, useGraphicsTier } from '../../graphics/quality';
import { hands } from '../../workshop/catalog';
import type { Boss, GearId } from '../catalog';
import { createControls } from './controls';
import { Pad } from './Pad';
import { bossMax, hpMax, type GameState } from './model';
import { advance, checkpoint, openStage, startPlay, type Play } from '../depths/session';
import { Chart } from '../depths/Chart';
import { createAmbience } from '../depths/ambience';
import { prompt } from '../depths/journey';
import depths from '../depths/depths.module.css';
import { conditions, ready } from './trial';
import ui from './game.module.css';

type Props = {
  boss: Boss;
  arena: boolean;
  preview: boolean;
  gear: GearId;
  appearance: MukaebAppearance;
  onExit(): void;
  onWin(): void;
};

function snapshot({ state: s, trip }: Play, started: boolean) {
  const zones = s.pattern?.zones;
  const upcoming = s.pattern?.age ?? 0;
  const next = zones?.find(z => z.delay + z.duration >= upcoming);
  const warning = next && s.id === 'sun' ? next.inner > 0 ? 'Eclipse · move in' : 'Eclipse · move out' : s.pattern?.name;
  return {
    mode: s.mode, hp: s.hp, bossHp: s.bossHp, charge: s.charge, started,
    cooldown: s.cooldown, seals: s.marks.filter(m => m.value === 1).length,
    prompt: trip ? prompt(trip) : s.mode === 'trial' ? ready(s) ? 'Step into the central gate' : conditions[s.id] :
      !started ? bossIntro(s) : warning,
    trialTime: ready(s) ? 0 : Math.ceil(s.trialTime),
    move: s.move?.label, streak: s.streak, toast: s.toastTime > 0 ? s.toast : '',
    fallen: s.mode === 'lost' && s.resultTime >= .82,
  };
}

function bossIntro(s: GameState) {
  return {
    gloves: 'Watch for the rush and the flurry that follows',
    gauntlets: 'Dash through the ripples',
    cannon: 'Move clear of falling stars',
    frost: 'Slip between the crossing ice lanes',
    bloom: 'Dash to escape the roots',
    sun: 'Switch between the center and the rim',
    magnet: 'Move against the magnetic tide',
  }[s.id];
}

export default function Game(props: Props) {
  return <Round key={props.boss.id + props.arena + props.gear} {...props} />;
}

function Round({ boss, gear, arena, preview, appearance, onExit, onWin }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const world = useRef<Play | null>(null);
  if (!world.current) world.current = startPlay(boss.id, gear, arena, preview);
  const [hud, setHud] = useState(() => snapshot(world.current!, false));
  const [overhead, setOverhead] = useState(false);
  const [paused, setPaused] = useState(false);
  const [sound, setSound] = useState(true);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [chart, setChart] = useState(true);
  const music = useRef<ReturnType<typeof createAmbience> | undefined>(undefined);
  const controls = useMemo(createControls, []);
  const tier = useGraphicsTier();
  const active = !error && !paused && !hud.fallen && hud.mode !== 'won';
  const label = hands.find(h => h.id === gear)!;
  const toggle = () => {
    if (!error && hud.mode !== 'won' && hud.mode !== 'lost') setPaused(value => !value);
  };
  const pauseKey = useEffectEvent(toggle);
  const win = useEffectEvent(onWin);
  const options = useEffectEvent(() => ({ overhead, paused }));

  useEffect(() => () => controls.dispose(), [controls]);
  useEffect(() => controls.listen(active, () => pauseKey()), [active, controls]);
  useEffect(() => {
    if (preview) return;
    const room = createAmbience(boss.id);
    music.current = room;
    const start = () => room.start();
    window.addEventListener('keydown', start, { once: true });
    window.addEventListener('pointerdown', start, { once: true });
    return () => {
      window.removeEventListener('keydown', start);
      window.removeEventListener('pointerdown', start);
      room.dispose();
    };
  }, [boss.id, preview]);
  useEffect(() => music.current?.setSound(sound && !paused && !error), [sound, paused, error]);
  useLayoutEffect(() => {
    if (error) return;
    const monitor = createQualityMonitor();
    let stage: ReturnType<typeof openStage>;
    try {
      stage = openStage(host.current!, world.current!, appearance, tier === 'low', () => setError(true));
    } catch (e) {
      console.error(e);
      setError(true);
      return;
    }
    let request = 0, last = 0, lastHud = -100;
    function frame(t: number) {
      const { paused, overhead } = options();
      const play = world.current!;
      const elapsed = last ? Math.max(0, Math.min(.083, (t - last) / 1000)) : 0;
      last = t;
      if (document.hidden) {
        request = requestAnimationFrame(frame);
        return;
      }
      if (!paused) {
        advance(play, elapsed, controls, music.current);
        monitor(t);
      }
      if (!paused || t - lastHud >= 240) stage.render(play, overhead);
      if (paused) {
        if (t - lastHud >= 240) lastHud = t;
        request = requestAnimationFrame(frame);
        return;
      }
      if (t - lastHud >= 62) {
        setHud(snapshot(play, controls.started()));
        lastHud = t;
      }
      if (play.state.mode === 'won' && play.state.resultTime > 1.52) {
        win();
        return;
      }
      request = requestAnimationFrame(frame);
    }
    request = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(request); stage.destroy(); };
  }, [appearance, gear, boss.id, tier, attempt, error, controls]);

  function restart() {
    world.current = checkpoint(world.current!, arena);
    controls.reset(false);
    setHud(snapshot(world.current, false));
    setPaused(false);
  }

  const { trip, state } = world.current;
  const trial = trip ? !state.sanctum : hud.mode === 'trial' || hud.mode === 'lost' && hud.seals < 3;
  const location = trip?.route.sites[trip.room].name;
  const title = trial ? location ?? boss.dungeon : boss.name;
  const labelAbove = trial ? boss.dungeon : location ?? boss.title;
  const objective = trip && trial && trip.room > trip.unlocked;
  return <main className={ui.game + (trip ? ' ' + depths.game : '')} style={{ '--hue': boss.color } as CSSProperties}
    aria-label={boss.dungeon} data-dungeon={boss.id} data-stage={hud.mode} data-gear={gear}
    data-room={trip?.room} data-preview={preview} data-ritual={state.sanctum?.objective}>
    <div className={ui.stage} ref={host} aria-hidden="true" />
    <header className={ui.top}>
      <button type="button" onClick={onExit} aria-label="Leave dungeon">← Leave</button>
      <div className={ui.location}>
        <small>{preview ? trial ? 'Trial preview' : 'Fight preview' : labelAbove}</small>
        <h1>{title}</h1>
        {trial ? <div className={ui.pips} aria-label={hud.seals + ' of ' + state.marks.length + ' seals'}>
          {state.marks.map((m, i) => <i key={i} data-lit={m.value === 1} />)}
        </div> : <div className={ui.life}>
          <meter aria-label={boss.name + ' health'} min={0} max={bossMax} value={hud.bossHp} />
          <span>{hud.bossHp > bossMax / 2 ? 'I' : 'II'}</span>
        </div>}
      </div>
      <div className={ui.menu}>
        {trip && <button type="button" aria-label="Map" aria-pressed={chart} onClick={() => setChart(!chart)}>Map</button>}
        <button type="button" aria-label="Overhead view" aria-pressed={overhead}
          onClick={() => setOverhead(!overhead)}>{overhead ? '3D' : '2.5D'}</button>
        <button type="button" aria-label="Sound" aria-pressed={sound} onClick={() => {
          controls.setSound(!sound);
          setSound(!sound);
        }}>{sound ? '♫' : '×'}</button>
        <button type="button" aria-label="Pause" onClick={toggle} disabled={!active}>Ⅱ</button>
      </div>
    </header>
    {trip && chart && <Chart trip={trip} />}
    {hud.prompt && <div className={ui.prompt} data-warn={!trial && hud.started}>
      {hud.prompt}{hud.trialTime > 0 && <strong> · {hud.trialTime}s</strong>}
      {objective && trip.danger && <em className={depths.warning}>{trip.danger.name}</em>}
    </div>}
    <div className={ui.feedback} role="status">
      {hud.toast ? <span>{hud.toast}</span> : !hud.started ? <span>{trip ? 'Move to begin · Drag to look around' : 'Move or tap an action to begin'}</span> :
        hud.move ? <span>{hud.move}{hud.streak > 1 && <b> ×{hud.streak}</b>}</span> : null}
    </div>
    <footer className={ui.bottom}>
      <div className={ui.player}>
        <strong>Mukaeb</strong>
        <span aria-label={hud.hp + ' of 6 hearts'}>{'♥'.repeat(hud.hp)}<i>{'♥'.repeat(hpMax - hud.hp)}</i></span>
        <label>{label.label}<meter min={0} max={100} value={hud.charge} aria-label="Special charge" /></label>
      </div>
      <Pad controls={controls} active={active} cooldown={hud.cooldown} charge={hud.charge} />
    </footer>
    {(error || hud.fallen || paused) && <div className={ui.scrim}>
      <section role="dialog" aria-modal="true" aria-labelledby="dungeon-pause">
        <small>{boss.dungeon}</small>
        <h2 id="dungeon-pause">{error ? 'The court needs WebGL 2' : hud.fallen ? 'Try again' : 'Paused'}</h2>
        {!error && <>
          <strong>{boss.name} · {boss.title}</strong>
          <p>{trial ? hud.prompt : boss.pattern}</p>
          {trip && <p>{trial ? 'Gold marks open crossings. A green dot leads to a spring that restores all hearts. Each hall is a checkpoint.' :
            'When the keeper is sealed, look for the two glowing marks on the floor.'}</p>}
          {paused && <p className={ui.strategy}>Alternate Sword and Hand for a combo bonus.
            Avoid a whole pattern to gain charge and a brief damage bonus.</p>}
        </>}
        <button type="button" autoFocus onClick={() => {
          if (error) { setError(false); setAttempt(a => a + 1); }
          else if (hud.fallen) restart();
          else setPaused(false);
        }}>{error ? 'Retry view' : hud.fallen ? trial ? 'Retry dungeon' : 'Retry keeper' : 'Resume'}</button>
        <button type="button" onClick={onExit}>Back to keepers</button>
      </section>
    </div>}
  </main>;
}
