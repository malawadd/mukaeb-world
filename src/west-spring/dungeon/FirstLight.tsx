import { useEffect, useRef, useState } from 'react';
import { useCameraInput } from '../../free-roam/cameraInput';
import { useRoamControls } from '../../free-roam/input';
import type { MarshCheckpoint } from '../quest/marshCheckpoint';
import { directions, hold } from '../touchControls';
import styles from '../westSpring.module.css';
import { useExpeditionSound } from './expeditionSound';
import { marshProgress, type MarshOptions } from './marsh';
import { marshEffects, marshScenery } from './marshArt';
import { createMarshScene, marshPlayerProps, marshSceneGuide, stepMarshScene, type MarshExpedition } from './marshPlay';
import type { ExpeditionProps } from './UndertowVault';
import { useExpeditionScene, type ExpeditionRules } from './useExpeditionScene';
import vaultStyle from './vault.module.css';

type Props = Omit<ExpeditionProps, 'onReturn'> & { crown: MarshOptions['crown']; resume?: MarshCheckpoint;
  onSave: (checkpoint: MarshCheckpoint) => void; onReturn: (cleared: boolean, checkpoint: MarshCheckpoint) => void };

const phases = { intake: 'Open the reed filter', crossing: 'Punt the seed raft', release: 'Guide the shoal', clear: 'Passage secured' } as const;

export function FirstLight({ appearance, startingView, dry, reduced, muted, onReturn, onSave, crown, resume }: Props) {
  const [rules] = useState<ExpeditionRules<MarshExpedition>>(() => ({ create: () => createMarshScene(crown, resume),
    step: stepMarshScene, scenery: marshScenery,
    effects: (world, eased) => [...marshEffects(world.marsh, eased), ...marshPlayerProps(world)] }));
  const scene = useExpeditionScene(appearance, startingView, dry, reduced,
    (cleared, world) => onReturn(cleared, marshProgress(world.marsh)), rules);
  const { snapshot: world, status, view } = scene;
  const controls = useRoamControls(status === 'ready', false, false);
  scene.controls.current = controls;
  const orbit = useRef<HTMLDivElement>(null);
  useCameraInput(orbit, scene.camera, status === 'ready');
  const { phase, solved, intake, outcome, raft, shell, sluice, gate, shoals } = world.marsh;
  const aboard = raft.rider === 'guest';
  const speed = Math.hypot(raft.vx, raft.vz);
  useExpeditionSound(world.sound, muted || status !== 'ready', { volume: aboard ? .27 + Math.min(.44, speed / 17) : .20, cutoff: aboard ? 615 : 510 });
  const save = useRef(onSave);
  save.current = onSave;
  useEffect(() => save.current({ solved, intake, outcome }), [solved, intake, outcome]);
  const guide = marshSceneGuide(world);

  return <main className={`${styles.page} ${vaultStyle.shell}`}>
    <header className={styles.bar}>
      <button type="button" onClick={scene.leave}>Leave reserve</button>
      <h1>First Light Reserve</h1>
      <div className={styles.actions} role="group" aria-label="First Light view">
        <button type="button" aria-pressed={view === 'overhead'} onClick={() => scene.show('overhead')}>2.5D</button>
        <button type="button" aria-pressed={view === 'perspective'} onClick={() => scene.show('perspective')}>3D</button>
      </div>
    </header>
    <section className={styles.world} aria-label="First Light Reserve world" data-phase={phase} data-graphics={status} data-cleared={world.cleared}
      data-solved={solved} data-raft={raft.status} data-boarded={aboard} data-checks={raft.checks} data-integrity={raft.integrity}
      data-raft-vx={raft.vx.toFixed(3)} data-raft-vz={raft.vz.toFixed(3)} data-anchored={raft.brake} data-marsh-tick={world.tick}
      data-gate={gate ?? 'closed'} data-sluice={sluice ?? 'closed'} data-shell={shell?.status} data-shoals={shoals.filter(item => item.status === 'settled').length}
      data-player-x={world.player.x.toFixed(2)} data-player-y={world.player.y.toFixed(2)} data-player-z={world.player.z.toFixed(2)}>
      <div ref={scene.surface} className={styles.surface} />
      <div ref={orbit} className={styles.orbit} aria-hidden="true" />
      <div className={styles.top}>
        <div className={vaultStyle.status} data-warning={guide.warning}>
          <h2>{phases[phase]}</h2>
          <p>{guide.objective}</p>
          <p className={vaultStyle.readings}>{guide.detail}</p>
        </div>
        <details className={styles.settings}>
          <summary>Crew & controls</summary>
          <div className={styles.options}>
            <p><strong>Leena</strong> works the sluices. <strong>Fadil</strong> watches the heron and can signal the raft.</p>
            <p>WASD or arrows walk. On the raft, W paddles upstream, S backs water and A/D steer the punt across the flow.</p>
            <p>E handles gear or boards. J casts off, sets or raises the anchor, and works the shore tool. K calls the available crew member.</p>
            <button type="button" onClick={scene.camera.center}>Recenter view</button>
          </div>
        </details>
      </div>
      {status === 'loading' && <p className={styles.message} role="status">Opening the reed reserve…</p>}
      {status === 'unavailable' && <div className={styles.message}>
        <p role="status">The view could not start.</p><button type="button" onClick={() => scene.show(view)}>Retry view</button>
      </div>}
      {status === 'ready' && <>
        {guide.notice && <p className={styles.notice} role="status">{guide.notice}</p>}
        {!world.cleared && <div className={styles.touch} role="group" aria-label={aboard ? 'Punt controls' : 'Movement controls'}>
          {directions.map(([action, label, icon]) => <button type="button" data-direction={action}
            aria-label={aboard ? ({ up: 'Paddle upstream', down: 'Back water', left: 'Steer left', right: 'Steer right' })[action] : label}
            key={action} {...hold(controls, action)}>{icon}</button>)}
          {!aboard && <button type="button" disabled={!!world.player.carryingLoad} data-direction="run" {...hold(controls, 'run')}>Run</button>}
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
