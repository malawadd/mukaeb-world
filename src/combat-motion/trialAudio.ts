type Sound = 'cut' | 'tell' | 'evade' | 'hit' | 'hurt' | 'block' | 'parry';
type Tone = { frequency: number; tail: number; duration: number; noise: number; ring: number; level: number };

const tones: Record<Sound, Tone> = {
  cut: { frequency: 150, tail: 50, duration: .105, noise: .84, ring: 1, level: .32 },
  tell: { frequency: 190, tail: 260, duration: .13, noise: .18, ring: 2, level: .23 },
  evade: { frequency: 170, tail: 59, duration: .12, noise: .91, ring: 1, level: .22 },
  hit: { frequency: 138, tail: 60, duration: .19, noise: .4, ring: 1.9, level: .56 },
  hurt: { frequency: 97, tail: 38, duration: .22, noise: .36, ring: 1.8, level: .58 },
  block: { frequency: 310, tail: 150, duration: .16, noise: .42, ring: 2.8, level: .47 },
  parry: { frequency: 515, tail: 260, duration: .24, noise: .19, ring: 2.51, level: .47 },
};

export function createTrialAudio() {
  let context: AudioContext | undefined;
  const buffers = new Map<Sound, AudioBuffer>();
  return {
    resume() {
      if (!window.AudioContext) return;
      try {
        context ??= new AudioContext();
        if (context.state !== 'running') void context.resume().catch(() => {});
      } catch { /* The spar is playable without sound. */ }
    },
    play(sound: Sound) {
      if (!context || context.state !== 'running') return;
      const { frequency, tail, duration, noise, ring, level } = tones[sound];
      let buffer = buffers.get(sound);
      if (!buffer) {
        const rate = context.sampleRate;
        buffer = context.createBuffer(1, Math.ceil(rate * duration), rate);
        const output = buffer.getChannelData(0);
        let seed = 581, grit = 0;
        for (let i = 0; i < output.length; i++) {
          const time = i / rate;
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          grit = .46 * grit + .54 * (seed / 2147483648 - 1);
          const phase = Math.PI * 2 * (frequency * time + (tail - frequency) * time ** 2 / (2 * duration));
          const body = .75 * Math.sin(phase) + .25 * Math.sin(phase * ring);
          const envelope = Math.min(1, time / .0035) * Math.exp(-5.1 * time / duration) * (1 - time / duration);
          output[i] = level * envelope * ((1 - noise) * body + noise * grit);
        }
        buffers.set(sound, buffer);
      }
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.connect(context.destination);
      source.start();
    },
    destroy() {
      if (context) void context.close().catch(() => {});
      context = undefined;
      buffers.clear();
    },
  };
}
