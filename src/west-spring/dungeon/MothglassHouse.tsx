import { useEffect, useRef, useState } from 'react';
import { useCameraInput } from '../../free-roam/cameraInput';
import { useRoamControls } from '../../free-roam/input';
import { directions, hold } from '../touchControls';
import styles from '../westSpring.module.css';
import { useExpeditionSound } from './expeditionSound';
import { mothglassEffects, mothglassScenery } from './mothglassArt';
import { createMothglassScene, mothglassSceneCheckpoint, mothglassSceneGuide, stepMothglassScene, type MothglassExpedition } from './mothglassPlay';
import type { MothglassCheckpoint, MothglassSupply } from './mothglassState';
import type { ExpeditionProps } from './UndertowVault';
import { useExpeditionScene, type ExpeditionRules } from './useExpeditionScene';
import vaultStyle from './vault.module.css';
import mothglassHud from './mothglassHud.module.css';

type Props = Omit<ExpeditionProps, 'onReturn'> & { supply: MothglassSupply; resume?: MothglassCheckpoint;
  onSave: (checkpoint: MothglassCheckpoint) => void; onReturn: (cleared: boolean, checkpoint?: MothglassCheckpoint) => void };

const headings = { nursery: 'Two nursery blooms', gallery: 'Bring a seed lot to flower', return: 'Carry the seed tray', clear: 'The seed tally is signed' };

export function MothglassHouse({ appearance, startingView, dry, reduced, muted, onReturn, onSave, supply, resume }: Props) {
  const [rules] = useState<ExpeditionRules<MothglassExpedition>>(() => ({
    create: () => createMothglassScene(supply, resume), step: stepMothglassScene, scenery: mothglassScenery, effects: mothglassEffects,
  }));
  const scene = useExpeditionScene(appearance, startingView, dry, reduced,
    (cleared, world) => onReturn(cleared, mothglassSceneCheckpoint(world)), rules);
  const { snapshot: world, status, view } = scene;
  const { house } = world;
  const controls = useRoamControls(status === 'ready', false, false);
  scene.controls.current = controls;
  const orbit = useRef<HTMLDivElement>(null);
  useCameraInput(orbit, scene.camera, status === 'ready');
  const save = useRef(onSave);
  save.current = onSave;
  const site = house.tray.site;
  useEffect(() => save.current({ phase: house.phase, bloomed: house.bloomed, site }), [house.phase, house.bloomed, site]);
  useExpeditionSound(world.sound, muted || status !== 'ready', { volume: house.pulse === 'gust' ? .20 : .05, cutoff: 890 });
  const guide = mothglassSceneGuide(world);

  return <main className={`${styles.page} ${vaultStyle.shell}`}>
    <header className={styles.bar}>
      <button type="button" onClick={scene.leave}>Leave house</button><h1>Mothglass House</h1>
      <div role="group" aria-label="Mothglass House view" className={styles.actions}>
        <button type="button" aria-pressed={view === 'overhead'} onClick={() => scene.show('overhead')}>2.5D</button>
        <button type="button" aria-pressed={view === 'perspective'} onClick={() => scene.show('perspective')}>3D</button>
      </div>
    </header>
    <section className={styles.world} aria-label="Mothglass House world" data-graphics={status} data-phase={house.phase}
      data-lit={house.bloomed.join(' ')} data-shade={house.shaded} data-gust={house.pulse} data-tray={house.tray.kind} data-lot={site ?? ''}
      data-player-x={world.player.x.toFixed(2)} data-player-z={world.player.z.toFixed(2)}>
      <div ref={scene.surface} className={styles.surface} /><div ref={orbit} className={styles.orbit} aria-hidden="true" />
      <div className={styles.top}>
        <div className={vaultStyle.status} data-warning={guide.warning}>
          <h2>{headings[house.phase]}</h2><p>{guide.objective}</p>
          {guide.detail && <p className={vaultStyle.readings}>{guide.detail}</p>}
          <p className={vaultStyle.readings}>{guide.progress}</p>
        </div>
        <details className={styles.settings}>
          <summary>Crew & controls</summary><div className={styles.options}>
            <p>E turns the prism or carries the tray. J changes glass at a lamp or winds the gallery’s shade shutter. K calls Tamin to the shade plate.</p>
            <p>Blue reaches near Moonleaf beds. Amber reaches far Copperbells. During a gust, stand on the plate or shade the exposed far bed.</p>
            <button type="button" onClick={scene.camera.center}>Recenter view</button>
          </div>
        </details>
      </div>
      {status === 'loading' && <p className={styles.message} role="status">Opening Mothglass House…</p>}
      {status === 'unavailable' && <div className={styles.message}><p role="status">The view could not start.</p>
        <button type="button" onClick={() => scene.show(view)}>Retry view</button></div>}
      {status === 'ready' && <>
        {house.notice && <p className={`${styles.notice} ${mothglassHud.notice}`} data-mothglass-status role="status">{house.notice}</p>}
        {!world.cleared && <div className={styles.touch} role="group" aria-label="Movement controls">
          {directions.map(([action, name, symbol]) => <button type="button" key={action} aria-label={name}
            data-direction={action} {...hold(controls, action)}>{symbol}</button>)}
          <button type="button" aria-label="Run" data-direction="run" {...hold(controls, 'run')}>Run</button>
        </div>}
        <div className={`${styles.travel} ${vaultStyle.gorgeTravel}`}>
          {!world.cleared && <div className={styles.actions}>
            {guide.tool && <button type="button" onClick={() => controls.tap('attack')}>{guide.tool} <kbd>J</kbd></button>}
            {guide.help && <button type="button" onClick={() => controls.tap('cast')}>{guide.help} <kbd>K</kbd></button>}
          </div>}
          <button type="button" disabled={!guide.prompt && !world.cleared} onClick={() => controls.tap('interact')}>
            {world.cleared ? 'Return to West Spring' : guide.prompt ?? 'Interact'} <kbd>E</kbd>
          </button>
        </div>
      </>}
    </section>
  </main>;
}
