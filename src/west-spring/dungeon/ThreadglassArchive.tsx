import { useEffect, useRef, useState } from 'react';
import { useCameraInput } from '../../free-roam/cameraInput';
import { useRoamControls } from '../../free-roam/input';
import { directions, hold } from '../touchControls';
import styles from '../westSpring.module.css';
import { useExpeditionSound } from './expeditionSound';
import type { ThreadglassCheckpoint } from './threadglass';
import { threadglassPlateName, threadglassRoutes, type ThreadglassSupply } from './threadglassLayout';
import { createThreadglassScene, stepThreadglassScene, threadglassSceneCheckpoint, threadglassSceneGuide,
  type ThreadglassExpedition } from './threadglassPlay';
import { threadglassArt } from './threadglassArt';
import { threadglassEffects } from './threadglassEffects';
import type { ExpeditionProps } from './UndertowVault';
import { useExpeditionScene, type ExpeditionRules } from './useExpeditionScene';
import vaultStyle from './vault.module.css';

type Props = Omit<ExpeditionProps, 'onReturn'> & { supply: ThreadglassSupply; resume?: ThreadglassCheckpoint;
  onSave: (checkpoint: ThreadglassCheckpoint) => void; onReturn: (cleared: boolean, checkpoint?: ThreadglassCheckpoint) => void };

const plates = { west: '◆', east: '▮', crown: '⬡' };
const headings = { survey: 'Read the test strips', archive: 'Follow the impression order', return: 'Carry the charter folio', clear: 'Charter folio delivered' };

export function ThreadglassArchive({ appearance, startingView, dry, reduced, muted, onReturn, onSave, supply, resume }: Props) {
  const [rules] = useState<ExpeditionRules<ThreadglassExpedition>>(() => ({
    create: () => createThreadglassScene(supply, resume), step: stepThreadglassScene, scenery: () => threadglassArt,
    effects: ({ archive, player }, eased) => threadglassEffects(archive, eased, player),
  }));
  const scene = useExpeditionScene(appearance, startingView, dry, reduced, (cleared, world) => onReturn(cleared, threadglassSceneCheckpoint(world)), rules);
  const { snapshot: world, status, view } = scene;
  const controls = useRoamControls(status === 'ready', false, false);
  scene.controls.current = controls;
  const orbit = useRef<HTMLDivElement>(null);
  useCameraInput(orbit, scene.camera, status === 'ready');
  const save = useRef(onSave);
  save.current = onSave;
  const checkpoint = threadglassSceneCheckpoint(world);
  useEffect(() => { if (checkpoint) save.current(checkpoint); }, [checkpoint]);
  useExpeditionSound(world.sound, muted || status !== 'ready', { volume: .075, cutoff: 395 });
  const guide = threadglassSceneGuide(world), { archive } = world;
  const findRecorder = archive.phase === 'archive' && archive.warden.phase === 'idle' && !guide.attack;
  const objective = findRecorder ? 'Find the copper ring between the two lit posts, just north of the Warden.' : guide.objective;

  return <main className={`${styles.page} ${vaultStyle.shell}`}>
    <header className={styles.bar}>
      <button type="button" onClick={scene.leave}>Leave archive</button>
      <h1>Threadglass Archive</h1>
      <div role="group" aria-label="Threadglass view" className={styles.actions}>
        <button type="button" aria-pressed={view === 'overhead'} onClick={() => scene.show('overhead')}>2.5D</button>
        <button type="button" aria-pressed={view === 'perspective'} onClick={() => scene.show('perspective')}>3D</button>
      </div>
    </header>
    <section className={styles.world} aria-label="Threadglass Archive world" data-graphics={status} data-phase={archive.phase}
      data-beat={archive.beat} data-trace={archive.trace.status} data-prefix={archive.prefix} data-active-plate={archive.activePlate ?? ''}
      data-supply={supply} data-mode={archive.mode} data-faults={archive.faults} data-folio={archive.folio.kind}
      data-knot-hold={archive.trace.latchHold?.phase ?? ''}
      data-player-x={world.player.x.toFixed(2)} data-player-z={world.player.z.toFixed(2)}>
      <div ref={scene.surface} className={styles.surface} />
      <div ref={orbit} className={styles.orbit} aria-hidden="true" />
      <div className={styles.top}>
        <div className={vaultStyle.status} data-warning={guide.warning}>
          <h2>{headings[archive.phase]}</h2>
          <p>{objective}</p>
          {archive.phase === 'archive' && <p aria-label="Plate sequence" className={vaultStyle.readings}>
            Seal {archive.beat + 1} of 3 · {threadglassRoutes[archive.beat].map((plate, index) => <span key={plate}>
              {index ? ' → ' : ''}{index < archive.prefix ? '✓ ' : `${plates[plate]} `}{threadglassPlateName(plate)}
            </span>)}
          </p>}
          <p className={vaultStyle.readings}>{guide.detail}</p>
        </div>
        <details className={styles.settings}>
          <summary>Crew & controls</summary>
          <div className={styles.options}>
            <p>Walk with WASD or arrows. E works the station. J records or releases your trail. K sends Mina to the final latch.</p>
            <p>Walk between the white lines at an arch so the Warden’s wider body can follow your trail.</p>
            <p>With knot chalk, tie a footprint on the final plate’s gold eye to hold the Warden while the latch worker approaches.</p>
            <p>Tarek tends the recorder. {supply === 'felt' ? 'The dusk garden sent felt that holds a trail longer.'
              : 'The market sent resin that can keep one imprint after a failed pass.'}</p>
            <button type="button" onClick={scene.camera.center}>Recenter view</button>
          </div>
        </details>
      </div>
      {status === 'loading' && <p className={styles.message} role="status">Opening the archive…</p>}
      {status === 'unavailable' && <div className={styles.message}><p role="status">The view could not start.</p>
        <button type="button" onClick={() => scene.show(view)}>Retry view</button></div>}
      {status === 'ready' && <>
        {guide.notice && <p className={styles.notice} role="status">{guide.notice}</p>}
        {!world.cleared && <div className={styles.touch} role="group" aria-label="Movement controls">
          {directions.map(([action, title, symbol]) => <button type="button" key={action} aria-label={title}
            data-direction={action} {...hold(controls, action)}>{symbol}</button>)}
          <button type="button" aria-label="Run" data-direction="run" {...hold(controls, 'run')}>Run</button>
        </div>}
        <div className={`${styles.travel} ${vaultStyle.gorgeTravel}`}>
          {!world.cleared && <div className={styles.actions}>
            {guide.attack && <button type="button" onClick={() => controls.tap('attack')}>{guide.attack} <kbd>J</kbd></button>}
            {guide.tool && <button type="button" onClick={() => controls.tap('cast')}>{guide.tool} <kbd>K</kbd></button>}
          </div>}
          <button type="button" disabled={!guide.prompt && !world.cleared} onClick={() => controls.tap('interact')}>
            {world.cleared ? 'Return to West Spring' : guide.prompt ?? 'Interact'} <kbd>E</kbd>
          </button>
        </div>
      </>}
    </section>
  </main>;
}
