import { useEffect, useRef, useState } from 'react';
import { createQualityMonitor, useWorldGraphics } from '../graphics/quality';
import { equippedGear } from '../profiles/browserKeepers';
import { appearanceKey, type MukaebAppearance } from '../character/appearance';
import { cameraRelative, createCameraControls } from '../free-roam/cameraInput';
import type { RoamControls } from '../free-roam/input';
import type { RoamView } from '../free-roam/sceneTypes';
import type { SpringRenderer } from './rendererTypes';
import { springScenery } from './scenery';
import { springEffects } from './sceneEffects';
import { marshFirstDrawBeds, marshFirstDrawBench } from './quest/marshFirstDraw';
import { springHeightAt } from './terrain';
import { chooseSpring, createSpring, resumeSpring, returnFromVault, SPRING_STEP, stepSpring, type SpringChoice, type SpringWorld } from './simulation';
import { restoreQuestBook, saveQuestBook } from './quest/questSave';
import { advanceOrchardCheckpoint, type OrchardCheckpoint } from './quest/orchardCheckpoint';
import { advanceLanternCheckpoint, type LanternCheckpoint } from './quest/lanternCheckpoint';
import { advanceLoomCheckpoint, type LoomCheckpoint } from './quest/loomCheckpoint';
import { advanceGorgeCheckpoint, type GorgeCheckpoint } from './quest/gorgeCheckpoint';
import { advanceAshglassCheckpoint, type AshglassCheckpoint } from './quest/ashglassCheckpoint';
import { advanceCrownCheckpoint, type CrownCheckpoint } from './quest/crownCheckpoint';
import { advanceUndertowCheckpoint, type UndertowCheckpoint } from './quest/undertowCheckpoint';
import { advanceMarshCheckpoint, type MarshCheckpoint } from './quest/marshCheckpoint';
import type { HollowCheckpoint } from './dungeon/hollowBell';
import type { ThreadglassCheckpoint } from './dungeon/threadglass';
import type { CommonDrawCheckpoint } from './dungeon/commonDrawCheckpoint';
import type { MothglassCheckpoint } from './dungeon/mothglassState';
import { withCommonDrawCheckpoint, withHollowCheckpoint, withMothglassCheckpoint, withThreadglassCheckpoint } from './lateExpeditionCheckpoints';

const mounts = {
  perspective: () => import('./renderers/perspective'),
  overhead: () => import('./renderers/overhead'),
};
type Status = 'loading' | 'ready' | 'unavailable';

function workFocus(world: SpringWorld) {
  if (!world.opened || world.questEncounter?.site !== marshFirstDrawBench.id) return;
  const bed = marshFirstDrawBeds[world.book.flags.marshNursery ? 0 : 1];
  const x = bed.x * .61 + marshFirstDrawBench.x * .39, z = bed.z * .61 + marshFirstDrawBench.z * .39;
  return { x, z, y: springHeightAt(x, z) };
}

function withLanternCheckpoint(world: SpringWorld, checkpoint?: LanternCheckpoint) {
  if (!checkpoint || world.inVault !== 'lantern-spur' || world.book.flags.lanternCleared) return world;
  const lanternCheckpoint = advanceLanternCheckpoint(world.book.lanternCheckpoint, checkpoint);
  return lanternCheckpoint === world.book.lanternCheckpoint ? world : { ...world, book: { ...world.book, lanternCheckpoint } };
}

function withLoomCheckpoint(world: SpringWorld, checkpoint?: LoomCheckpoint) {
  if (!checkpoint || world.inVault !== 'glass-loom' || world.book.flags.loomCleared) return world;
  const loomCheckpoint = advanceLoomCheckpoint(world.book.loomCheckpoint, checkpoint);
  return loomCheckpoint === world.book.loomCheckpoint ? world : { ...world, book: { ...world.book, loomCheckpoint } };
}

