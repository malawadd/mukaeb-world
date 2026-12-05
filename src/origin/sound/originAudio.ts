import { cueWindows, originCues, type ClipName } from './cues';
import { createOriginClip } from './synthesis';

export type OriginAudioFrame = { seconds: number; playing: boolean; muted: boolean };

type Voice = { source: AudioBufferSourceNode; gain: GainNode; pan: StereoPannerNode };
type Soundscape = { context: AudioContext; output: GainNode; buffers: Map<ClipName, AudioBuffer> };

let primed: AudioContext | undefined;
let primeExpiry: number | undefined;

function openContext() {
  if (typeof AudioContext === 'undefined') return;
  try { return new AudioContext(); }
  catch { return undefined; }
}

function claimPrime() {
  const context = primed;
  primed = undefined;
  if (primeExpiry !== undefined) window.clearTimeout(primeExpiry);
  primeExpiry = undefined;
  return context?.state === 'closed' ? undefined : context;
}

export function primeOriginAudio() {
  if (primed?.state === 'closed') claimPrime();
  primed ??= openContext();
  if (!primed) return;
  if (primed.state !== 'running') void primed.resume().catch(() => {});
  if (primeExpiry !== undefined) window.clearTimeout(primeExpiry);
  primeExpiry = window.setTimeout(() => {
    const context = claimPrime();
    if (context) void context.close().catch(() => {});
  }, 30_000);
}

function clip(sound: Soundscape, id: ClipName) {
  const existing = sound.buffers.get(id);
  if (existing) return existing;
  const created = createOriginClip(sound.context, id);
  sound.buffers.set(id, created);
  return created;
}

function play(sound: Soundscape, id: ClipName, offset: number, strength: number, balance: number, speed: number, loop: boolean) {
  const { context, output } = sound;
  const source = context.createBufferSource();
  const gain = context.createGain();
  const pan = context.createStereoPanner();
  source.buffer = clip(sound, id);
  source.loop = loop;
  source.playbackRate.value = speed;
  gain.gain.value = 0;
  gain.gain.setTargetAtTime(strength, context.currentTime, .009);
  pan.pan.value = balance;
  source.connect(gain).connect(pan).connect(output);
  source.start(0, offset % source.buffer.duration);
  return { source, gain, pan };
}

export function makeOriginAudio() {
  let sound: Soundscape | undefined;
  let destroyed = false;
  let lastSeconds = 0;
  const voices = new Map<number | string, Voice>();
  const played = new Set<number>();

  function getSound(create: boolean) {
    if (destroyed) return;
    if (sound) return sound;
    const context = claimPrime() ?? (create ? openContext() : undefined);
    if (!context) return;
    const output = context.createGain();
    output.gain.value = .68;
    output.connect(context.destination);
    sound = { context, output, buffers: new Map() };
    return sound;
  }

  function stopVoices() {
    played.clear();
    if (!sound || !voices.size) return;
    const now = sound.context.currentTime;
    for (const { source, gain } of voices.values()) {
      gain.gain.setTargetAtTime(0, now, .012);
      source.stop(now + .045);
    }
    voices.clear();
  }

  function remember(id: number | string, voice: Voice) {
    voices.set(id, voice);
    voice.source.onended = () => {
      voice.source.disconnect();
      voice.gain.disconnect();
      voice.pan.disconnect();
      if (voices.get(id) === voice) voices.delete(id);
    };
  }

  function ambience(sound: Soundscape, seconds: number) {
    const courtyard = seconds >= cueWindows.courtyard[0];
    const firstAir = seconds < cueWindows.doorwayWind[1] ? Math.max(0, 1 - seconds / 7) : 0;
    const quiet = seconds >= cueWindows.firstCry[0] - 1 && seconds < cueWindows.firstCry[1] + .2;
    const level = [.24 - firstAir * .09 - Number(quiet) * .06 - Number(courtyard) * .18,
      .08 + firstAir * .34 + Number(courtyard) * .46 - Number(quiet) * .03];
    const layers = ['air', 'wind'] as const;
    for (const [index, id] of layers.entries()) {
      const current = voices.get(id);
      if (current) current.gain.gain.setTargetAtTime(level[index], sound.context.currentTime, .14);
      else remember(id, play(sound, id, seconds, level[index], index ? .18 : -.07, 1, true));
    }
  }

  function hide() { if (document.hidden) stopVoices(); }
  document.addEventListener('visibilitychange', hide);

  return {
    async unlock() {
      const current = getSound(true);
      if (current && current.context.state !== 'running') await current.context.resume().catch(() => {});
    },
    unlocked() { return getSound(false)?.context.state === 'running'; },
    draw({ seconds, playing, muted }: OriginAudioFrame) {
      const current = getSound(false);
      if (!current || current.context.state !== 'running') return;
      const seek = seconds < lastSeconds || seconds - lastSeconds > .38;
      lastSeconds = seconds;
      if (seek || !playing || muted || document.hidden) stopVoices();
      if (!playing || muted || document.hidden) return;
      ambience(current, seconds);
      for (const [index, cue] of originCues.entries()) {
        const elapsed = seconds - cue.at;
        if (elapsed < 0) break;
        if (elapsed > 3.65 || played.has(index)) continue;
        const speed = cue.rate ?? 1;
        const offset = elapsed * speed;
        if (offset < clip(current, cue.clip).duration) {
          played.add(index);
          remember(index, play(current, cue.clip, offset, cue.gain, cue.pan ?? 0, speed, false));
        }
      }
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      document.removeEventListener('visibilitychange', hide);
      stopVoices();
      sound?.output.disconnect();
      if (sound) void sound.context.close().catch(() => {});
      sound = undefined;
    },
  };
}
