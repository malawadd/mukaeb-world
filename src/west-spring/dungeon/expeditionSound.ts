import { useEffect, useRef } from 'react';

const cues = {
  latch: [330, 510, .29, 'triangle'],
  surge: [155, 70, .42, 'triangle'],
  recall: [440, 655, .22, 'sine'],
  charge: [91, 52, .47, 'triangle'],
  expose: [610, 310, .24, 'triangle'],
  glaze: [308, 540, .18, 'sine'],
  wing: [185, 107, .38, 'triangle'],
  clear: [392, 659, .46, 'triangle'],
  iron: [146, 108, .36, 'sine'],
  freightBell: [732, 693, .62, 'sine'],
  shell: [103, 54, .68, 'triangle'],
  loomMoth: [365, 746, .51, 'sine'],
  loomDust: [124, 68, .33, 'triangle'],
  loomImprint: [492, 656, .58, 'triangle'],
  gorgeWhistle: [840, 572, .61, 'sine'],
  gorgeNet: [157, 89, .32, 'triangle'],
  crownTail: [105, 53, .8, 'triangle'],
  crownCatch: [230, 390, .26, 'sine'],
  crownFlood: [89, 36, .64, 'triangle'],
  marshStrike: [196, 82, .37, 'triangle'],
  marshShell: [499, 267, .28, 'sine'],
  marshShoal: [278, 436, .54, 'sine'],
  hollowBell: [493, 378, .67, 'sine'],
  hollowKite: [972, 705, .32, 'sine'],
  archiveChalk: [762, 457, .27, 'triangle'],
  archiveWarden: [104, 63, .68, 'triangle'],
  archiveStamp: [246, 189, .35, 'triangle'],
  archiveSeal: [392, 588, .64, 'sine'],
  charterRelease: [212, 118, .41, 'triangle'],
  charterRam: [91, 61, .57, 'triangle'],
  charterSpill: [330, 103, .60, 'sine'],
  charterMeasure: [440, 698, .67, 'sine'],
  mothglassBloom: [498, 831, .74, 'sine'],
  mothglassGust: [184, 79, .53, 'triangle'],
  mothglassGlass: [630, 452, .27, 'sine'],
} as const;

type Cue = keyof typeof cues;
export type ExpeditionSoundEvent = { id: string; cue: Cue };
type Airflow = { volume: number; cutoff: number };

function startWind(audio: AudioContext) {
  const buffer = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  const source = audio.createBufferSource(), filter = audio.createBiquadFilter(), gain = audio.createGain();
  source.buffer = buffer;
  source.loop = true;
  filter.type = 'bandpass';
  filter.Q.value = .55;
  gain.gain.value = 0;
  source.connect(filter).connect(gain).connect(audio.destination);
  source.start();
  return { filter, gain };
}

export function useExpeditionSound(event: ExpeditionSoundEvent | null, silent: boolean, airflow?: Airflow) {
  const context = useRef<AudioContext>(null);
  const wind = useRef<ReturnType<typeof startWind>>(null);
  const seen = useRef('');
  const silentRef = useRef(silent);
  const flow = useRef(airflow);
  silentRef.current = silent;
  flow.current = airflow;

  function updateWind() {
    const audio = context.current, sound = wind.current;
    if (!audio || !sound) return;
    const value = flow.current, active = value && !silentRef.current && !document.hidden;
    sound.gain.gain.setTargetAtTime(active ? value.volume * .095 : 0, audio.currentTime, .13);
    sound.filter.frequency.setTargetAtTime(value?.cutoff ?? 650, audio.currentTime, .18);
  }

  useEffect(() => {
    const activate = () => {
      if (silentRef.current || document.hidden) return;
      try {
        context.current ??= new AudioContext();
        if (flow.current && !wind.current) wind.current = startWind(context.current);
        updateWind();
        if (context.current.state === 'suspended') void context.current.resume().catch(() => undefined);
      } catch { /* Audio is optional. */ }
    };
    window.addEventListener('keydown', activate);
    window.addEventListener('pointerup', activate);
    document.addEventListener('visibilitychange', updateWind);
    return () => {
      window.removeEventListener('keydown', activate);
      window.removeEventListener('pointerup', activate);
      document.removeEventListener('visibilitychange', updateWind);
      void context.current?.close().catch(() => undefined);
      context.current = null;
      wind.current = null;
    };
  }, []);

  useEffect(updateWind, [airflow?.volume, airflow?.cutoff, silent]);

  const id = event?.id, cue = event?.cue;
  useEffect(() => {
    if (!id || !cue || seen.current === id) return;
    seen.current = id;
    const audio = context.current;
    if (!audio || audio.state !== 'running' || silent || document.hidden) return;
    const [start, end, length, shape] = cues[cue], now = audio.currentTime;
    const tone = audio.createOscillator(), volume = audio.createGain();
    tone.type = shape;
    tone.frequency.setValueAtTime(start, now);
    tone.frequency.exponentialRampToValueAtTime(end, now + length * .69);
    volume.gain.setValueAtTime(.001, now);
    if (cue === 'loomMoth' || cue === 'gorgeWhistle' || cue === 'hollowKite') {
      for (const peak of cue === 'loomMoth' ? [.055, .18, .315] : cue === 'hollowKite' ? [.038, .115, .201] : [.055, .248]) {
        volume.gain.exponentialRampToValueAtTime(.044, now + peak);
        volume.gain.exponentialRampToValueAtTime(.003, now + peak + .055);
      }
    } else volume.gain.exponentialRampToValueAtTime(.062, now + .026);
    volume.gain.exponentialRampToValueAtTime(.001, now + length);
    tone.connect(volume).connect(audio.destination);
    tone.start(now);
    tone.stop(now + length);
  }, [id, cue, silent]);
}
