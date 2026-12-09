import { useEffect, useRef, useState } from 'react';
import { useCameraInput } from '../../free-roam/cameraInput';
import { useRoamControls } from '../../free-roam/input';
import type { CrownCheckpoint } from '../quest/crownCheckpoint';
import { directions, hold } from '../touchControls';
import styles from '../westSpring.module.css';
import { crownEffects, crownScenery } from './crownArt';
import { createCrownScene, crownSceneGuide, stepCrownScene, type CrownExpedition } from './crownPlay';
import { crownProgress, type CrownOptions } from './crownState';
import { useExpeditionSound } from './expeditionSound';
import type { ExpeditionProps } from './UndertowVault';
import { useExpeditionScene, type ExpeditionRules } from './useExpeditionScene';
import vaultStyle from './vault.module.css';

type Props = Omit<ExpeditionProps, 'onReturn'> & {
  dispatch: CrownOptions['dispatch']; resume?: CrownCheckpoint;
  onSave: (checkpoint: CrownCheckpoint) => void;
  onReturn: (cleared: boolean, checkpoint: CrownCheckpoint) => void;
};

const phases = ['Test the splitter', 'Brace the backwash', 'Catch the split sweep'];

export function SiltCrown({ appearance, startingView, dry, reduced, muted, onReturn, onSave, dispatch, resume }: Props) {
  const [rules] = useState<ExpeditionRules<CrownExpedition>>(() => ({
    create: () => createCrownScene(dispatch, resume), step: stepCrownScene, scenery: crownScenery,
    effects: (world, eased) => crownEffects(world.crown, eased),
  }));
  const scene = useExpeditionScene(appearance, startingView, dry, reduced,
    (cleared, world) => onReturn(cleared, crownProgress(world.crown)), rules);
  const { snapshot: world, status, view } = scene;
  const controls = useRoamControls(status === 'ready', false, false);
  scene.controls.current = controls;
  const orbit = useRef<HTMLDivElement>(null);
  useCameraInput(orbit, scene.camera, status === 'ready');
  const { phase, solved, records, outcome, cycle, gate, ballast, attempts, lastAttempt } = world.crown;
  const surge = phase === 'sweep', warning = phase === 'tell' || surge;
  useExpeditionSound(world.sound, muted || status !== 'ready', { volume: surge ? .65 : warning ? .25 : .15, cutoff: surge ? 425 : 575 });
  const save = useRef(onSave);
  save.current = onSave;
  useEffect(() => { if (phase === 'clear' || solved < 3) save.current({ solved, records, outcome }); }, [phase, solved, records, outcome]);
  const guide = crownSceneGuide(world);
  const held = ballast.find(item => item.owner === 'guest');
  const cradle = ballast.find(item => item.material === 'cable cradle');

  return <main className={`${styles.page} ${vaultStyle.shell}`}>
    <header className={styles.bar}>
      <button type="button" onClick={scene.leave}>Leave spillhouse</button>
      <h1>Silt Crown Spillhouse</h1>
      <div className={styles.actions} role="group" aria-label="Spillhouse view">
        <button type="button" aria-pressed={view === 'overhead'} onClick={() => scene.show('overhead')}>2.5D</button>
        <button type="button" aria-pressed={view === 'perspective'} onClick={() => scene.show('perspective')}>3D</button>
      </div>
    </header>
    <section className={styles.world} aria-label="Silt Crown world" data-phase={phase} data-graphics={status} data-cleared={world.cleared}
      data-solved={solved} data-rail-count={ballast.filter(item => item.status === 'caught').length} data-gate={gate ?? 'parked'}
      data-attempts={attempts} data-result={lastAttempt} data-load={held?.id}
      data-cable-cradle={cradle?.status} data-cradle-x={cradle?.x.toFixed(2)} data-cradle-outlet={cradle?.outlet ?? undefined}
      data-cable-proof={dispatch === 'cable' ? !!records[1]?.cableCatch : undefined}
      data-player-x={world.player.x.toFixed(2)} data-player-y={world.player.y.toFixed(2)} data-player-z={world.player.z.toFixed(2)}>
      <div ref={scene.surface} className={styles.surface} />
      <div ref={orbit} className={styles.orbit} aria-hidden="true" />
      <div className={styles.top}>
        <div className={vaultStyle.status} data-warning={guide.warning}>
          <h2>{world.cleared ? 'Allocation ready' : phases[cycle]}</h2>
          <p>{guide.objective}</p>
          <p className={vaultStyle.readings}>{guide.detail}</p>
          <div className={vaultStyle.combat}>
            <meter aria-label="Stamina" min={0} max={6} value={world.player.health} />
            <span>{solved}/3 sweeps proved{held ? ` · Carrying ${held.material}` : ''}</span>
          </div>
        </div>
        <details className={styles.settings}>
          <summary>Crew & controls</summary>
          <div className={styles.options}>
            <p><strong>Jun</strong> tends the west outlet wheel. <strong>Safi</strong> tends the east call plates.</p>
            <p>WASD or arrows move. Shift runs with empty hands. E handles ballast or works the nearest station. J applies or removes a chock. K calls the available crew member.</p>
            <p>Read the stripe at your feet. Leave the marked rail before the Siltback’s tail comes through.</p>
            {dispatch === 'cable' && <p>For backwash, set Suhail’s cradle by the lit return stud and tether it with J. A reverse catch stages it for the split sweep.</p>}
            <button type="button" onClick={scene.camera.center}>Recenter view</button>
          </div>
        </details>
      </div>
      {status === 'loading' && <p className={styles.message} role="status">Opening the spillhouse…</p>}
      {status === 'unavailable' && <div className={styles.message}>
        <p role="status">The view could not start.</p><button type="button" onClick={() => scene.show(view)}>Retry view</button>
      </div>}
      {status === 'ready' && <>
        {guide.notice && <p className={styles.notice} role="status">{guide.notice}</p>}
        {!world.cleared && <div className={styles.touch} role="group" aria-label="Movement controls">
          {directions.map(([action, label, icon]) => <button type="button" data-direction={action} aria-label={label} key={action}
            {...hold(controls, action)}>{icon}</button>)}
          <button type="button" disabled={!!held} data-direction="run" {...hold(controls, 'run')}>Run</button>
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
