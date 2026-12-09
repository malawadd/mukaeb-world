import { useEffect, useRef, useState } from 'react';
import { useCameraInput } from '../../free-roam/cameraInput';
import { useRoamControls } from '../../free-roam/input';
import type { GorgeCheckpoint } from '../quest/gorgeCheckpoint';
import { directions, hold } from '../touchControls';
import styles from '../westSpring.module.css';
import { useExpeditionSound } from './expeditionSound';
import { gorgeWind } from './gorge';
import { gorgeEffects, gorgeScenery } from './gorgeArt';
import { gorgeFacing } from './gorgeLayout';
import { gorgeNotchTarget, gorgeTowReady } from './gorgeMovement';
import { createGorgeScene, gorgeCheckpoint, gorgeSceneGuide, stepGorgeScene, type GorgeExpedition } from './gorgePlay';
import type { GorgeOptions } from './gorgeState';
import type { ExpeditionProps } from './UndertowVault';
import { useExpeditionScene, type ExpeditionRules } from './useExpeditionScene';
import vaultStyle from './vault.module.css';

type Props = Omit<ExpeditionProps, 'onReturn'> & {
  lot: GorgeOptions['lot']; resume?: GorgeCheckpoint;
  onSave: (checkpoint: GorgeCheckpoint) => void;
  onReturn: (cleared: boolean, checkpoint: GorgeCheckpoint) => void;
};

const phases = { survey: 'Read the wind', crossing: 'Choose a crossing', rescue: 'Reach the courier', return: 'Bring the rider down', clear: 'Rider safe' } as const;

