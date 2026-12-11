import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { GraphicsQuality } from '../graphics/GraphicsQuality';
import type { MukaebAppearance } from '../character/appearance';
import { useCameraInput } from '../free-roam/cameraInput';
import { useRoamControls } from '../free-roam/input';
import { InstanceWorkboard } from './InstanceWorkboard';
import { archiveWorkOrder, crownWorkOrder, instanceMukaebs, lanternWorkOrder, marshWorkOrder, orchardWorkOrder, waterShareOrder } from './instanceWork';
import { QuestJournal } from './QuestJournal';
import { marshFirstDrawBench } from './quest/marshFirstDraw';
import { mothglassProduction } from './quest/mothglassProduction';
import { lanternDeliveredIntegrity } from './quest/lanternQuest';
import { springRegion } from './regions';
import { springPrompt, springWork } from './simulation';
import { useSpringScene } from './useSpringScene';
import { useWaterSound } from './waterSound';
import { directions, hold } from './touchControls';
import styles from './westSpring.module.css';

const UndertowVault = lazy(() => import('./dungeon/UndertowVault').then(module => ({ default: module.UndertowVault })));
const AshglassVault = lazy(() => import('./dungeon/AshglassVault').then(module => ({ default: module.AshglassVault })));
const OrchardVault = lazy(() => import('./dungeon/OrchardVault').then(module => ({ default: module.OrchardVault })));
const LanternVault = lazy(() => import('./dungeon/LanternVault').then(module => ({ default: module.LanternVault })));
const GlassLoom = lazy(() => import('./dungeon/GlassLoom').then(module => ({ default: module.GlassLoom })));
const WickerGorge = lazy(() => import('./dungeon/WickerGorge').then(module => ({ default: module.WickerGorge })));
const SiltCrown = lazy(() => import('./dungeon/SiltCrown').then(module => ({ default: module.SiltCrown })));
const FirstLight = lazy(() => import('./dungeon/FirstLight').then(module => ({ default: module.FirstLight })));
const HollowBellGrotto = lazy(() => import('./dungeon/HollowBellGrotto').then(module => ({ default: module.HollowBellGrotto })));
const ThreadglassArchive = lazy(() => import('./dungeon/ThreadglassArchive').then(module => ({ default: module.ThreadglassArchive })));
const CharterWeir = lazy(() => import('./dungeon/CharterWeir').then(module => ({ default: module.CharterWeir })));
const MothglassHouse = lazy(() => import('./dungeon/MothglassHouse').then(module => ({ default: module.MothglassHouse })));

