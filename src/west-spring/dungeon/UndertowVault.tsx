import { useEffect, useRef } from 'react';
import type { MukaebAppearance } from '../../character/appearance';
import { useCameraInput } from '../../free-roam/cameraInput';
import { useRoamControls } from '../../free-roam/input';
import { undertowCheckpoint, type UndertowCheckpoint } from '../quest/undertowCheckpoint';
import type { RoamView } from '../../free-roam/sceneTypes';
import { directions, hold } from '../touchControls';
import styles from '../westSpring.module.css';
import vaultStyle from './vault.module.css';
import { useExpeditionSound } from './expeditionSound';
import { bossActionRead } from './boss';
import { useVaultScene } from './useVaultScene';
import { vaultGuide, vaultNames } from './vaultSimulation';

export type ExpeditionProps = { appearance: MukaebAppearance; startingView: RoamView; dry: boolean; reduced: boolean;
  muted: boolean; onReturn: (cleared: boolean) => void };

type UndertowProps = Omit<ExpeditionProps, 'onReturn'> & { resume?: UndertowCheckpoint;
  onSave: (checkpoint: UndertowCheckpoint) => void; onReturn: (cleared: boolean, checkpoint: UndertowCheckpoint) => void };

export function UndertowVault({ appearance, startingView, dry, reduced, muted, onReturn, onSave, resume }: UndertowProps) {
  const scene = useVaultScene(appearance, startingView, dry, reduced, (cleared, world) => onReturn(cleared, undertowCheckpoint(world)), resume);
  const { snapshot: world, status, view } = scene;
  const controls = useRoamControls(status === 'ready', false, false);
  scene.controls.current = controls;
  const pad = useRef<HTMLDivElement>(null);
  useCameraInput(pad, scene.camera, status === 'ready');
  const guide = vaultGuide(world);
  const inCourt = world.room === 'boss' && !world.cleared && world.player.health > 0;
  const actionRead = inCourt ? bossActionRead(world.boss, world.player) : '';
  const ward = world.tick < world.wardUntil ? 'Ward active' : world.tick < world.wardReady ? 'Ward recharging' : 'Ward ready';
  const { room, latch, cuts, bank, coils, conductor } = undertowCheckpoint(world);
  const save = useRef(onSave);
  save.current = onSave;
  useEffect(() => save.current({ room, latch, cuts, bank, coils, conductor, dry: world.dry }),
    [bank, coils, conductor, cuts, latch, room, world.dry]);
  useExpeditionSound(world.room === 'water' ? { id: `${world.rooms.water.round}-${world.rooms.water.faults}`,
    cue: world.rooms.water.lockedUntil ? 'surge' : 'latch' }
    : world.room === 'animal' ? { id: `${world.rooms.animal.pup.behavior}-${world.rooms.animal.retreats}`, cue: 'recall' }
    : { id: `boss-${world.boss.phaseStarted}`, cue: world.cleared ? 'clear' : world.boss.phase === 'locked' ? 'charge' : 'expose' },
  muted || status !== 'ready');

  return <main className={`${styles.page} ${vaultStyle.shell}`}>
    <header className={styles.bar}>
      <button type="button" onClick={scene.leave}>Leave vault</button>
      <h1>Undertow Vault</h1>
      <div role="group" aria-label="Vault view" className={styles.actions}>
        <button type="button" aria-pressed={view === 'overhead'} onClick={() => scene.show('overhead')}>2.5D</button>
        <button type="button" aria-pressed={view === 'perspective'} onClick={() => scene.show('perspective')}>3D</button>
      </div>
    </header>
    <section className={styles.world} aria-label="Undertow Vault world" data-room={world.room} data-graphics={status} data-attempts={world.attempts}
      data-player-x={world.player.x.toFixed(2)} data-player-y={world.player.y.toFixed(2)} data-player-z={world.player.z.toFixed(2)}
      data-boss-phase={world.boss.phase} data-boss-stage={world.boss.stage} data-cleared={world.cleared}
      data-tick={world.tick} data-hp={world.player.health}>
      <div ref={scene.surface} className={styles.surface} />
      <div ref={pad} className={styles.orbit} aria-hidden="true" />
      <div className={styles.top}>
        <div className={vaultStyle.status} data-warning={guide.warning}>
          <h2>{vaultNames[world.room]}</h2>
          <p>{guide.objective}</p>
          {(world.room !== 'boss' || world.player.health <= 0) && <p className={vaultStyle.readings}>{guide.detail}</p>}
          {world.room === 'boss' && !world.cleared && <div className={vaultStyle.combat}>
            {actionRead && <span>{actionRead}</span>}
            <meter min={0} max={6} value={world.player.health} aria-label="Health" />
            <span>{world.player.health}/6 health · {ward}</span>
            {world.player.health <= 3 && !world.dressingUsed && <span>A saltleaf dressing is in the entrance alcove.</span>}
          </div>}
        </div>
        <details className={styles.settings}>
          <summary>Crew & controls</summary>
          <div className={styles.options}>
            <p><strong>You</strong> · Expedition guest<br /><strong>Tovan</strong> · Water mechanic<br /><strong>Mira</strong> · Brineback scout</p>
            <p>WASD or arrows move. Shift runs. E uses the nearby station. J strikes and K raises your ward in the court.</p>
            {world.room === 'water' && <p>Use the relay handles by the entrance to send runners to the side turnouts. Press E to set the brass inlet between the handles, and K to close it directly.</p>}
            {world.room === 'boss' && <p>{guide.detail}</p>}
            <button type="button" onClick={scene.camera.center}>Recenter view</button>
          </div>
        </details>
      </div>
      {status === 'loading' && <p className={styles.message} role="status">Opening {vaultNames[world.room]}…</p>}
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
          {guide.canCloseInlet && <button type="button" onClick={() => controls.tap('cast')}>Close inlet <kbd>K</kbd></button>}
          {inCourt && <div className={styles.actions}>
            <button type="button" onClick={() => controls.tap('attack')}>Strike <kbd>J</kbd></button>
            <button type="button" disabled={world.tick < world.wardReady} onClick={() => controls.tap('cast')}>Ward <kbd>K</kbd></button>
          </div>}
          <button type="button" disabled={!guide.prompt} onClick={() => controls.tap('interact')}>{guide.prompt ?? 'Interact'} <kbd>E</kbd></button>
        </div>
      </>}
    </section>
  </main>;
}
