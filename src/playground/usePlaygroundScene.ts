import { useCallback, useEffect, useRef, useState } from 'react';
import { createQualityMonitor, useWorldGraphics } from '../graphics/quality';
import type { MukaebAppearance } from '../character/appearance';
import { createConversationClock } from './conversationClock';
import type { GameControls } from './controls';
import type { SceneRenderer } from './renderers/types';
import { createWorld, stepWorld, WORLD_STEP, type WorldState } from './world';

export type View = 'overhead' | 'perspective';
export type GraphicsStatus = 'loading' | 'ready' | 'unavailable';
type Hud = Pick<WorldState, 'clueSeen' | 'dialogue' | 'cube' | 'gateOpen' | 'complete' | 'prompt' | 'notice'>;

function getHud(world: WorldState): Hud {
  const { clueSeen, dialogue, cube, gateOpen, complete, prompt, notice } = world;
  return { clueSeen, dialogue, cube, gateOpen, complete, prompt, notice };
}

function hudChanged(current: Hud, next: Hud) {
  return current.clueSeen !== next.clueSeen || current.dialogue !== next.dialogue || current.cube !== next.cube
    || current.gateOpen !== next.gateOpen || current.complete !== next.complete || current.prompt !== next.prompt
    || current.notice !== next.notice;
}

const loadView = {
  overhead: () => import('./renderers/overhead'),
  perspective: () => import('./renderers/perspective'),
};

export function usePlaygroundScene(appearance: MukaebAppearance) {
  const host = useRef<HTMLDivElement>(null);
  const world = useRef(createWorld());
  const lastHud = useRef(getHud(world.current));
  const controls = useRef<GameControls | null>(null);
  const elapsed = useRef(0);
  const conversationClock = useRef(createConversationClock<'keeper'>());
  const [playerAppearance] = useState(appearance);
  const [hud, setHud] = useState(lastHud.current);
  const [view, setView] = useState<View>('overhead');
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<GraphicsStatus>('loading');
  const worldQuality = useWorldGraphics();
  const attachControls = useCallback((input: GameControls) => { controls.current = input; }, []);

  useEffect(() => {
    const monitor = createQualityMonitor();
    const element = host.current!;
    const canvasHost = document.createElement('div');
    canvasHost.className = 'game-canvas';
    element.append(canvasHost);
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let active = true;
    let unavailable = false;
    let renderer: SceneRenderer | undefined;
    let frame = 0;
    let previousTime: number | undefined;
    let accumulator = 0;
    setStatus('loading');
    controls.current?.clear();

    function showUnavailable() {
      if (!active || unavailable) return;
      unavailable = true;
      cancelAnimationFrame(frame);
      controls.current?.clear();
      renderer?.destroy();
      renderer = undefined;
      setStatus('unavailable');
    }

    function draw(now: number) {
      if (!active || unavailable || !renderer) return;
      const delta = previousTime === undefined ? 0 : (now - previousTime) / 1000;
      if (!document.hidden && previousTime !== undefined) {
        accumulator += Math.min(delta, .1);
        while (accumulator >= WORLD_STEP) {
          const input = controls.current?.read() ?? { x: 0, z: 0, interact: false };
          world.current = stepWorld(world.current, input);
          elapsed.current += WORLD_STEP;
          accumulator -= WORLD_STEP;
        }
        const next = getHud(world.current);
        if (hudChanged(lastHud.current, next)) {
          lastHud.current = next;
          setHud(next);
        }
      }
      previousTime = document.hidden ? undefined : now;
      try {
        if (!document.hidden) {
          const conversation = conversationClock.current.update(world.current.dialogue ? 'keeper' : null, Math.min(.25, delta));
          if (conversation === null) delete canvasHost.dataset.conversationMs;
          else canvasHost.dataset.conversationMs = String(Math.round(conversation * 1000));
          renderer.draw(world.current, { elapsed: elapsed.current, reducedMotion: motion.matches, conversation });
          monitor(now);
        }
      } catch {
        showUnavailable();
        return;
      }
      frame = requestAnimationFrame(draw);
    }

    async function mount() {
      const module = await loadView[view]();
      if (!active) return;
      const instance = await module.mount(canvasHost, playerAppearance, { onUnavailable: showUnavailable });
      if (!active || unavailable) { instance.destroy(); return; }
      renderer = instance;
      setStatus('ready');
      frame = requestAnimationFrame(draw);
    }

    void mount().catch(showUnavailable);
    return () => {
      active = false;
      cancelAnimationFrame(frame);
      renderer?.destroy();
      canvasHost.remove();
    };
  }, [attempt, playerAppearance, view, worldQuality]);

  return {
    host, hud, view, status, attachControls,
    chooseView(next: View) {
      if (next === view) return;
      controls.current?.clear();
      setView(next);
    },
    retry() { setAttempt((count) => count + 1); },
    restart() {
      world.current = createWorld();
      elapsed.current = 0;
      conversationClock.current.reset();
      lastHud.current = getHud(world.current);
      controls.current?.clear();
      setHud(lastHud.current);
    },
  };
}
