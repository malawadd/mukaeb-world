import { useEffect, useRef, useState } from 'react';
import { createQualityMonitor, useWorldGraphics } from '../../graphics/quality';
import type { MukaebAppearance } from '../../character/appearance';
import { cameraRelative, createCameraControls } from '../../free-roam/cameraInput';
import type { RoamView } from '../../free-roam/sceneTypes';
import type { RoamControls } from '../../free-roam/input';
import type { PropGroup } from '../../free-roam/renderers/storybookKit';
import type { Player, RoamInput } from '../../free-roam/sim/types';
import type { SpringRenderer, SpringScenery } from '../rendererTypes';

const mounts = { perspective: () => import('../renderers/perspective'), overhead: () => import('../renderers/overhead') };
const stride = 1 / 60;

type ExpeditionState = { tick: number; room: string; epoch: number; player: Player; cleared: boolean };
export type ExpeditionRules<State extends ExpeditionState> = {
  create(dry: boolean): State;
  step(previous: State, input: RoamInput, scene: SpringScenery): State;
  scenery(room: State['room']): SpringScenery;
  effects(world: State, reduced: boolean): PropGroup[];
};

export function useExpeditionScene<State extends ExpeditionState>(appearance: MukaebAppearance, startingView: RoamView, dry: boolean,
  reduced: boolean, onReturn: (cleared: boolean, state: State) => void, rules: ExpeditionRules<State>) {
  const surface = useRef<HTMLDivElement>(null), controls = useRef<RoamControls>(null);
  const [camera] = useState(() => {
    const instance = createCameraControls();
    instance.setView(startingView);
    return instance;
  });
  const [snapshot, setSnapshot] = useState(() => rules.create(dry));
  const [request, setRequest] = useState({ view: startingView });
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading');
  const current = useRef(snapshot), appearanceOnEntry = useRef(appearance);
  const returnRef = useRef(onReturn);
  returnRef.current = onReturn;
  const { room, epoch } = snapshot;
  const worldQuality = useWorldGraphics();

  useEffect(() => {
    const host = surface.current;
    if (!host) return;
    setStatus('loading');
    const monitor = createQualityMonitor();
    const stage = document.createElement('div');
    stage.className = 'roam-canvas-slot';
    host.append(stage);
    const scenery = rules.scenery(room);
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let active = true, ready = false, renderer: SpringRenderer | undefined;
    let frame = 0, hud = 0, carry = 0, previous: number | undefined;
    const timeout = window.setTimeout(unavailable, 18000);

    function unavailable() {
      if (!active) return;
      active = false;
      clearTimeout(timeout);
      cancelAnimationFrame(frame);
      renderer?.destroy();
      renderer = undefined;
      controls.current?.clear();
      setStatus('unavailable');
    }

    function draw(now: number) {
      if (!active || !renderer) return;
      if (document.hidden) { previous = undefined; frame = requestAnimationFrame(draw); return; }
      const angle = camera.read();
      if (ready && previous !== undefined) carry += Math.min(.1, (now - previous) / 1000);
      previous = now;
      while (carry >= stride) {
        const input = controls.current?.read();
        carry -= stride;
        if (!input) continue;
        if (current.current.cleared && input.interact) { returnRef.current(true, current.current); return; }
        const movement = current.current.player.ride === 'driver' ? input : cameraRelative(input, angle.yaw);
        current.current = rules.step(current.current, movement, scenery);
        if (current.current.epoch !== epoch) {
          setStatus('loading');
          controls.current?.clear();
          camera.center();
          setSnapshot(current.current);
          return;
        }
      }
      const world = current.current;
      const eased = reduced || motion.matches;
      try {
        const effects = rules.effects(world, eased);
        renderer.draw(world.player, { elapsed: world.tick * stride, load: 'baseline', reducedMotion: eased, camera: angle }, effects);
      } catch { unavailable(); return; }
      monitor(now);
      if (!ready) { clearTimeout(timeout); setStatus('ready'); ready = true; }
      if (now - hud > 65) { hud = now; setSnapshot(world); }
      frame = requestAnimationFrame(draw);
    }

    void (async () => {
      const module = await mounts[request.view]();
      if (!active) return;
      const mounted = await module.mount(stage, appearanceOnEntry.current, scenery, unavailable);
      if (!active) { mounted.destroy(); return; }
      renderer = mounted;
      frame = requestAnimationFrame(draw);
    })().catch(unavailable);
    return () => {
      active = false;
      clearTimeout(timeout);
      cancelAnimationFrame(frame);
      renderer?.destroy();
      stage.remove();
    };
  }, [camera, epoch, reduced, request, room, rules, worldQuality]);

  return { surface, controls, camera, status, snapshot, view: request.view,
    leave() { returnRef.current(current.current.cleared, current.current); },
    show(view: RoamView) {
      if (request.view === view && status !== 'unavailable') return;
      controls.current?.prepareViewSwitch();
      camera.setView(view);
      setStatus('loading');
      setRequest({ view });
    },
  };
}