export function WestSpring({ appearance, onBack }: { appearance: MukaebAppearance; onBack: () => void }) {
  const [reduced, setReduced] = useState(false);
  const [muted, setMuted] = useState(false);
  const [guidance, setGuidance] = useState(false);
  const scene = useSpringScene(appearance, reduced, guidance);
  const { snapshot: world, status, view } = scene;
  const airborne = world.player.ride === 'flight';
  const controls = useRoamControls(!world.inVault && status !== 'unavailable', world.opened, airborne, status === 'ready');
  scene.controls.current = controls;
  const pad = useRef<HTMLDivElement>(null);
  const worldRegion = useRef<HTMLElement>(null);
  const settings = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (airborne && settings.current?.contains(document.activeElement)) worldRegion.current?.focus({ preventScroll: true });
  }, [airborne]);
  const benchOpen = world.opened && world.questEncounter?.site === marshFirstDrawBench.id;
  useCameraInput(pad, scene.camera, !world.inVault && status === 'ready' && (!world.opened || benchOpen));
  useWaterSound(world.player, muted || !!world.inVault || status !== 'ready');
  const work = springWork(world);
  const prompt = springPrompt(world);
  const { x, y, z } = world.player;
  const { yaw, pitch, zoom } = scene.camera.read();
  const cargo = world.book.cargo?.label ?? (world.village.mat === 'carried' ? 'Reed screen' : world.stage === 'pack' ? 'Harvest' : '');
  const marks = world.village.marks + world.book.marks;

  if (world.inVault) {
    const dry = world.dry || (world.inVault === 'ashglass' && !!world.book.flags.vaultNursery);
    const props = { appearance, startingView: view, reduced, dry, muted, onReturn: (cleared: boolean) => scene.leaveVault(cleared) };
    return <Suspense fallback={<main className={styles.page}><p role="status">Opening the expedition…</p></main>}>
      {world.inVault === 'mothglass-house' ? <MothglassHouse {...props} supply={world.book.flags.commonDrawOrchard ? 'orchard' : 'refill'}
        resume={world.book.flags.mothglassCleared ? undefined : world.book.mothglassCheckpoint}
        onSave={scene.checkpointMothglass} onReturn={scene.leaveMothglass} />
        : world.inVault === 'common-draw' ? <CharterWeir {...props}
        supply={world.book.flags.threadglassPublic ? 'public' : 'market'}
        resume={world.book.flags.commonDrawCleared ? undefined : world.book.commonDrawCheckpoint}
        onSave={scene.checkpointCommonDraw} onReturn={scene.leaveCommonDraw} />
        : world.inVault === 'threadglass-archive' ? <ThreadglassArchive {...props}
        supply={world.book.flags.hollowGarden ? 'felt' : 'resin'} resume={world.book.flags.threadglassCleared ? undefined : world.book.threadglassCheckpoint}
        onSave={scene.checkpointThreadglass} onReturn={scene.leaveThreadglass} />
        : world.inVault === 'hollow-bell' ? <HollowBellGrotto {...props}
        supply={world.book.flags.marshNursery ? 'nursery' : 'growers'} resume={world.book.flags.hollowCleared ? undefined : world.book.hollowCheckpoint}
        onSave={scene.checkpointHollow} onReturn={scene.leaveHollow} />
        : world.inVault === 'first-light' ? <FirstLight {...props}
        resume={world.book.flags.marshCleared ? undefined : world.book.marshCheckpoint}
        crown={world.book.flags.crownPublic ? 'public' : world.book.flags.crownService ? 'service' : undefined}
        onSave={scene.checkpointMarsh} onReturn={scene.leaveMarsh} />
        : world.inVault === 'silt-crown' ? <SiltCrown {...props}
        resume={world.book.flags.crownCleared ? undefined : world.book.crownCheckpoint}
        dispatch={world.book.flags.gorgeCable ? 'cable' : world.book.flags.gorgeExpress ? 'express' : world.book.flags.gorgeRefuge ? 'refuge' : undefined}
        onSave={scene.checkpointCrown} onReturn={scene.leaveCrown} />
        : world.inVault === 'wicker-gorge' ? <WickerGorge {...props}
        resume={world.book.flags.gorgeCleared ? undefined : world.book.gorgeCheckpoint}
        lot={world.book.flags.loomPaired ? 'paired' : world.book.flags.loomRepair ? 'repair' : undefined}
        onSave={scene.checkpointGorge} onReturn={scene.leaveGorge} />
        : world.inVault === 'glass-loom' ? <GlassLoom {...props} resume={world.book.flags.loomCleared ? undefined : world.book.loomCheckpoint}
        integrity={lanternDeliveredIntegrity(world.book.lanternCheckpoint) ?? 0}
        freight={world.book.flags.lanternMarket ? 'market' : world.book.flags.lanternCrew ? 'crew' : undefined}
        onSave={scene.checkpointLoom} onReturn={scene.leaveLoom} />
        : world.inVault === 'lantern-spur' ? <LanternVault {...props} resume={world.book.flags.lanternCleared ? undefined : world.book.lanternCheckpoint}
        stock={world.book.flags.orchardReserve ? 'reserve' : 'growers'} onCheckpoint={scene.checkpointLantern} onReturn={scene.leaveVault} />
        : world.inVault === 'orchard-below' ? <OrchardVault {...props} resume={world.book.flags.orchardCleared ? undefined : world.book.orchardCheckpoint}
        supply={{ water: world.book.flags.vaultNursery ? 'nursery' : 'garden', kiln: world.book.flags.kilnNursery ? 'basins' : 'stoves' }}
        onCheckpoint={scene.checkpointOrchard} /> : world.inVault === 'ashglass' ? <AshglassVault {...props}
        resume={world.book.flags.kilnCleared ? undefined : world.book.ashglassCheckpoint}
        onSave={scene.checkpointAshglass} onReturn={scene.leaveAshglass} /> : <UndertowVault {...props}
        resume={world.book.flags.vaultCleared ? undefined : world.book.undertowCheckpoint}
        onSave={scene.checkpointUndertow} onReturn={scene.leaveUndertow} />}
    </Suspense>;
  }

  return <main className={styles.page}>
    <header className={styles.bar}>
      <button type="button" onClick={onBack}>Title menu</button>
      <h1>West Spring</h1>
      <div role="group" aria-label="West Spring view" className={styles.actions}>
        <button type="button" aria-pressed={view === 'overhead'} onClick={() => scene.show('overhead')}>2.5D</button>
        <button type="button" aria-pressed={view === 'perspective'} onClick={() => scene.show('perspective')}>3D</button>
      </div>
    </header>
    <section ref={worldRegion} tabIndex={-1} className={styles.world} aria-label="West Spring world" data-graphics={status}
      data-tick={world.tick} data-gear={scene.gear} data-player-x={x.toFixed(2)} data-player-y={y.toFixed(2)} data-player-z={z.toFixed(2)} data-ride={world.player.ride}
      data-camera-yaw={yaw.toFixed(3)} data-camera-pitch={pitch.toFixed(3)} data-camera-zoom={zoom.toFixed(3)}
      data-stage={world.stage} data-water={world.stage === 'harvest' || world.stage === 'pack' || world.stage === 'done' ? world.branch : undefined}
      data-mat={world.village.mat} data-marks={marks} data-produce-sold={world.village.produceSold} data-mukaeb-count={instanceMukaebs}
      data-quest={world.book.tracked} data-quest-stage={world.book.tracked ? world.book.progress[world.book.tracked] : undefined}
      data-quest-cargo={world.book.cargo?.id} data-irrigation={world.irrigation.phase}>
      <div ref={scene.surface} className={styles.surface} />
      <div ref={pad} className={styles.orbit} aria-hidden="true" />
      <div className={styles.top}>
        <div className={styles.westHud}>
          <div className={styles.position}>{airborne ? `In flight · Elevation ${Math.round(y)}` : springRegion(x, z)}
            <br />{marks} marks{cargo ? ` · ${cargo}` : ''}</div>
          <QuestJournal world={world} cameraYaw={yaw} onTrack={scene.track} />
          <InstanceWorkboard tick={world.tick} orchard={orchardWorkOrder(world.book.flags)} freight={lanternWorkOrder(world.book.flags)}
            allocation={crownWorkOrder(world.book)} reserve={marshWorkOrder(world.book)} archive={archiveWorkOrder(world.book)}
            waterShare={waterShareOrder(world.book)} seedStock={mothglassProduction(world.book, world.tick)} />
        </div>
        <details ref={settings} className={styles.settings}>
          <summary>Controls & settings</summary>
          <div className={styles.options}>
            <GraphicsQuality />
            <a href="#/dungeons">Visit the Seven Keepers and change hand gear →</a>
            <p>WASD or arrows move. Shift runs. E interacts. F opens the windframe. Space ascends and C descends.</p>
            <p>Drag or use Q, R and Page Up/Down to orbit. Scroll or use + and − to zoom.</p>
            <button type="button" onClick={scene.camera.center}>Recenter view</button>
            <label><input type="checkbox" checked={guidance} onChange={(event) => setGuidance(event.target.checked)} /> Show path marker</label>
            <label><input type="checkbox" checked={muted} onChange={(event) => setMuted(event.target.checked)} /> Mute water ambience</label>
            <label><input type="checkbox" checked={reduced} onChange={(event) => setReduced(event.target.checked)} /> Reduce motion</label>
            <div className={styles.actions}>
              <button type="button" onClick={() => scene.restart(false)}>Restart full pool</button>
              <button type="button" onClick={() => scene.restart(true)}>Try dry shift</button>
            </div>
          </div>
        </details>
      </div>
      {status === 'loading' && <p className={styles.message} role="status">Loading the spring…</p>}
      {status === 'unavailable' && <div className={styles.message}>
        <p role="status">The view could not start.</p><button type="button" onClick={() => scene.show(view)}>Retry view</button>
      </div>}
      {status === 'ready' && (work ? <section className={benchOpen ? `${styles.work} ${styles.workDock}` : styles.work} aria-label={work.title}>
        <h2>{work.title}</h2><p>{work.detail}</p>
        {world.notice && <p role="status">{world.notice}</p>}
        <div className={styles.actions}>
          {work.choices.map(({ id, label }) => <button type="button" key={id} onClick={() => scene.choose(id)}>{label}</button>)}
          <button type="button" onClick={() => scene.choose('close')}>Close</button>
        </div>
      </section> : <>
        {world.notice && <p className={styles.notice} role="status">{world.notice}</p>}
        <div className={styles.touch} role="group" aria-label="Movement controls">
          {directions.map(([action, title, symbol]) => <button type="button" key={action} aria-label={title}
            data-direction={action} {...hold(controls, action)}>{symbol}</button>)}
          {!airborne && <button type="button" aria-label="Run" data-direction="run" {...hold(controls, 'run')}>Run</button>}
        </div>
        <div className={styles.travel}>
          {airborne ? <div className={styles.actions}>
            <button type="button" {...hold(controls, 'ascend')}>Ascend <kbd>Space</kbd></button>
            <button type="button" {...hold(controls, 'descend')}>Descend <kbd>C</kbd></button>
          </div> : world.freightTrial ? null : <button type="button" onClick={() => controls.tap('launch')}>Fly <kbd>F</kbd></button>}
          <button type="button" disabled={!prompt} onClick={() => controls.tap('interact')}>{prompt ?? 'Interact'} <kbd>E</kbd></button>
        </div>
      </>)}
    </section>
  </main>;
}
