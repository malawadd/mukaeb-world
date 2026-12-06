import { useEffect, useRef } from 'react';
import { makeBasinSfx } from '../free-roam/basinSfx';
import type { SoundCue } from '../free-roam/sim/sound';
import type { TutorialState } from './sim';

type Tone = { length: number; frequency: number; decay: number; noise: number; slide: number; overtone: number };
const fallbackTones: Partial<Record<SoundCue, Tone>> = {
  'sword-swing': { length: .16, frequency: 190, decay: 12, noise: .88, slide: -95, overtone: 2 },
  'sword-hit': { length: .19, frequency: 138, decay: 21, noise: .64, slide: -35, overtone: 1.51 },
  'shield-block': { length: .29, frequency: 416, decay: 13, noise: .28, slide: 90, overtone: 2.73 },
  'player-hit': { length: .19, frequency: 89, decay: 17, noise: .58, slide: -50, overtone: 1.86 },
  'father-tell': { length: .18, frequency: 325, decay: 13, noise: .14, slide: 210, overtone: 1.5 },
  'practice-success': { length: .45, frequency: 440, decay: 6, noise: .04, slide: 0, overtone: 1.5 },
  'restore-focus': { length: .37, frequency: 296, decay: 7, noise: .06, slide: 190, overtone: 2 },
};

function makeFallback(context: AudioContext, cue: SoundCue) {
  const tone = fallbackTones[cue];
  if (!tone) return;
  const rate = context.sampleRate;
  const buffer = context.createBuffer(1, Math.ceil(rate * tone.length), rate);
  const samples = buffer.getChannelData(0);
  let seed = 731;
  let previousNoise = 0;
  for (let index = 0; index < samples.length; index++) {
    const time = index / rate;
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    previousNoise = .58 * previousNoise + .42 * (seed / 2147483648 - 1);
    const phase = 2 * Math.PI * (tone.frequency * time + tone.slide * time * time / 2);
    const body = .65 * Math.sin(phase) + .35 * Math.sin(phase * tone.overtone);
    const envelope = Math.min(1, time / .008) * Math.exp(-time * tone.decay) * (1 - time / tone.length);
    samples[index] = .72 * envelope * ((1 - tone.noise) * body + tone.noise * previousNoise);
  }
  return buffer;
}

function openAudio() {
  const context = new AudioContext();
  const output = context.createGain();
  output.gain.value = .72;
  output.connect(context.destination);
  const effects = makeBasinSfx(context, output, (cue) => makeFallback(context, cue));
  return {
    resume() { if (context.state === 'suspended') void context.resume().catch(() => {}); },
    update(world: TutorialState, muted: boolean) {
      const events = world.events;
      const nextId = world.nextEventId;
      effects.update({ zone: 'basin', tick: world.tick, player: world.player, magic: world.magic, sound: { nextId, events } }, world.player.yaw, muted, false);
    },
    dispose() { effects.dispose(); void context.close().catch(() => {}); },
  };
}

export function useTutorialAudio(world: TutorialState, muted: boolean) {
  const audio = useRef<ReturnType<typeof openAudio> | undefined>(undefined);
  const last = useRef({ world, muted });
  useEffect(() => {
    last.current = { world, muted };
    audio.current?.update(world, muted || document.hidden);
  }, [world, muted]);
  useEffect(() => {
    function activate() {
      const latest = last.current;
      if (document.hidden || latest.muted) return;
      try { audio.current ??= openAudio(); }
      catch { return; }
      audio.current.resume();
      audio.current.update(latest.world, false);
    }
    function visibility() {
      const latest = last.current;
      audio.current?.update(latest.world, document.hidden || latest.muted);
    }
    window.addEventListener('pointerdown', activate);
    window.addEventListener('keydown', activate);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      window.removeEventListener('pointerdown', activate);
      window.removeEventListener('keydown', activate);
      document.removeEventListener('visibilitychange', visibility);
      audio.current?.dispose();
      audio.current = undefined;
    };
  }, []);
}
