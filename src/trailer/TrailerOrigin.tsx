import { useEffect, useRef, useState } from 'react';
import { mountOrigin } from '../origin/originStage';
import { originDuration } from '../origin/shots';
import { trailerAppearance } from './appearance';

declare global {
  interface Window {
    mukaebTrailerOrigin?: (seconds: number, grown: boolean) => string;
  }
}

export function TrailerOrigin() {
  const host = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const slot = document.createElement('div');
    slot.style.cssText = 'position:absolute;inset:0';
    if (!host.current) return;
    host.current.append(slot);
    let active = true;
    let stage: Awaited<ReturnType<typeof mountOrigin>> | undefined;
    const mount = requestAnimationFrame(() => void mountOrigin(slot, trailerAppearance, () => { if (active) setFailed(true); }, false, true).then((loaded) => {
      if (!active) { loaded.destroy(); return; }
      stage = loaded;
      const canvas = slot.querySelector('canvas');
      if (!canvas) throw new Error('The opening capture needs a canvas.');
      window.mukaebTrailerOrigin = (seconds, grown) => {
        loaded.draw(Math.min(grown ? originDuration : 54.99, Math.max(0, seconds)), false);
        return canvas.toDataURL('image/jpeg', .94).split(',')[1];
      };
      loaded.draw(0, false);
    }).catch(() => { if (active) setFailed(true); }));
    return () => {
      active = false;
      cancelAnimationFrame(mount);
      delete window.mukaebTrailerOrigin;
      stage?.destroy();
      slot.remove();
    };
  }, []);

  return <main ref={host} style={{ position: 'fixed', inset: 0 }} aria-label="Opening capture">
    {failed && <p role="alert">Opening graphics unavailable.</p>}
  </main>;
}