function withGorgeCheckpoint(world: SpringWorld, checkpoint: GorgeCheckpoint) {
  if (world.inVault !== 'wicker-gorge' || world.book.flags.gorgeCleared) return world;
  const gorgeCheckpoint = advanceGorgeCheckpoint(world.book.gorgeCheckpoint, checkpoint);
  return gorgeCheckpoint === world.book.gorgeCheckpoint ? world : { ...world, book: { ...world.book, gorgeCheckpoint } };
}

function withAshglassCheckpoint(world: SpringWorld, checkpoint: AshglassCheckpoint) {
  if (world.inVault !== 'ashglass' || world.book.flags.kilnCleared) return world;
  const ashglassCheckpoint = advanceAshglassCheckpoint(world.book.ashglassCheckpoint, checkpoint);
  return ashglassCheckpoint === world.book.ashglassCheckpoint ? world : { ...world, book: { ...world.book, ashglassCheckpoint } };
}

function withCrownCheckpoint(world: SpringWorld, checkpoint: CrownCheckpoint) {
  if (world.inVault !== 'silt-crown' || world.book.flags.crownCleared) return world;
  const crownCheckpoint = advanceCrownCheckpoint(world.book.crownCheckpoint, checkpoint);
  return crownCheckpoint === world.book.crownCheckpoint ? world : { ...world, book: { ...world.book, crownCheckpoint } };
}

function withUndertowCheckpoint(world: SpringWorld, checkpoint: UndertowCheckpoint) {
  if (world.inVault !== 'undertow' || world.book.flags.vaultCleared) return world;
  const undertowCheckpoint = advanceUndertowCheckpoint(world.book.undertowCheckpoint, checkpoint);
  return undertowCheckpoint === world.book.undertowCheckpoint ? world : { ...world, book: { ...world.book, undertowCheckpoint } };
}

function withMarshCheckpoint(world: SpringWorld, checkpoint: MarshCheckpoint) {
  if (world.inVault !== 'first-light' || world.book.flags.marshCleared) return world;
  const marshCheckpoint = advanceMarshCheckpoint(world.book.marshCheckpoint, checkpoint);
  return marshCheckpoint === world.book.marshCheckpoint ? world : { ...world, book: { ...world.book, marshCheckpoint } };
}

