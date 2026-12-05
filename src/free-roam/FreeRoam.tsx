import { useEffect, useMemo, useRef, useState } from 'react';
import type { MukaebAppearance } from '../character/appearance';
import { useBasinAudio } from './basinAudio';
import { BasinSettings } from './BasinSettings';
import { useCameraInput } from './cameraInput';
import { classicLook, type EnvironmentTime } from './environment';
import { FieldActivityHud } from './FieldActivityHud';
import { FieldJournal } from './FieldJournal';
import { useRoamControls } from './input';
import { PerformancePanel } from './performance/PerformancePanel';
import { useBasinPreferences } from './preferences';
import { RoamControlsHud, RoamLocation } from './RoamHud';
import { useRoamScene } from './useRoamScene';
import styles from './roam.module.css';

export function FreeRoam({ appearance, onBack }: { appearance: MukaebAppearance; onBack: () => void }) {
  const preferences = useBasinPreferences();
  const [previewTime, setPreviewTime] = useState<EnvironmentTime>('live');
  const [showClassic, setShowClassic] = useState(false);
  const look = preferences.value.environment;
  const environment = useMemo(() => ({ ...(showClassic ? classicLook : look), time: previewTime }), [look, previewTime, showClassic]);
  const scene = useRoamScene(appearance, preferences.value, environment);
  const { snapshot, comparing, status } = scene;
  const { player } = snapshot;
  const controls = useRoamControls(status === 'ready' && !comparing, !!snapshot.dialogue, player.ride === 'flight');
  const heading = useRef<HTMLHeadingElement>(null);
  const cameraPad = useRef<HTMLDivElement>(null);
  const { yaw, pitch, zoom } = scene.camera.read();
  useCameraInput(cameraPad, scene.camera, status === 'ready' && !comparing);
  useBasinAudio(snapshot, yaw, preferences.value.muted || status === 'unavailable', comparing);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => { scene.attach(controls); }, [scene.attach, controls]);

  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <button type="button" className={styles.button} onClick={onBack}>Title menu</button>
        <h1 tabIndex={-1} ref={heading}>Windscar Basin</h1>
        <div className={styles.views} role="group" aria-label="Free Roam view">
          <button type="button" aria-pressed={scene.view === 'overhead'} disabled={comparing} onClick={() => scene.chooseView('overhead')}>2.5D</button>
          <button type="button" aria-pressed={scene.view === 'perspective'} disabled={comparing} onClick={() => scene.chooseView('perspective')}>3D <small>Beta</small></button>
        </div>
      </header>
      <section className={styles.world} aria-label="Free Roam world" data-graphics={status}
        data-environment={scene.presentedEnvironment?.key} data-environment-switch-ms={scene.presentedEnvironment?.duration}
        data-resident-textures={scene.live.visible.residentTextures ?? 0}
        data-zone={snapshot.zone} data-ride={player.ride} data-gait={player.gait}
        data-camera-yaw={yaw.toFixed(3)} data-camera-pitch={pitch.toFixed(3)} data-camera-zoom={zoom.toFixed(3)}
        data-day-phase={snapshot.life.day.phase} data-deliveries={snapshot.life.delivery.completed}
        data-spell={snapshot.magic.selected} data-focus={snapshot.magic.focus} data-casting={snapshot.magic.cast?.id}
        data-field-finds={snapshot.field.finds.length} data-frontier={snapshot.frontier.engaged ? 'danger' : 'clear'}
        data-cargo={snapshot.life.delivery.helpOwner}
        data-broken={snapshot.breakables.filter((item) => item.broken).length}
        data-defeated={snapshot.monsters.filter((monster) => monster.mode === 'defeated').length}
        data-player-x={player.x.toFixed(2)} data-player-y={player.y.toFixed(2)} data-player-z={player.z.toFixed(2)}>
        <div className={styles.canvas} ref={scene.host} aria-hidden="true" />
        <div ref={cameraPad} className={styles.cameraPad} data-camera-pad aria-hidden="true" />
        <div className={styles.top}>
          <RoamLocation snapshot={snapshot} />
          <div className={styles.tools}>
            <PerformancePanel live={scene.live} report={scene.report} preset={scene.preset} onPresetChange={scene.choosePreset}
              onStart={scene.compare} onStop={scene.stop} ready={status === 'ready'} />
            <BasinSettings value={preferences.value} onChange={preferences.change} onCenter={scene.camera.center} disabled={comparing || status !== 'ready'}
              environment={{ look, onLook: (next) => preferences.change({ ...preferences.value, environment: next }),
                time: previewTime, onTime: setPreviewTime, showClassic, onShowClassic: setShowClassic }} />
            {!comparing && status === 'ready' && <FieldJournal snapshot={snapshot} />}
          </div>
        </div>
        {status === 'loading' && <div className={styles.message} role="status">Loading {snapshot.zone === 'cistern' ? 'Amber Cistern' : 'Windscar Basin'}…</div>}
        {status === 'unavailable' && (
          <div className={styles.message}>
            <p role="status">This view could not start. Retry or switch views to keep exploring.</p>
            <button type="button" className={styles.button} onClick={scene.retry}>Retry view</button>
          </div>
        )}
        {status === 'ready' && !comparing && <>
          <FieldActivityHud snapshot={snapshot} />
          <RoamControlsHud snapshot={snapshot} controls={controls} reset={scene.reset} />
        </>}
      </section>
    </main>
  );
}
