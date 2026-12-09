import { useEffect, useRef, useState } from 'react';
import { useCameraInput } from '../../free-roam/cameraInput';
import { useRoamControls } from '../../free-roam/input';
import { directions, hold } from '../touchControls';
import styles from '../westSpring.module.css';
import { useExpeditionSound } from './expeditionSound';
import type { HollowCheckpoint, HollowSupply } from './hollowBell';
import { hollowEffects } from './hollowBellEffects';
import { createHollowScene, hollowSceneCheckpoint, hollowSceneGuide, stepHollowScene, type HollowExpedition } from './hollowBellPlay';
import { hollowScenery } from './hollowBellScenery';
import type { ExpeditionProps } from './UndertowVault';
import { useExpeditionScene, type ExpeditionRules } from './useExpeditionScene';
import vaultStyle from './vault.module.css';

type Props = Omit<ExpeditionProps, 'onReturn'> & { supply: HollowSupply; resume?: HollowCheckpoint;
  onSave: (checkpoint: HollowCheckpoint) => void; onReturn: (cleared: boolean, checkpoint?: HollowCheckpoint) => void };

const phases = { survey: 'Read the echoes', carry: 'Cross with the living stock', pair: 'Guide the Veil Kite',
  return: 'Carry the paired lot', clear: 'Seed lot delivered' } as const;

export function HollowBellGrotto({ appearance, startingView, dry, reduced, muted, onReturn, onSave, supply, resume }: Props) {
  const [rules] = useState<ExpeditionRules<HollowExpedition>>(() => ({
    create: () => createHollowScene(supply, resume), step: stepHollowScene, scenery: () => hollowScenery, effects: hollowEffects,
  }));
  const scene = useExpeditionScene(appearance, startingView, dry, reduced, (cleared, world) => onReturn(cleared, hollowSceneCheckpoint(world)), rules);
  const { snapshot: world, status, view } = scene;
  const controls = useRoamControls(status === 'ready', false, false);
  scene.controls.current = controls;
  const orbit = useRef<HTMLDivElement>(null);
  useCameraInput(orbit, scene.camera, status === 'ready');
  const save = useRef(onSave);
  save.current = onSave;
  const checkpoint = hollowSceneCheckpoint(world);
  useEffect(() => { if (checkpoint) save.current(checkpoint); }, [checkpoint]);
  useExpeditionSound(world.sound, muted || status !== 'ready', { volume: .13, cutoff: 560 });
  const guide = hollowSceneGuide(world);
  const { phase, route, pair, stock, drops, visits, kite, samples } = world.hollow;
  return <main className={`${styles.page} ${vaultStyle.shell}`}>
    <header className={styles.bar}>
      <button type="button" onClick={scene.leave}>Leave grotto</button>
      <h1>Hollow Bell Grotto</h1>
      <div role="group" aria-label="Hollow Bell view" className={styles.actions}>
        <button type="button" aria-pressed={view === 'overhead'} onClick={() => scene.show('overhead')}>2.5D</button>
        <button type="button" aria-pressed={view === 'perspective'} onClick={() => scene.show('perspective')}>3D</button>
      </div>
    </header>
    <section className={styles.world} aria-label="Hollow Bell Grotto world" data-graphics={status} data-phase={phase}
      data-route={route ?? 'unset'} data-pair={pair ?? 'unset'} data-stock={stock.kind} data-drops={drops}
      data-visits={visits} data-kite={kite.phase} data-sample-west={samples.west} data-sample-east={samples.east}
      data-player-x={world.player.x.toFixed(2)} data-player-z={world.player.z.toFixed(2)}>
      <div ref={scene.surface} className={styles.surface} />
      <div ref={orbit} className={styles.orbit} aria-hidden="true" />
      <div className={styles.top}>
        <div className={vaultStyle.status} data-warning={guide.warning}>
          <h2>{phases[phase]}</h2><p>{guide.objective}</p><p className={vaultStyle.readings}>{guide.detail}</p>
        </div>
        <details className={styles.settings}>
          <summary>Crew & controls</summary>
          <div className={styles.options}>
            <p>Neris shades the glass. Samir keeps the return desk. Your First Draw supplied {supply === 'nursery' ? 'a wrapped seed-lantern' : 'a clean starter tray'}.</p>
            <p>WASD or arrows walk. Shift runs. E handles gear. J rings a bell. K calls Neris when a shutter needs shade.</p>
            <button type="button" onClick={scene.camera.center}>Recenter view</button>
          </div>
        </details>
      </div>
      {status === 'loading' && <p className={styles.message} role="status">Opening the dusk grotto…</p>}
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
