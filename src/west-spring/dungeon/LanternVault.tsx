import { useEffect, useRef, useState } from 'react';
import { useCameraInput } from '../../free-roam/cameraInput';
import { useRoamControls } from '../../free-roam/input';
import type { LanternCheckpoint } from '../quest/lanternCheckpoint';
import { directions, hold } from '../touchControls';
import styles from '../westSpring.module.css';
import { useExpeditionSound } from './expeditionSound';
import { lanternEffects, lanternScenery } from './lanternArt';
import { lanternSound } from './lanternSound';
import { createLantern, lanternCondition, lanternGuide, lanternRoomNames, stepLantern, type LanternState } from './lanternSimulation';
import type { ExpeditionProps } from './UndertowVault';
import { useExpeditionScene, type ExpeditionRules } from './useExpeditionScene';
import vaultStyle from './vault.module.css';

type Props = Omit<ExpeditionProps, 'onReturn'> & {
  stock: LanternState['stock']; resume?: LanternCheckpoint; onCheckpoint: (checkpoint: LanternCheckpoint) => void;
  onReturn: (cleared: boolean, checkpoint?: LanternCheckpoint) => void;
};

const roomOrder = ['yard', 'gallery', 'matron'] as const;
const help = {
  yard: 'Lift both packages. Use the east transfer lever to put the heavy seals on the inside of the first bend, then lash both trays. The bank loop is longer and steadier. The iron trace is short and rough.',
  gallery: 'Check the loaded trays against the new switch. Rebalance on the east apron or slow down. Set the handler’s signal on foot or call from the cab before the Glassbacks reach the quiet rails.',
  matron: 'Use a side shutter and sounding bell to take the Matron off the loaded rail. Watch the painted rush lane and use the openings to do the work.',
};

export function LanternVault({ appearance, startingView, dry, reduced, muted, onReturn, stock, resume, onCheckpoint }: Props) {
  const [rules] = useState<ExpeditionRules<LanternState>>(() => ({
    create: condition => createLantern(condition, stock, resume), step: stepLantern, scenery: lanternScenery,
    effects: (world, reducedMotion) => lanternEffects({ room: world.room, tick: world.tick, player: world.player,
      rail: world.rail, matron: world.matron }, reducedMotion),
  }));
  const scene = useExpeditionScene(appearance, startingView, dry, reduced, (cleared, world) => onReturn(cleared, world.checkpoint), rules);
  const { snapshot: world, status, view } = scene;
  const controls = useRoamControls(status === 'ready', false, false);
  scene.controls.current = controls;
  const pad = useRef<HTMLDivElement>(null);
  useCameraInput(pad, scene.camera, status === 'ready');
  const save = useRef(onCheckpoint);
  save.current = onCheckpoint;
  useEffect(() => { if (world.checkpoint) save.current(world.checkpoint); }, [world.checkpoint]);
  const guide = lanternGuide(world), aboard = world.player.ride === 'driver', cargo = lanternCondition(world);
  const stage = roomOrder.indexOf(world.room) + 1;
  useExpeditionSound(lanternSound(world), muted || status !== 'ready');

  return <main className={`${styles.page} ${vaultStyle.shell}`}>
    <header className={styles.bar}>
      <button type="button" onClick={scene.leave}>Leave spur</button>
      <h1>The Lantern Spur</h1>
      <div role="group" aria-label="Lantern Spur view" className={styles.actions}>
        <button type="button" aria-pressed={view === 'overhead'} onClick={() => scene.show('overhead')}>2.5D</button>
        <button type="button" aria-pressed={view === 'perspective'} onClick={() => scene.show('perspective')}>3D</button>
      </div>
    </header>
    <section className={styles.world} aria-label="The Lantern Spur world" data-room={world.room} data-graphics={status} data-ride={world.player.ride}
      data-player-x={world.player.x.toFixed(2)} data-player-y={world.player.y.toFixed(2)} data-player-z={world.player.z.toFixed(2)}
      data-condition={cargo} data-phase={world.matron?.phase} data-branch={world.rail.tram.branch}
      data-rail-progress={world.rail.tram.progress.toFixed(2)} data-cleared={world.cleared}>
      <div ref={scene.surface} className={styles.surface} />
      <div ref={pad} className={styles.orbit} aria-hidden="true" />
      <div className={styles.top}>
        <div className={vaultStyle.status} data-warning={guide.warning}>
          <h2>{lanternRoomNames[world.room]}</h2>
          <p className={vaultStyle.readings}>Chamber {stage} of {roomOrder.length}{world.dry ? ' · Dry shift' : ''}</p>
          <p>{guide.objective}</p><p className={vaultStyle.readings}>{guide.detail}</p>
          <div className={vaultStyle.combat}>
            <meter min={0} max={100} value={cargo} aria-label="Freight condition" />
            <span>{cargo}% freight condition{world.matron ? ` · ${world.player.health}/6 health` : ''}</span>
            {aboard && <span>W / ↑ drive · S / ↓ brake or reverse</span>}
          </div>
        </div>
        <details className={styles.settings}>
          <summary>Crew & controls</summary>
          <div className={styles.options}>
            <p><strong>Roya</strong> · Switch runner<br /><strong>Zayd</strong> · Freight rigger</p>
            <p>{help[world.room]}</p>
            <p>WASD or arrows move on foot. Shift runs. E uses the nearest station. J works the brake or hand tool. K calls the crew.</p>
            <button type="button" onClick={scene.camera.center}>Recenter view</button>
          </div>
        </details>
      </div>
      {status === 'loading' && <p className={styles.message} role="status">Opening {lanternRoomNames[world.room]}…</p>}
      {status === 'unavailable' && <div className={styles.message}>
        <p role="status">The view could not start.</p><button type="button" onClick={() => scene.show(view)}>Retry view</button>
      </div>}
      {status === 'ready' && <>
        {guide.notice && <p className={styles.notice} role="status">{guide.notice}</p>}
        {!world.cleared && world.player.health > 0 && <div className={styles.touch} role="group" aria-label={aboard ? 'Tram controls' : 'Movement controls'}>
          {directions.filter(([action]) => !aboard || action === 'up' || action === 'down').map(([action, label, icon]) => <button type="button"
            data-direction={action} aria-label={aboard ? action === 'up' ? 'Drive forward' : 'Brake or reverse' : label} key={action}
            {...hold(controls, action)}>{icon}</button>)}
          {!aboard && <button type="button" data-direction="run" {...hold(controls, 'run')}>Run</button>}
        </div>}
        <div className={styles.travel}>
          {!world.cleared && world.player.health > 0 && <div className={styles.actions}>
            {guide.attack && <button type="button" onClick={() => controls.tap('attack')}>{guide.attack} <kbd>J</kbd></button>}
            {guide.tool && <button type="button" onClick={() => controls.tap('cast')}>{guide.tool} <kbd>K</kbd></button>}
          </div>}
          <button type="button" disabled={!guide.prompt} onClick={() => controls.tap('interact')}>{guide.prompt ?? 'Interact'} <kbd>E</kbd></button>
        </div>
      </>}
    </section>
  </main>;
}
