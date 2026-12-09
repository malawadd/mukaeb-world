import { useEffect, useRef, useState } from 'react';
import { useCameraInput } from '../../free-roam/cameraInput';
import { useRoamControls } from '../../free-roam/input';
import type { LoomCheckpoint } from '../quest/loomCheckpoint';
import { directions, hold } from '../touchControls';
import styles from '../westSpring.module.css';
import { useExpeditionSound } from './expeditionSound';
import { loomEffects, loomScenery } from './loomArt';
import { loomProgress } from './loom';
import { createLoomScene, loomSceneGuide, stepLoomScene, type LoomExpedition } from './loomSimulation';
import type { ExpeditionProps } from './UndertowVault';
import { useExpeditionScene, type ExpeditionRules } from './useExpeditionScene';
import vaultStyle from './vault.module.css';

type Props = Omit<ExpeditionProps, 'onReturn'> & {
  freight?: 'market' | 'crew'; integrity: number; resume?: LoomCheckpoint;
  onSave: (checkpoint: LoomCheckpoint) => void;
  onReturn: (cleared: boolean, checkpoint: LoomCheckpoint) => void;
};

const phaseLabels = { proof: 'Prove the light', lift: 'Raise the freight', batch: 'Glaze the lot', inspect: 'Inspect the work', clear: 'Lot ready' } as const;

export function GlassLoom({ appearance, startingView, dry, reduced, muted, onReturn, onSave, freight, integrity, resume }: Props) {
  const [rules] = useState<ExpeditionRules<LoomExpedition>>(() => ({
    create: () => createLoomScene(freight, integrity, resume), step: stepLoomScene, scenery: loomScenery, effects: loomEffects,
  }));
  const scene = useExpeditionScene(appearance, startingView, dry, reduced,
    (cleared, world) => onReturn(cleared, loomProgress(world.loom)), rules);
  const { snapshot: world, status, view } = scene;
  const controls = useRoamControls(status === 'ready', false, false);
  scene.controls.current = controls;
  const orbit = useRef<HTMLDivElement>(null);
  useCameraInput(orbit, scene.camera, status === 'ready');
  useExpeditionSound(world.sound, muted || status !== 'ready');
  const progress = loomProgress(world.loom), { phase, marks: { amber, blue }, grade, fouls, spareUsed } = progress;
  const save = useRef(onSave);
  save.current = onSave;
  useEffect(() => save.current({ phase, marks: { amber, blue }, grade, fouls, spareUsed }), [phase, amber, blue, grade, fouls, spareUsed]);
  const guide = loomSceneGuide(world);

  return <main className={`${styles.page} ${vaultStyle.shell}`}>
    <header className={styles.bar}>
      <button type="button" onClick={scene.leave}>Leave Glass Loom</button>
      <h1>The Glass Loom</h1>
      <div className={styles.actions} role="group" aria-label="Glass Loom view">
        <button type="button" aria-pressed={view === 'overhead'} onClick={() => scene.show('overhead')}>2.5D</button>
        <button type="button" aria-pressed={view === 'perspective'} onClick={() => scene.show('perspective')}>3D</button>
      </div>
    </header>
    <section className={styles.world} aria-label="The Glass Loom world" data-phase={phase} data-graphics={status} data-cleared={world.cleared}
      data-player-x={world.player.x.toFixed(2)} data-player-y={world.player.y.toFixed(2)} data-player-z={world.player.z.toFixed(2)}>
      <div ref={scene.surface} className={styles.surface} />
      <div ref={orbit} className={styles.orbit} aria-hidden="true" />
      <div className={styles.top}>
        <div className={vaultStyle.status} data-warning={guide.warning}>
          <h2>{phaseLabels[phase]}</h2>
          <p>{guide.objective}</p>
          <p className={vaultStyle.readings}>{guide.detail}</p>
        </div>
        <details className={styles.settings}>
          <summary>Crew & controls</summary>
          <div className={styles.options}>
            <p><strong>Izel</strong> tends the shutters and cares for the moth.<br /><strong>Idris</strong> operates the press.</p>
            <p>WASD or arrows move. Shift runs. E handles a slab or the nearest station. J turns or restores a mirror. K calls for help.</p>
            <button type="button" onClick={scene.camera.center}>Recenter view</button>
          </div>
        </details>
      </div>
      {status === 'loading' && <p className={styles.message} role="status">Opening the daylight workshop…</p>}
      {status === 'unavailable' && <div className={styles.message}>
        <p role="status">The view could not start.</p><button type="button" onClick={() => scene.show(view)}>Retry view</button>
      </div>}
      {status === 'ready' && <>
        {guide.notice && <p className={styles.notice} role="status">{guide.notice}</p>}
        {!world.cleared && <div className={styles.touch} role="group" aria-label="Movement controls">
          {directions.map(([action, label, icon]) => <button type="button" data-direction={action} aria-label={label} key={action}
            {...hold(controls, action)}>{icon}</button>)}
          <button type="button" data-direction="run" {...hold(controls, 'run')}>Run</button>
        </div>}
        <div className={styles.travel}>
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
