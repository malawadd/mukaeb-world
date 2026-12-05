import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { appearanceKey, type MukaebAppearance } from '../character/appearance';
import type { PreviewFrame, PreviewView } from './stageTypes';
import styles from './preview.module.css';

const loadView = {
  sprites: () => import('./spriteStage'),
  mesh: () => import('./meshStage'),
};

export function useAnimationStage(view: PreviewView, appearance: MukaebAppearance, frame: PreviewFrame) {
  return usePreviewStage(view, appearance, frame, loadView);
}

type Renderer<Frame> = { draw(frame: Frame): void; destroy(): void };
type LoadView<Frame> = Record<PreviewView, () => Promise<{
  mount(element: HTMLElement, appearance: MukaebAppearance, onUnavailable: () => void): Promise<Renderer<Frame>>;
}>>;

export function usePreviewStage<Frame>(view: PreviewView, appearance: MukaebAppearance, frame: Frame, loaders: LoadView<Frame>) {
  const host = useRef<HTMLDivElement>(null);
  const latestFrame = useRef(frame);
  const [attempt, setAttempt] = useState(0);
  const key = useMemo(() => ({ appearance: appearanceKey(appearance), view, attempt }), [appearance, view, attempt]);
  const [mounted, setMounted] = useState<{ key: typeof key; renderer: Renderer<Frame> }>();
  const [failed, setFailed] = useState<typeof key>();
  const renderer = mounted?.key === key ? mounted.renderer : undefined;
  const ready = Boolean(renderer && failed !== key);

  useLayoutEffect(() => {
    latestFrame.current = frame;
    if (ready) renderer?.draw(frame);
  }, [ready, renderer, frame]);

  useEffect(() => {
    const container = host.current;
    if (!container) return;
    const layer = document.createElement('div');
    layer.className = styles.canvas;
    container.append(layer);
    let disposed = false;
    let unavailable = false;
    let activeRenderer: Renderer<Frame> | undefined;
    let animationRequest = 0;

    function fail() {
      unavailable = true;
      if (!disposed) setFailed(key);
    }

    const resize = new ResizeObserver(() => {
      cancelAnimationFrame(animationRequest);
      animationRequest = requestAnimationFrame(() => {
        if (!disposed && !unavailable) activeRenderer?.draw(latestFrame.current);
      });
    });

    async function start() {
      const { mount } = await loaders[view]();
      if (disposed) return;
      const instance = await mount(layer, appearance, fail);
      if (disposed || unavailable) {
        instance.destroy();
        return;
      }
      activeRenderer = instance;
      resize.observe(layer);
      setMounted({ key, renderer: instance });
    }

    void start().catch(fail);
    return () => {
      disposed = true;
      resize.disconnect();
      cancelAnimationFrame(animationRequest);
      activeRenderer?.destroy();
      layer.remove();
    };
  }, [appearance, key, loaders, view]);

  return {
    host, ready,
    status: failed === key ? 'unavailable' : ready ? 'ready' : 'loading',
    retry: () => setAttempt((count) => count + 1),
  };
}
