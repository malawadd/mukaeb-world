import { useCallback, useEffect, useRef, useState } from 'react';
import type { MukaebAppearance } from '../character/appearance';
import type { GameControls } from '../playground/controls';
import { WORLD_STEP } from '../playground/world';
import type { LabRenderer } from './labRender';
import { createLabWorld, stepLab, type CourierRoute, type LabState, type LabStationId } from './labWorld';

const views = {
  overhead: () => import('./labOverhead'),
  perspective: () => import('./labPerspective'),
};

export type LabView = keyof typeof views;

function hud({ nearby, open, route, seals }: LabState) {
  return { nearby, open, route, seals };
}

export function useLabScene(appearance: MukaebAppearance) {
  const current = useRef<LabState>(createLabWorld());
  const timestamp = useRef(0);
  const advice = useRef<{ station: LabStationId; key: string; text: string; startedAt: number } | null>(null);
  const map = useRef<HTMLDivElement>(null);
  const input = useRef<GameControls | null>(null);
  const [player] = useState(appearance);
  const [nearby, setNearby] = useState(() => hud(current.current));
  const [view, setView] = useState<LabView>('overhead');
  const [request, setRequest] = useState(0);
  const [status, setStatus] = useState<'loading' | 'ready' | 'unavailable'>('loading');

  const apply = useCallback((next: LabState) => {
    const previous = current.current;
    current.current = next;
    if (previous.nearby !== next.nearby || previous.open !== next.open || previous.seals !== next.seals || previous.route !== next.route) {
      setNearby(hud(next));
    }
  }, []);
  const setRoute = useCallback((route: CourierRoute) => { apply({ ...current.current, route, seals: [] }); }, [apply]);
  const setDialogue = useCallback((station: LabStationId | undefined, key: string | undefined, text: string | undefined) => {
    if (!station || !key || !text) advice.current = null;
    else if (advice.current?.key !== key) advice.current = { station, key, text, startedAt: timestamp.current };
  }, []);

  useEffect(() => {
    const host = map.current!;
    const target = document.createElement('div');
    target.className = 'game-canvas';
    host.append(target);
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    let alive = true, unavailable = false;
    let renderer: LabRenderer | undefined;
    let frame = 0, balance = 0;
    let previous: number | undefined;
    let lastX: number | undefined, lastZ: number | undefined;
    setStatus('loading');
    input.current?.clear();

    function fail() {
      if (!alive || unavailable) return;
      unavailable = true;
      cancelAnimationFrame(frame);
      renderer?.destroy();
      renderer = undefined;
      input.current?.clear();
      setStatus('unavailable');
    }

    function draw(now: number) {
      if (!alive || unavailable || !renderer) return;
      if (!document.hidden) {
        if (previous !== undefined) balance += Math.min(.2, (now - previous) / 1000);
        previous = now;
        while (balance >= WORLD_STEP) {
          const movement = input.current?.read() ?? { x: 0, z: 0, interact: false };
          apply(stepLab(current.current, movement, WORLD_STEP));
          timestamp.current += WORLD_STEP;
          balance -= WORLD_STEP;
        }
        const { x, z } = current.current.player;
        if (lastX !== x || lastZ !== z) {
          target.dataset.labX = String(x);
          target.dataset.labZ = String(z);
          lastX = x;
          lastZ = z;
        }
        try {
          const line = advice.current;
          const speech = line && line.station === current.current.open
            ? { text: line.text, seconds: timestamp.current - line.startedAt } : undefined;
          renderer.draw(current.current, { elapsed: timestamp.current, reducedMotion: preference.matches, speech });
        } catch {
          fail();
          return;
        }
      } else previous = undefined;
      frame = requestAnimationFrame(draw);
    }

    async function mount() {
      const scene = await views[view]();
      if (!alive) return;
      const instance = await scene.mount(target, player, { onUnavailable: fail });
      if (!alive || unavailable) { instance.destroy(); return; }
      renderer = instance;
      setStatus('ready');
      frame = requestAnimationFrame(draw);
    }

    void mount().catch(fail);
    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      renderer?.destroy();
      target.remove();
    };
  }, [apply, player, request, view]);

  return {
    map, input, status, view, ...nearby,
    switchView(next: LabView) { input.current?.clear(); setView(next); },
    retry() { setRequest((attempt) => attempt + 1); },
    close() { input.current?.clear(); apply({ ...current.current, open: null }); },
    setRoute, setDialogue,
  };
}
