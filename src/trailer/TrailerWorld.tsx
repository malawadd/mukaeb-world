import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { mount } from '../free-roam/renderers/perspective';
import { RoamHeader } from '../free-roam/RoamHud';
import styles from '../free-roam/roam.module.css';
import type { RoamSnapshot } from '../free-roam/sim/types';
import { trailerAppearance } from './appearance';
import { TrailerWorldHud } from './TrailerWorldHud';
import { createWorldTake, worldTakes } from './worldTakes';

type CaptureFrame = { frame: number; jpeg?: string };
type CaptureApi = {
  shots(): { id: string; duration: number }[];
  frame(read?: boolean): CaptureFrame;
  evidence(): unknown;
};

declare global {
  interface Window { mukaebTrailerWorld?: CaptureApi }
}

export function TrailerWorld() {
  const scene = useRef<HTMLDivElement>(null);
  const [query] = useState(() => new URLSearchParams(location.search));
  const [status, setStatus] = useState('loading');
  const [snapshot, setSnapshot] = useState<RoamSnapshot | null>(null);
  const hud = query.get('hud') === '1';
  useEffect(() => {
    const host = scene.current;
    if (!host) return;
    let active = true;
    let release: (() => void) | undefined;
    let handle = 0;
    const firstShot = query.get('shot') ?? 'caravan';

    let unavailable = false;
    const onUnavailable = () => { unavailable = true; if (active) setStatus('unavailable'); };
    // StrictMode can cancel the first mount before it allocates shared Pixi resources.
    handle = requestAnimationFrame(() => void mount(host, trailerAppearance, { onUnavailable }).then((renderer) => {
      if (!active) { renderer.destroy(); return; }
      release = renderer.destroy;
      if (!host.querySelector('canvas')) throw new Error('Capture canvas unavailable');
      const canvas = host.querySelector('canvas')!;
      let take = createWorldTake(firstShot, 30, hud);
      take.warm(renderer);
      if (unavailable) return;
      if (hud) setSnapshot(take.snapshot());
      window.mukaebTrailerWorld = {
        shots: () => worldTakes.map(({ id, duration }) => ({ id, duration })),
        frame(read = true) {
          const frame = take.draw(renderer);
          if (unavailable) throw new Error('The graphics context was lost during the take.');
          if (hud) flushSync(() => setSnapshot(take.snapshot()));
          return read ? { frame, jpeg: canvas.toDataURL('image/jpeg', .94).split(',')[1] } : { frame };
        },
        evidence: () => take.evidence(),
      };
      if (query.get('play') === '1') {
        let lastFrame = 0;
        const play = (now: number) => {
          if (now - lastFrame >= 1000 / 30) {
            if (take.done()) { take = createWorldTake(firstShot, 30, hud); take.warm(renderer); }
            take.draw(renderer);
            if (hud) setSnapshot(take.snapshot());
            lastFrame = now;
          }
          handle = requestAnimationFrame(play);
        };
        handle = requestAnimationFrame(play);
      }
      setStatus('ready');
    }).catch((error) => { console.error(error); onUnavailable(); }));
    return () => {
      active = false;
      delete window.mukaebTrailerWorld;
      cancelAnimationFrame(handle);
      release?.();
    };
  }, [hud, query]);

  if (hud) return <main className={styles.page} data-trailer-world={status}>
    <RoamHeader view="perspective" chooseView={() => {}} disabled onBack={() => { location.hash = '/'; }} />
    <section className={styles.world} aria-label="Free Roam world">
      <div ref={scene} className={styles.canvas} aria-hidden="true" />
      {snapshot && <TrailerWorldHud snapshot={snapshot} />}
    </section>
  </main>;
  return <main data-trailer-world={status} ref={scene} style={{ position: 'fixed', inset: 0, background: '#1b2434', overflow: 'hidden' }} />;
}
