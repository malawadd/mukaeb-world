import { useEffect, useRef, useState } from 'react';
import { useCameraInput } from '../../free-roam/cameraInput';
import { useRoamControls } from '../../free-roam/input';
import type { OrchardCheckpoint } from '../quest/orchardCheckpoint';
import { directions, hold } from '../touchControls';
import styles from '../westSpring.module.css';
import { useExpeditionSound } from './expeditionSound';
import { orchardEffects, orchardScenery } from './orchardArt';
import { createOrchard, orchardGuide, orchardRoomNames, stepOrchard, type OrchardState, type OrchardSupplies } from './orchardSimulation';
import type { ExpeditionProps } from './UndertowVault';
import { useExpeditionScene, type ExpeditionRules } from './useExpeditionScene';
import vaultStyle from './vault.module.css';

type Props = ExpeditionProps & {
  supply: OrchardSupplies; resume?: OrchardCheckpoint; onCheckpoint: (checkpoint: OrchardCheckpoint) => void;
};

const rooms = ['span', 'graft', 'engine'] as const;
const workHelp = {
  span: 'Bashir tends the winch. Luma can move a brace between the two sockets. Watch the load and give the basket room to settle.',
  graft: 'Face a white outer shoot and ask Luma to brace the fork. Prune when the sap pulse moves on. Bind the thick stem to reconnect it. Use the colored Ashglass valves to change the work window.',
  engine: 'Call Bashir to the winch. Carry a tie to an open footing, clear the marked stomp lane, and strike the brake when it opens.',
};

export function OrchardVault({ appearance, startingView, dry, reduced, muted, onReturn, supply, resume, onCheckpoint }: Props) {
  const [rules] = useState<ExpeditionRules<OrchardState>>(() => ({
    create: condition => createOrchard(condition, supply, resume), step: stepOrchard, scenery: orchardScenery,
    effects: (world, reducedMotion) => orchardEffects({ room: world.room, tick: world.tick, player: world.player,
      span: world.rooms.span, graft: world.rooms.graft, engine: world.engine ?? undefined }, reducedMotion),
  }));
  const scene = useExpeditionScene(appearance, startingView, dry, reduced, onReturn, rules);
  const { snapshot: world, status, view } = scene;
  const controls = useRoamControls(status === 'ready', false, false);
  scene.controls.current = controls;
  const pad = useRef<HTMLDivElement>(null);
  useCameraInput(pad, scene.camera, status === 'ready');
  const save = useRef(onCheckpoint);
  save.current = onCheckpoint;
  useEffect(() => { if (world.checkpoint) save.current(world.checkpoint); }, [world.checkpoint]);
  const guide = orchardGuide(world);
  const stage = rooms.indexOf(world.room);
  const swing = world.room === 'engine' ? 'Brake strike' : 'Prune';
  useExpeditionSound(world.cleared ? { id: 'orchard-clear', cue: 'clear' }
    : world.engine?.phase === 'locked' ? { id: `orchard-stomp-${world.engine.phaseStarted}`, cue: 'charge' }
      : { id: `orchard-${world.room}`, cue: 'recall' },
    muted || status !== 'ready');

  return <main className={`${styles.page} ${vaultStyle.shell}`}>
    <header className={styles.bar}>
      <button type="button" onClick={() => onReturn(world.cleared)}>Leave orchard</button>
      <h1>The Orchard Below</h1>
      <div role="group" aria-label="Orchard view" className={styles.actions}>
        <button type="button" aria-pressed={view === 'overhead'} onClick={() => scene.show('overhead')}>2.5D</button>
        <button type="button" aria-pressed={view === 'perspective'} onClick={() => scene.show('perspective')}>3D</button>
      </div>
    </header>
    <section className={styles.world} aria-label="The Orchard Below world" data-room={world.room} data-graphics={status}
      data-player-x={world.player.x.toFixed(2)} data-player-y={world.player.y.toFixed(2)} data-player-z={world.player.z.toFixed(2)}
      data-phase={world.engine?.phase} data-seated={world.engine?.seated} data-cleared={world.cleared} data-attempts={world.attempts}>
      <div ref={scene.surface} className={styles.surface} />
      <div ref={pad} className={styles.orbit} aria-hidden="true" />
      <div className={styles.top}>
        <div className={vaultStyle.status} data-warning={guide.warning}>
          <h2>{orchardRoomNames[world.room]}</h2>
          <p className={vaultStyle.readings}>Chamber {stage + 1} of {rooms.length}{world.dry ? ' · Dry shift' : ''}</p>
          <p>{guide.objective}</p><p className={vaultStyle.readings}>{guide.detail}</p>
          {guide.supply && <p className={vaultStyle.readings}>{guide.supply}</p>}
          {world.engine && !world.cleared && <div className={vaultStyle.combat}>
            <meter min={0} max={6} value={world.player.health} aria-label="Health" />
            <span>{world.player.health}/6 health · {world.engine.seated}/3 brakes seated</span>
          </div>}
        </div>
        <details className={styles.settings}>
          <summary>Crew & controls</summary>
          <div className={styles.options}>
            <p><strong>Bashir</strong> · Lift operator<br /><strong>Luma</strong> · Orchard grafter</p>
            <p>{workHelp[world.room]}</p>
            <p>WASD or arrows move. Shift runs. E works the nearest marked station. J uses your hand tool. K calls for help or uses a supply.</p>
            <button type="button" onClick={scene.camera.center}>Recenter view</button>
          </div>
        </details>
      </div>
      {status === 'loading' && <p className={styles.message} role="status">Opening {orchardRoomNames[world.room]}…</p>}
      {status === 'unavailable' && <div className={styles.message}>
        <p role="status">The view could not start.</p><button type="button" onClick={() => scene.show(view)}>Retry view</button>
      </div>}
      {status === 'ready' && <>
        {guide.notice && <p className={styles.notice} role="status">{guide.notice}</p>}
        {!world.cleared && world.player.health > 0 && <div className={styles.touch} role="group" aria-label="Movement controls">
          {directions.map(([action, label, icon]) => <button type="button" data-direction={action} aria-label={label} key={action}
            {...hold(controls, action)}>{icon}</button>)}
          <button type="button" data-direction="run" {...hold(controls, 'run')}>Run</button>
        </div>}
        <div className={styles.travel}>
          {!world.cleared && world.player.health > 0 && <div className={styles.actions}>
            {world.room !== 'span' && <button type="button" onClick={() => controls.tap('attack')}>{swing} <kbd>J</kbd></button>}
            <button type="button" onClick={() => controls.tap('cast')}>{guide.tool ?? 'Crew aid'} <kbd>K</kbd></button>
          </div>}
          <button type="button" disabled={!guide.prompt} onClick={() => controls.tap('interact')}>{guide.prompt ?? 'Interact'} <kbd>E</kbd></button>
        </div>
      </>}
    </section>
  </main>;
}
