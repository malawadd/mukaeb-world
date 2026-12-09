import { useEffect, useRef, useState } from 'react';
import { useCameraInput } from '../../free-roam/cameraInput';
import { useRoamControls } from '../../free-roam/input';
import { directions, hold } from '../touchControls';
import styles from '../westSpring.module.css';
import type { CommonDrawCheckpoint } from './commonDraw';
import { commonDrawArt } from './commonDrawArt';
import { commonDrawEffects } from './commonDrawEffects';
import { commonDrawLayout as layout, commonDrawNear, type CommonDrawSupply } from './commonDrawLayout';
import { commonDrawSceneCheckpoint, commonDrawSceneGuide, createCommonDrawScene, stepCommonDrawScene,
  type CommonDrawExpedition } from './commonDrawPlay';
import { useExpeditionSound } from './expeditionSound';
import type { ExpeditionProps } from './UndertowVault';
import { useExpeditionScene, type ExpeditionRules } from './useExpeditionScene';
import vaultStyle from './vault.module.css';

type Props = Omit<ExpeditionProps, 'onReturn'> & { supply: CommonDrawSupply; resume?: CommonDrawCheckpoint;
  onSave: (checkpoint: CommonDrawCheckpoint) => void; onReturn: (cleared: boolean, checkpoint?: CommonDrawCheckpoint) => void };

const headings = { prime: 'Cistern charge', shares: 'Charter shares', weir: 'Ram crossing', return: 'Proof ledger', clear: 'Both shares proved' };
const bearings = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

export function CharterWeir({ appearance, startingView, dry, reduced, muted, onReturn, onSave, supply, resume }: Props) {
  const [rules] = useState<ExpeditionRules<CommonDrawExpedition>>(() => ({
    create: () => createCommonDrawScene(supply, resume), step: stepCommonDrawScene, scenery: () => commonDrawArt,
    effects: ({ weir, player }, eased) => commonDrawEffects(weir, eased, player),
  }));
  const scene = useExpeditionScene(appearance, startingView, dry, reduced, (cleared, world) => onReturn(cleared, commonDrawSceneCheckpoint(world)), rules);
  const { snapshot: world, status, view } = scene;
  const { weir } = world;
  const controls = useRoamControls(status === 'ready', false, false);
  scene.controls.current = controls;
  const orbit = useRef<HTMLDivElement>(null);
  useCameraInput(orbit, scene.camera, status === 'ready');
  const save = useRef(onSave);
  save.current = onSave;
  const checkpoint = commonDrawSceneCheckpoint(world);
  useEffect(() => { if (checkpoint) save.current(checkpoint); }, [checkpoint]);
  useExpeditionSound(world.sound, muted || status !== 'ready', { volume: weir.pulse ? .22 : .097, cutoff: 480 });
  const guide = commonDrawSceneGuide(world);
  const { x, z } = world.player;
  const charge = weir.phase === 'prime' || weir.phase === 'shares' || weir.phase === 'weir' ? layout.charges[weir.phase] : undefined;
  const wall = weir.phase === 'shares' ? layout.walls.prime : weir.phase === 'weir' ? layout.walls.shares : undefined;
  const crossing = wall !== undefined && z > wall + .12;
  const stop = crossing ? { x: 0, z: wall - .7 } : charge;
  const dx = (stop?.x ?? x) - x, dz = (stop?.z ?? z) - z;
  const distance = Math.ceil(Math.hypot(dx, dz)), compass = Math.atan2(dx, -dz);
  const direction = bearings[(Math.round(compass * 4 / Math.PI) + 8) % 8];
  const station = weir.phase === 'shares' ? 'Share drum' : 'Charge drum';

  return <main className={`${styles.page} ${vaultStyle.shell}`}>
    <header className={styles.bar}>
      <button type="button" onClick={scene.leave}>Leave weir</button>
      <h1>Charter Weir</h1>
      <div role="group" aria-label="Charter Weir view" className={styles.actions}>
        <button type="button" aria-pressed={view === 'overhead'} onClick={() => scene.show('overhead')}>2.5D</button>
        <button type="button" aria-pressed={view === 'perspective'} onClick={() => scene.show('perspective')}>3D</button>
      </div>
    </header>
    <section className={styles.world} aria-label="Charter Weir world" data-graphics={status} data-phase={weir.phase}
      data-cistern={weir.delivered.cistern} data-trough={weir.delivered.trough} data-beds={weir.delivered.beds}
      data-proof={weir.delivered.proof} data-reservoir={weir.reservoir} data-sump={weir.sump} data-pulse={weir.pulse?.channel ?? ''}
      data-ram={weir.ram.tell} data-supply={supply} data-ledger={weir.ledger.kind} data-gates={weir.ledger.gates} data-faults={weir.faults}
      data-player-x={world.player.x.toFixed(2)} data-player-z={world.player.z.toFixed(2)}>
      <div ref={scene.surface} className={styles.surface} />
      <div ref={orbit} className={styles.orbit} aria-hidden="true" />
      <div className={styles.top}>
        <div className={vaultStyle.status} data-warning={guide.warning}>
          <h2>{headings[weir.phase]}</h2><p>{guide.objective}</p>
          <p className={vaultStyle.readings}>{guide.detail}</p>
          {stop && !weir.pulse && (crossing || !commonDrawNear(world.player, stop)) && <p className={vaultStyle.readings}>
            {crossing ? 'Open center gate' : station} · {distance} {distance === 1 ? 'unit' : 'units'} {direction}
          </p>}
        </div>
        <details className={styles.settings}>
          <summary>Crew & controls</summary>
          <div className={styles.options}>
            <p>WASD or arrows walk. E turns a valve, recharges the drum or handles the ledger. J releases a charge. K sends Asha from the drum.</p>
            <p>Bekir records the measures. {supply === 'public' ? 'Suri’s baffle saves two measures when the Ram crosses.'
              : 'Suri’s collar gives the Ram a longer lifted window.'}</p>
            <button type="button" onClick={scene.camera.center}>Recenter view</button>
          </div>
        </details>
      </div>
      {status === 'loading' && <p className={styles.message} role="status">Opening Charter Weir…</p>}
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
