import { useEffect, useRef, useState } from 'react';
import type { MukaebAppearance } from '../character/appearance';
import { createPlaybackClock } from './playbackClock';
import { birthCertificateTime, originDuration } from './shots';
import { makeOriginAudio } from './sound/originAudio';

type OriginStatus = 'loading' | 'ready' | 'unavailable';
export type OriginCheckpoint = 'opening' | 'birth-certificate' | 'years-later';

export function useOriginPlayback(appearance: MukaebAppearance, preview: boolean, checkpoint?: OriginCheckpoint,
  onFinalFrame?: (canvas: HTMLCanvasElement) => void) {
  const host = useRef<HTMLDivElement>(null);
  const [look] = useState(appearance);
  const [query] = useState(() => new URLSearchParams(window.location.search));
  const [paused, setPaused] = useState(preview);
  const [muted, setMuted] = useState(false);
  const [soundReady, setSoundReady] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<OriginStatus>('loading');
  const [clock] = useState(() => createPlaybackClock(originDuration,
    checkpoint === 'birth-certificate' || checkpoint === 'years-later' ? birthCertificateTime : preview ? Number(query.get('time')) || 0 : 0));
  const [seconds, setSeconds] = useState(clock.seconds);
  const audio = useRef<ReturnType<typeof makeOriginAudio> | null>(null);
  const audioMounted = useRef(false);
  const captureFinal = useRef(onFinalFrame);
  captureFinal.current = onFinalFrame;
  const preferences = useRef({ paused, muted, checkpoint });
  preferences.current = { paused, muted, checkpoint };

  useEffect(() => {
    audioMounted.current = true;
    const player = audio.current ?? makeOriginAudio();
    audio.current = player;
    return () => {
      audioMounted.current = false;
      player.draw({ seconds: clock.seconds, playing: false, muted: true });
      queueMicrotask(() => {
        if (!audioMounted.current && audio.current === player) { audio.current = null; player.destroy(); }
      });
    };
  }, [clock]);

  useEffect(() => {
    const target = host.current;
    if (!target) return;
    const slot = document.createElement('div');
    slot.className = 'origin-canvas-slot';
    target.append(slot);
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let stage: Awaited<ReturnType<typeof import('./originStage')['mountOrigin']>> | undefined;
    let active = true;
    let failed = false;
    let ready = false;
    let handle = 0;
    let startup: number | undefined;
    let shown = -1;
    let previousSound = false;
    let captured = false;

    function unavailable() {
      if (!active || failed) return;
      failed = true;
      cancelAnimationFrame(handle);
      clearTimeout(startup);
      clock.resetFrame();
      audio.current?.draw({ seconds: clock.seconds, playing: false, muted: preferences.current.muted });
      setStatus('unavailable');
    }

    function visibility() {
      clock.resetFrame();
      clearTimeout(startup);
      if (document.hidden) audio.current?.draw({ seconds: clock.seconds, playing: false, muted: preferences.current.muted });
      else if (!ready && !failed) startup = window.setTimeout(unavailable, 15_000);
    }

    function draw(now: number) {
      if (!active || failed || !stage) return;
      const { paused, muted, checkpoint } = preferences.current;
      const end = checkpoint === 'opening' || checkpoint === 'birth-certificate' ? birthCertificateTime : originDuration;
      const playing = ready && !document.hidden && !paused && clock.seconds < end;
      const time = clock.tick(now, playing, end);
      if (!document.hidden) stage.draw(time, motion.matches);
      if (failed) return;
      if (!captured && !document.hidden && time >= originDuration && captureFinal.current) {
        captured = true;
        const canvas = slot.querySelector('canvas');
        if (canvas) captureFinal.current(canvas);
      }
      if (!ready && !document.hidden) {
        ready = true;
        clearTimeout(startup);
        setStatus('ready');
      }
      audio.current?.draw({ seconds: time, playing: playing && time < end, muted });
      const unlocked = audio.current?.unlocked() ?? false;
      if (unlocked !== previousSound) { previousSound = unlocked; setSoundReady(unlocked); }
      const frame = Math.floor(time * 24);
      if (frame !== shown) { shown = frame; setSeconds(frame / 24); }
      handle = requestAnimationFrame(draw);
    }

    visibility();
    document.addEventListener('visibilitychange', visibility);
    void import('./originStage').then(async ({ mountOrigin }) => {
      if (!active || failed) return;
      const renderer = await mountOrigin(slot, look, unavailable, preview && query.get('animatic') === '1');
      if (!active || failed) { renderer.destroy(); return; }
      stage = renderer;
      handle = requestAnimationFrame(draw);
    }).catch(unavailable);

    return () => {
      active = false;
      clearTimeout(startup);
      cancelAnimationFrame(handle);
      document.removeEventListener('visibilitychange', visibility);
      clock.resetFrame();
      stage?.destroy();
      slot.remove();
    };
  }, [attempt, clock, look, preview, query]);

  return {
    host, seconds, status, paused, muted, soundReady,
    pause(value: boolean) { preferences.current.paused = value; clock.resetFrame(); setPaused(value); },
    seek(time: number) { clock.seek(time); setSeconds(clock.seconds); },
    async enableSound() {
      if (soundReady) { setMuted(!muted); return; }
      try { await audio.current?.unlock(); setSoundReady(audio.current?.unlocked() ?? false); }
      catch { setSoundReady(false); }
    },
    retry() { setStatus('loading'); setAttempt((current) => current + 1); },
  };
}