export function useSpringScene(appearance: MukaebAppearance, reduced: boolean, guidance: boolean) {
  const surface = useRef<HTMLDivElement>(null);
  const controls = useRef<RoamControls | null>(null);
  const latest = useRef({ reduced, guidance });
  latest.current = { reduced, guidance };
  const [camera] = useState(createCameraControls);
  const [request, setRequest] = useState({ view: 'perspective' as RoamView });
  const [status, setStatus] = useState<Status>('loading');
  const characterKey = appearanceKey(appearance);
  const [snapshot, setSnapshot] = useState(() => resumeSpring(restoreQuestBook(characterKey)));
  const world = useRef(snapshot);
  const lastPublished = useRef(snapshot);
  const suspended = snapshot.inVault;

  useEffect(() => { saveQuestBook(characterKey, snapshot.book); }, [characterKey, snapshot.book]);

  function publish(next: SpringWorld) {
    world.current = next;
    lastPublished.current = next;
    setSnapshot(next);
  }

  const appearanceOnEntry = useRef(appearance);
  const [gear] = useState(equippedGear);
  const worldQuality = useWorldGraphics();
  useEffect(() => {
    if (suspended) return;
    const target = surface.current;
    if (!target) return;
    setStatus('loading');
    const monitor = createQualityMonitor();
    const stage = document.createElement('div');
    stage.className = 'roam-canvas-slot';
    target.append(stage);
    let active = true, failed = false, ready = false, handle = 0, last: number | undefined;
    let carry = 0, lastHud = 0;
    let renderer: SpringRenderer | undefined;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const timeout = window.setTimeout(unavailable, 18_000);

    function unavailable() {
      if (!active || failed) return;
      failed = true;
      clearTimeout(timeout);
      cancelAnimationFrame(handle);
      controls.current?.clear();
      renderer?.destroy();
      renderer = undefined;
      setStatus('unavailable');
    }

    function paint(now: number) {
      if (!active || failed || !renderer) return;
      if (document.hidden) {
        last = undefined;
        handle = requestAnimationFrame(paint);
        return;
      }
      const currentCamera = camera.read();
      carry += last === undefined || !ready ? 0 : Math.min(.1, (now - last) / 1000);
      last = now;
      while (carry >= SPRING_STEP) {
        const input = controls.current?.read();
        if (input) world.current = stepSpring(world.current, cameraRelative(input, currentCamera.yaw));
        carry -= SPRING_STEP;
      }
      const current = world.current, prior = lastPublished.current;
      const eased = latest.current.reduced || motion.matches;
      try {
        renderer.draw(current.player, { elapsed: current.tick * SPRING_STEP, load: 'baseline', reducedMotion: eased, camera: currentCamera,
          workFocus: workFocus(current) },
          springEffects(current, eased, latest.current.guidance));
      } catch {
        unavailable();
        return;
      }
      if (!failed) monitor(now);
      if (!ready && !failed) {
        ready = true;
        clearTimeout(timeout);
        setStatus('ready');
      }
      if (current.inVault !== prior.inVault || current.opened !== prior.opened || current.notice !== prior.notice || current.player.ride !== prior.player.ride || now - lastHud > 73) {
        lastHud = now;
        lastPublished.current = current;
        setSnapshot(current);
      }
      handle = requestAnimationFrame(paint);
    }

    async function mount() {
      const module = await mounts[request.view]();
      if (!active || failed) return;
      const mounted = await module.mount(stage, appearanceOnEntry.current, springScenery, unavailable, gear);
      if (!active || failed) { mounted.destroy(); return; }
      renderer = mounted;
      handle = requestAnimationFrame(paint);
    }

    void mount().catch(unavailable);
    return () => {
      active = false;
      clearTimeout(timeout);
      cancelAnimationFrame(handle);
      renderer?.destroy();
      stage.remove();
    };
  }, [camera, request, suspended, worldQuality]);

  return {
    surface, snapshot, status, view: request.view, camera, controls, gear,
    choose(choice: SpringChoice) { publish(chooseSpring(world.current, choice)); },
    leaveVault(cleared: boolean, lantern?: LanternCheckpoint) {
      setStatus('loading'); publish(returnFromVault(withLanternCheckpoint(world.current, lantern), cleared));
    },
    leaveUndertow(cleared: boolean, checkpoint: UndertowCheckpoint) {
      setStatus('loading'); publish(returnFromVault(withUndertowCheckpoint(world.current, checkpoint), cleared));
    },
    checkpointUndertow(checkpoint: UndertowCheckpoint) {
      const next = withUndertowCheckpoint(world.current, checkpoint);
      if (next !== world.current) publish(next);
    },
    leaveMarsh(cleared: boolean, checkpoint: MarshCheckpoint) {
      setStatus('loading'); publish(returnFromVault(withMarshCheckpoint(world.current, checkpoint), cleared));
    },
    checkpointMarsh(checkpoint: MarshCheckpoint) {
      const next = withMarshCheckpoint(world.current, checkpoint);
      if (next !== world.current) publish(next);
    },
    leaveHollow(cleared: boolean, checkpoint?: HollowCheckpoint) {
      setStatus('loading'); publish(returnFromVault(withHollowCheckpoint(world.current, checkpoint), cleared));
    },
    checkpointHollow(checkpoint: HollowCheckpoint) {
      const next = withHollowCheckpoint(world.current, checkpoint);
      if (next !== world.current) publish(next);
    },
    leaveThreadglass(cleared: boolean, checkpoint?: ThreadglassCheckpoint) {
      setStatus('loading'); publish(returnFromVault(withThreadglassCheckpoint(world.current, checkpoint), cleared));
    },
    checkpointThreadglass(checkpoint: ThreadglassCheckpoint) {
      const next = withThreadglassCheckpoint(world.current, checkpoint);
      if (next !== world.current) publish(next);
    },
    leaveCommonDraw(cleared: boolean, checkpoint?: CommonDrawCheckpoint) {
      setStatus('loading'); publish(returnFromVault(withCommonDrawCheckpoint(world.current, checkpoint), cleared));
    },
    checkpointCommonDraw(checkpoint: CommonDrawCheckpoint) {
      const next = withCommonDrawCheckpoint(world.current, checkpoint);
      if (next !== world.current) publish(next);
    },
    leaveMothglass(cleared: boolean, checkpoint?: MothglassCheckpoint) {
      setStatus('loading'); publish(returnFromVault(withMothglassCheckpoint(world.current, checkpoint), cleared));
    },
    checkpointMothglass(checkpoint: MothglassCheckpoint) {
      const next = withMothglassCheckpoint(world.current, checkpoint);
      if (next !== world.current) publish(next);
    },
    leaveLoom(cleared: boolean, checkpoint: LoomCheckpoint) {
      setStatus('loading'); publish(returnFromVault(withLoomCheckpoint(world.current, checkpoint), cleared));
    },
    checkpointLoom(checkpoint: LoomCheckpoint) {
      const next = withLoomCheckpoint(world.current, checkpoint);
      if (next !== world.current) publish(next);
    },
    leaveGorge(cleared: boolean, checkpoint: GorgeCheckpoint) {
      setStatus('loading'); publish(returnFromVault(withGorgeCheckpoint(world.current, checkpoint), cleared));
    },
    checkpointGorge(checkpoint: GorgeCheckpoint) {
      const next = withGorgeCheckpoint(world.current, checkpoint);
      if (next !== world.current) publish(next);
    },
    leaveCrown(cleared: boolean, checkpoint: CrownCheckpoint) {
      setStatus('loading'); publish(returnFromVault(withCrownCheckpoint(world.current, checkpoint), cleared));
    },
    checkpointCrown(checkpoint: CrownCheckpoint) {
      const next = withCrownCheckpoint(world.current, checkpoint);
      if (next !== world.current) publish(next);
    },
    leaveAshglass(cleared: boolean, checkpoint: AshglassCheckpoint) {
      setStatus('loading'); publish(returnFromVault(withAshglassCheckpoint(world.current, checkpoint), cleared));
    },
    checkpointAshglass(checkpoint: AshglassCheckpoint) {
      const next = withAshglassCheckpoint(world.current, checkpoint);
      if (next !== world.current) publish(next);
    },
    checkpointLantern(checkpoint: LanternCheckpoint) {
      const next = withLanternCheckpoint(world.current, checkpoint);
      if (next !== world.current) publish(next);
    },
    checkpointOrchard(checkpoint: OrchardCheckpoint) {
      const current = world.current;
      if (current.inVault !== 'orchard-below' || current.book.flags.orchardCleared) return;
      const orchardCheckpoint = advanceOrchardCheckpoint(current.book.orchardCheckpoint, checkpoint);
      if (orchardCheckpoint !== current.book.orchardCheckpoint) publish({ ...current, book: { ...current.book, orchardCheckpoint } });
    },
    restart(dry: boolean) { controls.current?.clear(); camera.center(); publish(createSpring(dry, world.current.book)); },
    track(quest: string) { publish({ ...world.current, notice: '', book: { ...world.current.book, tracked: quest } }); },
    show(view: RoamView) {
      if (request.view === view && status !== 'unavailable') return;
      controls.current?.prepareViewSwitch();
      camera.setView(view);
      setStatus('loading');
      setRequest({ view });
    },
  };
}