export function WickerGorge({ appearance, startingView, dry, reduced, muted, onReturn, onSave, lot, resume }: Props) {
  const [rules] = useState<ExpeditionRules<GorgeExpedition>>(() => ({
    create: reversed => createGorgeScene(lot, reversed, resume), step: stepGorgeScene, scenery: gorgeScenery, effects: gorgeEffects,
  }));
  const scene = useExpeditionScene(appearance, startingView, dry, reduced,
    (cleared, world) => onReturn(cleared, gorgeCheckpoint(world)), rules);
  const { snapshot: world, status, view } = scene;
  const pilot = world.gorge.pilots.guest, airborne = pilot.mode === 'flight';
  const controls = useRoamControls(status === 'ready', false, airborne);
  scene.controls.current = controls;
  const orbit = useRef<HTMLDivElement>(null);
  useCameraInput(orbit, scene.camera, status === 'ready');
  const wind = gorgeWind(world.gorge, pilot);
  useExpeditionSound(world.sound, muted || status !== 'ready', airborne
    ? { volume: Math.min(1, pilot.speed / 20), cutoff: wind.inWake ? 1360 : wind.lift > 2 ? 750 : 1020 }
    : { volume: .12, cutoff: 395 });
  const { phase, surveyed, route, rider, record, drops, loadedDrops, recordAtDesk, outcome, riderCatch, recordCatch,
    returnLine, rigFreight, rigProved, riderReceived } = gorgeCheckpoint(world);
  const save = useRef(onSave);
  save.current = onSave;
  useEffect(() => save.current({ phase, surveyed, route, rider, record, drops, loadedDrops, recordAtDesk, outcome, riderCatch,
    recordCatch, returnLine, rigFreight, rigProved, riderReceived }),
    [phase, surveyed, route, rider, record, drops, loadedDrops, recordAtDesk, outcome, riderCatch, recordCatch,
      returnLine, rigFreight, rigProved, riderReceived]);
  const guide = gorgeSceneGuide(world, view === 'perspective' ? scene.camera.read().yaw : undefined);
  const tow = gorgeTowReady(world.gorge, pilot);
  const notch = phase === 'return' && pilot.mode === 'ground' && pilot.surface === 'notch';
  const launchName = tow ? 'Launch from tow rail' : notch ? returnLine === 'catch' ? 'Launch toward Catch Shelf'
    : 'Launch toward Receiving Deck' : 'Open windframe';
  function sightLanding() {
    const { yaw, pitch } = scene.camera.read();
    scene.camera.rotate(gorgeFacing(pilot, gorgeNotchTarget(world.gorge)) + Math.PI - yaw, .99 - pitch);
  }

  return <main className={`${styles.page} ${vaultStyle.shell}`}>
    <header className={styles.bar}>
      <button type="button" onClick={scene.leave}>Leave gorge</button>
      <h1>Wicker Gorge</h1>
      <div className={styles.actions} role="group" aria-label="Wicker Gorge view">
        <button type="button" aria-pressed={view === 'overhead'} onClick={() => scene.show('overhead')}>2.5D</button>
        <button type="button" aria-pressed={view === 'perspective'} onClick={() => scene.show('perspective')}>3D</button>
      </div>
    </header>
    <section className={styles.world} aria-label="Wicker Gorge world" data-phase={phase} data-graphics={status} data-cleared={world.cleared}
      data-location={pilot.surface ?? 'air'} data-ride={world.player.ride} data-player-x={pilot.x.toFixed(2)}
      data-player-y={pilot.y.toFixed(2)} data-player-z={pilot.z.toFixed(2)} data-drops={drops} data-flight-speed={pilot.speed.toFixed(2)} data-flare={pilot.flare}
      data-return-line={world.gorge.returnLine} data-rig={world.gorge.rig.mode} data-rig-progress={world.gorge.rig.progress.toFixed(3)}
      data-rig-cargo={rigFreight ?? ''} data-rig-proved={!!rigProved} data-rig-braked={world.gorge.rig.brake} data-rider-received={!!riderReceived}>
      <div ref={scene.surface} className={styles.surface} />
      <div ref={orbit} className={styles.orbit} aria-hidden="true" />
      <div className={styles.top}>
        <div className={vaultStyle.status} data-warning={guide.warning}>
          <h2>{phases[phase]}</h2>
          <p>{guide.objective}</p>
          <p className={vaultStyle.readings}>{guide.detail}</p>
          {notch && view === 'perspective' && <button className={vaultStyle.sightLanding} type="button" onClick={sightLanding}>Sight lower landing</button>}
          {airborne && <div className={vaultStyle.combat}>{pilot.flare >= 90
            ? 'Release the flare to regain speed.' : 'Space flares to slow. C tucks to descend fast.'}</div>}
        </div>
        <details className={styles.settings}>
          <summary>Crew & controls</summary>
          <div className={styles.options}>
            <p>WASD or arrows steer. F opens the windframe. Releasing the steering keys keeps you gliding forward. Hold Space on final approach to brake. C tucks and loses height fast.</p>
            <p>Watch the cloth for rising air. Let the frame glide in lift. Work with your ground crew using the marked stations.</p>
            <p>On the notch, J selects an approach flag. Launch with the steering released to take that heading. At Catch Shelf, E clips a load into the cable cradle. J releases it and works the brake at the amber wheel.</p>
            <button type="button" onClick={scene.camera.center}>Recenter view</button>
          </div>
        </details>
      </div>
      {status === 'loading' && <p className={styles.message} role="status">Opening the gorge…</p>}
      {status === 'unavailable' && <div className={styles.message}>
        <p role="status">The view could not start.</p><button type="button" onClick={() => scene.show(view)}>Retry view</button>
      </div>}
      {status === 'ready' && <>
        {guide.notice && <p className={styles.notice} role="status">{guide.notice}</p>}
        {!world.cleared && <div className={styles.touch} role="group" aria-label={airborne ? 'Flight steering' : 'Movement controls'}>
          {directions.map(([action, label, icon]) => <button type="button" data-direction={action} aria-label={label} key={action}
            {...hold(controls, action)}>{icon}</button>)}
          {!airborne && <button type="button" data-direction="run" {...hold(controls, 'run')}>Run</button>}
        </div>}
        <div className={`${styles.travel} ${vaultStyle.gorgeTravel}`}>
          {!world.cleared && <div className={styles.actions}>
            {airborne ? <>
              <button type="button" {...hold(controls, 'ascend')}>Flare <kbd>Space</kbd></button>
              <button type="button" {...hold(controls, 'descend')}>Tuck <kbd>C</kbd></button>
            </> : <button type="button" disabled={pilot.mode === 'recover'} onClick={() => controls.tap('launch')}>
              {launchName} <kbd>F</kbd></button>}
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
