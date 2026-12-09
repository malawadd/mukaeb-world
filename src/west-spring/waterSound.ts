import { useEffect, useRef } from 'react';
import type { Position } from '../free-roam/sim/types';

function makeWaterSound() {
  const context = new AudioContext();
  const noise = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
  const channel = noise.getChannelData(0);
  let seed = 19577;
  for (let i = 0; i < channel.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    channel[i] = seed / 2147483648 - 1;
  }
  const source = context.createBufferSource();
  source.buffer = noise;
  source.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 825;
  filter.Q.value = .5;
  const gain = context.createGain();
  gain.gain.value = 0;
  source.connect(filter).connect(gain).connect(context.destination);
  source.start();
  return {
    activate() { if (context.state === 'suspended') void context.resume().catch(() => undefined); },
    update(position: Position, muted: boolean) {
      const away = Math.hypot(position.x, position.z + 10, (position.y - 3) * .7);
      const strength = Math.max(0, 1 - away / 71) ** 1.4;
      gain.gain.setTargetAtTime(muted || document.hidden ? 0 : .40 * strength, context.currentTime, .30);
    },
    dispose() { source.stop(); void context.close().catch(() => undefined); },
  };
}

export function useWaterSound(position: Position, muted: boolean) {
  const sound = useRef<ReturnType<typeof makeWaterSound> | null>(null);
  const current = useRef({ position, muted });
  useEffect(() => {
    current.current = { position, muted };
    sound.current?.update(position, muted);
  }, [position, muted]);
  useEffect(() => {
    function update() { sound.current?.update(current.current.position, current.current.muted); }
    function activate() {
      if (current.current.muted || document.hidden) return;
      try { sound.current ??= makeWaterSound(); } catch { return; }
      sound.current.activate();
      update();
    }
    window.addEventListener('pointerup', activate);
    window.addEventListener('keydown', activate);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.removeEventListener('pointerup', activate);
      window.removeEventListener('keydown', activate);
      document.removeEventListener('visibilitychange', update);
      sound.current?.dispose();
      sound.current = null;
    };
  }, []);
}
