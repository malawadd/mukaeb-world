import { useEffect, useRef, useState } from 'react';
import { useCameraInput } from '../../free-roam/cameraInput';
import { useRoamControls } from '../../free-roam/input';
import { directions, hold } from '../touchControls';
import { ashglassCheckpoint, type AshglassCheckpoint } from '../quest/ashglassCheckpoint';
import styles from '../westSpring.module.css';
import { useExpeditionSound } from './expeditionSound';
import { kilnEffects, kilnScenery } from './kilnArt';
import { ashglassGuide, createAshglass, stepAshglass, type AshglassState } from './kilnSimulation';
import type { ExpeditionProps } from './UndertowVault';
import { useExpeditionScene, type ExpeditionRules } from './useExpeditionScene';
import vaultStyle from './vault.module.css';

type Props = Omit<ExpeditionProps, 'onReturn'> & {
  resume?: AshglassCheckpoint; onSave: (checkpoint: AshglassCheckpoint) => void;
  onReturn: (cleared: boolean, checkpoint: AshglassCheckpoint) => void;
};

export function AshglassVault({ appearance, startingView, dry, reduced, muted, onReturn, onSave, resume }: Props) {
  const [rules] = useState<ExpeditionRules<AshglassState>>(() => ({
    create: isDry => createAshglass(isDry, resume), step: stepAshglass, scenery: kilnScenery,
    effects: (world, reducedMotion) => kilnEffects(world.kiln, world.player, reducedMotion),
  }));
  const scene = useExpeditionScene(appearance, startingView, dry, reduced, (cleared, world) => onReturn(cleared, ashglassCheckpoint(world.kiln)), rules);
  const { snapshot: world, status, view } = scene;
  const controls = useRoamControls(status === 'ready', false, false);
  scene.controls.current = controls;
  const pad = useRef<HTMLDivElement>(null);
  useCameraInput(pad, scene.camera, status === 'ready');
  const guide = ashglassGuide(world);
  const { west, east, north, pockets, dry: dryShift } = ashglassCheckpoint(world.kiln);
  const save = useRef(onSave);
  save.current = onSave;
  useEffect(() => save.current({ west, east, north, pockets, dry: dryShift }), [west, east, north, pockets, dryShift]);
  useExpeditionSound({ id: `${world.kiln.phase}-${world.kiln.cinderwing.cycle}-${world.kiln.releaseLeg}`,
    cue: world.cleared ? 'clear' : world.kiln.phase === 'release' ? 'glaze' : 'wing' }, muted || status !== 'ready');

  return <main className={`${styles.page} ${vaultStyle.shell}`}>
    <header className={styles.bar}>
      <button type="button" onClick={scene.leave}>Leave kiln</button>
      <h1>Ashglass Kiln</h1>
      <div role="group" aria-label="Kiln view" className={styles.actions}>
        <button type="button" aria-pressed={view === 'overhead'} onClick={() => scene.show('overhead')}>2.5D</button>
        <button type="button" aria-pressed={view === 'perspective'} onClick={() => scene.show('perspective')}>3D</button>
      </div>
    </header>
    <section className={styles.world} aria-label="Ashglass Kiln world" data-graphics={status} data-phase={world.kiln.phase}
      data-player-x={world.player.x.toFixed(2)} data-player-z={world.player.z.toFixed(2)} data-cleared={world.cleared}>
      <div ref={scene.surface} className={styles.surface} />
      <div ref={pad} className={styles.orbit} aria-hidden="true" />
      <div className={styles.top}>
        <div className={vaultStyle.status} data-warning={guide.warning}>
          <h2>{world.kiln.phase === 'release' ? 'Cold Flue' : 'Glaze Floor'}</h2>
          <p>{guide.objective}</p><p>{guide.detail}</p>
          <div className={vaultStyle.combat}><meter min={0} max={6} value={world.player.health} aria-label="Health" />
            <span>{world.player.health}/6 health</span></div>
        </div>
        <details className={styles.settings}>
          <summary>Crew & controls</summary>
          <div className={styles.options}>
            <p><strong>Narin</strong> · Kilnwright<br /><strong>Sami</strong> · Wildlife handler</p>
            <p>Take sheets from the green mat while you’re under cover. E uses nearby stations. J banks active bellows, sets glaze, or peels it off. K raises a ward. Running leaves a warmer trail.</p>
            <button type="button" onClick={scene.camera.center}>Recenter view</button>
          </div>
        </details>
      </div>
      {status === 'loading' && <p className={styles.message} role="status">Opening Ashglass Kiln…</p>}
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
          {world.kiln.phase === 'glaze' && world.player.health > 0 && <div className={styles.actions}>
            <button type="button" disabled={!guide.strike} onClick={() => controls.tap('attack')}>{guide.strike ?? 'Strike'} <kbd>J</kbd></button>
            <button type="button" onClick={() => controls.tap('cast')}>Ward <kbd>K</kbd></button>
          </div>}
          <button type="button" disabled={!guide.prompt} onClick={() => controls.tap('interact')}>{guide.prompt ?? 'Interact'} <kbd>E</kbd></button>
        </div>
      </>}
    </section>
  </main>;
}
