import { useEffect, useRef, useState } from 'react';
import { FPS, type Clip } from '../character/animations/model';

const reducedMotion = '(prefers-reduced-motion: reduce)';
type Timeline = Pick<Clip, 'frames' | 'playback'>;

export function lastPreviewFrame(clip: Timeline) {
  return clip.playback === 'loop' ? Math.max(0, clip.frames - 1) : clip.frames;
}

export function useClipPlayback(clip: Timeline) {
  const [playing, setPlaying] = useState(() => !window.matchMedia(reducedMotion).matches);
  const [frame, setFrame] = useState(0);
  const position = useRef(0);
  const limit = lastPreviewFrame(clip);

  useEffect(() => {
    const media = window.matchMedia(reducedMotion);
    const changed = () => { if (media.matches) setPlaying(false); };
    media.addEventListener('change', changed);
    return () => media.removeEventListener('change', changed);
  }, []);

  function reset() {
    position.current = 0;
    setFrame(0);
  }

  function seek(target: number, next: Timeline = clip) {
    position.current = Math.max(0, Math.min(lastPreviewFrame(next), target));
    setFrame(position.current);
    setPlaying(false);
  }

  function toggle() {
    if (!playing && position.current >= limit) reset();
    setPlaying(!playing);
  }

  return { playing, setPlaying, frame, setFrame, position, reset, seek, toggle };
}

export function usePreviewClock(clip: Timeline, playback: ReturnType<typeof useClipPlayback>, ready: boolean, speed = 1, smooth = false) {
  const { playing, setPlaying, setFrame, position } = playback;
  const [sample, setSample] = useState(0);
  useEffect(() => {
    if (!ready || !playing || clip.frames === 0) return;
    let previous: number | undefined;
    let request = 0;
    function tick(now: number) {
      const elapsed = previous === undefined ? 0 : Math.min(.1, (now - previous) / 1_000);
      previous = now;
      const next = position.current + elapsed * FPS * speed;
      position.current = clip.playback === 'loop' ? next % clip.frames : Math.min(clip.frames, next);
      setFrame(Math.floor(position.current));
      if (smooth) setSample(position.current);
      if (clip.playback !== 'loop' && next >= clip.frames) {
        setPlaying(false);
        return;
      }
      request = requestAnimationFrame(tick);
    }
    request = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(request);
  }, [clip, playing, position, ready, setFrame, setPlaying, speed, smooth]);
  // Controls and single-frame steps stay on the authored 24 fps timeline.
  return smooth && ready && playing && Math.floor(sample) === playback.frame ? sample : playback.frame;
}
