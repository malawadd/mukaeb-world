import { useCallback, useEffect, useRef, useState } from 'react';
import { createQualityMonitor, useWorldGraphics } from '../graphics/quality';
import { equippedGear } from '../profiles/browserKeepers';
import { withGear } from './sim/links';
import type { MukaebAppearance } from '../character/appearance';
import { cameraRelative, createCameraControls } from './cameraInput';
import { districtStart } from './districts/designs';
import { resetJoinedJob, resumeFreight } from './districts/freightResume';
import type { DistrictPreview } from './districts/model';
import { environmentKey, type EnvironmentAppearance } from './environment';
import type { RoamControls } from './input';
import type { BenchmarkMode } from './performance/benchRoutes';
import { createComparison, type ComparisonReport } from './performance/comparison';
import { createPerformanceMeter } from './performance/metrics';
import type { BasinPreferences } from './preferences';
import type { LoadPreset, RoamRenderer, RoamView } from './sceneTypes';
import type { RoamSnapshot } from './sim/types';
import { createRoam, EMPTY_INPUT, ROAM_STEP, stepRoam } from './sim/world';
import { parkBasinVisit, type StoryBasinVisit } from './storyBasinVisit';

type GraphicsStatus = 'loading' | 'ready' | 'unavailable';
const loaders = { perspective: () => import('./renderers/perspective'), overhead: () => import('./renderers/overhead') };

function visibleChange(before: RoamSnapshot, after: RoamSnapshot) {
  return before.zone !== after.zone || before.player.ride !== after.player.ride
    || before.player.gait !== after.player.gait || before.prompt?.label !== after.prompt?.label
    || before.dialogue !== after.dialogue || before.player.health !== after.player.health
    || before.notice !== after.notice || before.sound.nextId !== after.sound.nextId
    || before.field !== after.field || before.magic.selected !== after.magic.selected
    || before.magic.focus !== after.magic.focus || before.magic.cast !== after.magic.cast
    || before.frontier.engaged !== after.frontier.engaged || before.district !== after.district;
}

