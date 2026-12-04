import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { appearanceKey, type MukaebAppearance } from '../character/appearance';
import type { PreviewFrame, PreviewRenderer, PreviewView } from './stageTypes';
import styles from './preview.module.css';

const loadView = {
  sprites: () => import('./spriteStage'),
  mesh: () => import('./meshStage'),
};

export function useAnimationStage(view: PreviewView, appearance: MukaebAppearance, frame: PreviewFrame) {
  const host = useRef<HTMLDivElement>(null);
  const latestFrame = useRef(frame);
  const [attempt, setAttempt] = useState(0);
  const [mounted, setMounted] = useState<{ key: string; renderer: PreviewRenderer }>();
  const [failed, setFailed] = useState('');
  const key = `${appearanceKey(appearance)}:${view}:${attempt}`;
  const renderer = mounted?.key === key ? mounted.renderer : undefined;
  const ready = Boolean(renderer && failed !== key);

  useLayoutEffect(() => {
    latestFrame.current = frame;
    if (ready) renderer?.draw(frame);
  }, [ready, renderer, frame.clip, frame.frame, frame.direction, frame.effect]);

  useEffect(() => {
    const container = host.current;
    if (!container) return;
    const layer = document.createElement('div');
    layer.className = styles.canvas;
    container.append(layer);
    let disposed = false;
    let unavailable = false;
    let activeRenderer: PreviewRenderer | undefined;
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
      const { mount } = await loadView[view]();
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
  }, [appearance, key, view]);

  return {
    host, ready,
    status: failed === key ? 'unavailable' : ready ? 'ready' : 'loading',
    retry: () => setAttempt((count) => count + 1),
  };
}