export function useRoamScene(appearance: MukaebAppearance, preferences: BasinPreferences, environment: EnvironmentAppearance,
  storyVisit?: StoryBasinVisit, onEnterMarket?: (view: RoamView) => void, preview?: DistrictPreview) {
  const host = useRef<HTMLDivElement>(null);
  const [playerAppearance] = useState(appearance);
  const [snapshot, setSnapshot] = useState(() => withGear(storyVisit?.snapshot ?? createRoam('settlement', { preview }), equippedGear()));
  const initialView = storyVisit?.view ?? 'perspective';
  const [request, setRequest] = useState({ view: initialView });
  const [status, setStatus] = useState<GraphicsStatus>('loading');
  const worldQuality = useWorldGraphics();
  const [preset, setPreset] = useState<LoadPreset>('baseline');
  const [report, setReport] = useState<ComparisonReport | null>(null);
  const [live, setLive] = useState(() => createPerformanceMeter().read());
  const [presentedEnvironment, setPresentedEnvironment] = useState<{ key: string; duration: number }>();
  const world = useRef(snapshot);
  const hud = useRef(snapshot);
  const playerView = useRef<RoamView>(initialView);
  const activePreset = useRef<LoadPreset>('baseline');
  const controls = useRef<RoamControls | null>(null);
  const comparison = useRef<ReturnType<typeof createComparison> | null>(null);
  const [camera] = useState(() => {
    if (storyVisit) return storyVisit.camera;
    const startingCamera = createCameraControls();
    if (preview) startingCamera.rotate((districtStart(preview).yaw ?? Math.PI) - Math.PI, 0);
    return startingCamera;
  });
  const pendingChoice = useRef<string | undefined>(undefined);
  const districtPin = useRef(false);
  const freight = useRef({ loaded: false, transferred: false });
  const enterMarket = useRef(onEnterMarket);
  const options = useRef({ ...preferences, environment });
  useEffect(() => { options.current = { ...preferences, environment }; }, [environment, preferences]);
  useEffect(() => { enterMarket.current = onEnterMarket; }, [onEnterMarket]);

  const attach = useCallback((next: RoamControls) => { controls.current = next; }, []);
  const mountView = useCallback((view: RoamView, preserveHeld = false) => {
    if (preserveHeld) controls.current?.prepareViewSwitch();
    else controls.current?.clear();
    camera.setView(view);
    setPresentedEnvironment(undefined);
    setStatus('loading');
    setRequest({ view });
  }, [camera]);

  const finishComparison = useCallback(() => {
    const run = comparison.current;
    if (!run) return;
    setReport(run.report());
    comparison.current = null;
    hud.current = world.current;
    setSnapshot(world.current);
    mountView(playerView.current);
  }, [mountView]);

  useEffect(() => {
    setStatus('loading');
    setPresentedEnvironment(undefined);
    const monitor = createQualityMonitor();
    const container = document.createElement('div');
    const target = host.current!;
    container.className = 'roam-canvas-slot';
    target.append(container);
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const meter = createPerformanceMeter();
    meter.begin(performance.now());
    let renderer: RoamRenderer | undefined;
    let active = true;
    let failed = false;
    let handle = 0;
    let last: number | undefined;
    let lastHud = 0;
    let lastReport = 0;
    let lastZone = (comparison.current?.world ?? world.current).zone;
    let lastPreset = activePreset.current;
    let lastQuality = options.current.experimental;
    let requestedEnvironment: EnvironmentAppearance | undefined;
    let environmentStarted = 0;
    let environmentPending = true;
    let accumulator = 0;
    let ready = false;
    const startup = window.setTimeout(() => unavailable('stalled'), 18_000);

    function disposeRenderer() {
      const attached = renderer;
      renderer = undefined;
      try { attached?.destroy(); }
      catch { container.replaceChildren(); }
    }

    function unavailable(reason: 'graphics-lost' | 'stalled' = 'graphics-lost') {
      if (!active || failed) return;
      failed = true;
      clearTimeout(startup);
      cancelAnimationFrame(handle);
      controls.current?.clear();
      disposeRenderer();
      const run = comparison.current;
      if (run) {
        run.end(reason);
        finishComparison();
      } else setStatus('unavailable');
    }

    function frame(now: number) {
      if (!active || failed || !renderer) return;
      if (document.hidden) {
        last = undefined;
        handle = requestAnimationFrame(frame);
        return;
      }

      const run = comparison.current;
      if (run && run.view !== request.view) return;
      if (last === undefined) {
        meter.skipElapsed();
        run?.skipElapsed();
      }
      if (lastPreset !== activePreset.current || lastQuality !== options.current.experimental) {
        lastPreset = activePreset.current;
        lastQuality = options.current.experimental;
        meter.begin(now);
      }
      accumulator += last !== undefined && (ready || run) ? Math.min(.10, (now - last) / 1000) : 0;
      last = now;
      while (accumulator >= ROAM_STEP) {
        if (run) run.step();
        else {
          const input = cameraRelative(controls.current?.read() ?? EMPTY_INPUT, camera.read().yaw);
          const choice = pendingChoice.current;
          pendingChoice.current = undefined;
          world.current = stepRoam(world.current, choice ? { ...input, districtChoice: choice } : input);
          if (storyVisit && world.current.marketGate === 'requested' && enterMarket.current) {
            controls.current?.clear();
            parkBasinVisit(storyVisit, world.current, playerView.current);
            enterMarket.current(playerView.current);
            return;
          }
        }
        accumulator -= ROAM_STEP;
      }
      const current = run?.world ?? world.current;
      const zoneChanged = current.zone !== lastZone;
      if (zoneChanged) {
        meter.beginTransition(now);
        lastZone = current.zone;
      }
      try {
        const drawStarted = performance.now();
        const environment = run?.environment ?? options.current.environment;
        if (environment !== requestedEnvironment || zoneChanged) {
          requestedEnvironment = environment;
          environmentStarted = drawStarted;
          environmentPending = true;
        }
        const counts = renderer.draw(current, {
          elapsed: current.tick * ROAM_STEP, reducedMotion: options.current.reduced || motion.matches, load: activePreset.current,
          camera: run?.camera ?? camera.read(), experimental: options.current.experimental, environment,
          districtPin: districtPin.current && !run,
          districtCargoLoaded: freight.current.loaded && !run, districtCargoTransferred: freight.current.transferred && !run,
        });
        if (failed) return;
        const presentedAt = performance.now();
        const drawMs = presentedAt - drawStarted;
        meter.recordFrame(now, counts, presentedAt, drawMs);
        if (!run && !environmentPending) monitor(now);
        if (zoneChanged && counts.environmentReady === false) setPresentedEnvironment(undefined);
        if (environmentPending && counts.environmentReady !== false) {
          environmentPending = false;
          setPresentedEnvironment({ key: environmentKey(environment), duration: Math.round(presentedAt - environmentStarted) });
        }
        if (!ready && !environmentPending) {
          ready = true;
          clearTimeout(startup);
          setStatus('ready');
        }
        if (run) {
          run.recordFrame(now, counts, presentedAt, drawMs);
          if (!run.active) { finishComparison(); return; }
          if (run.view !== request.view) {
            setReport(run.report());
            mountView(run.view);
            return;
          }
          if (run.world.tick < current.tick) accumulator = 0;
        }
      } catch {
        unavailable();
        return;
      }

      if (now - lastHud >= 120 || visibleChange(hud.current, current)) {
        lastHud = now;
        hud.current = current;
        setSnapshot(current);
      }
      if (now - lastReport >= 400) {
        lastReport = now;
        setLive(meter.read());
        if (run) setReport(run.report());
      }
      handle = requestAnimationFrame(frame);
    }

    async function mount() {
      const module = await loaders[request.view]();
      if (!active) return;
      const instance = await module.mount(container, playerAppearance, { onUnavailable: unavailable, gear: world.current.player.gear });
      if (!active || failed) { instance.destroy(); return; }
      renderer = instance;
      handle = requestAnimationFrame(frame);
    }

    void mount().catch(() => unavailable());
    return () => {
      active = false;
      clearTimeout(startup);
      cancelAnimationFrame(handle);
      disposeRenderer();
      container.remove();
    };
  }, [camera, finishComparison, mountView, playerAppearance, request, storyVisit, worldQuality]);

  return {
    host, status, snapshot, view: request.view, preset, live, report, attach, camera,
    comparing: comparison.current !== null,
    chooseWork(id: string) { pendingChoice.current = id; },
    pinDistrict(enabled: boolean) { districtPin.current = enabled; },
    markFreight(loaded: boolean, received: boolean) { freight.current = { loaded, transferred: loaded || received }; },
    resumeFreight(stage: 'packed' | 'weighed') {
      world.current = resumeFreight(world.current, stage);
      camera.center();
    },
    reopenHarvest() { world.current = resetJoinedJob(world.current, 'flats'); },
    retry() { mountView(request.view); },
    chooseView(view: RoamView) {
      if (comparison.current || view === request.view) return;
      playerView.current = view;
      mountView(view, true);
    },
    choosePreset(next: LoadPreset) {
      if (comparison.current) return;
      activePreset.current = next;
      setPreset(next);
    },
    reset() {
      if (comparison.current) return;
      controls.current?.clear();
      pendingChoice.current = undefined;
      world.current = withGear(createRoam('settlement', { marketGate: !!storyVisit, preview }), snapshot.player.gear ?? 'bare');
      hud.current = world.current;
      setSnapshot(world.current);
    },
    compare(mode: BenchmarkMode) {
      if (comparison.current || status !== 'ready') return;
      const run = createComparison(activePreset.current, performance.now(), mode, options.current.experimental, options.current.environment, preview);
      comparison.current = run;
      setReport(run.report());
      mountView(run.view);
    },
    stop() {
      comparison.current?.end('stopped');
      finishComparison();
    },
    presentedEnvironment,
  };
}
