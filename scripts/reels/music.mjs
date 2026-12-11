const hz = 48000, tau = 2 * Math.PI;
const frequency = n => 440 * 2 ** ((n - 69) / 12);
const pulses = {
  gear: [.06, 1.11, 2.64, 3.02, 4.84, 8.5],
  boss: [.18, 1.81, 2.5, 4.55, 5.38, 6.28, 7.12, 8.81, 10.95, 13, 14.94],
  launch: [0, .5, 1, 1.5, ...Array.from({ length: 7 }, (_,i) => [2 + i*4, 3.8 + i*4, 5.36 + i*4]).flat()],
  motion: [.7, 2.5, 4.5, 6.5, 8.8, 10.85],
  combos: [.46, 1.06, 2.1, 3.1, 5, 6.2, 7.31, 8.8, 10.75, 11.2, 13.8, 14.8, 15.3, 17.4, 18.4, 19.3],
  textures: [0, 1, 2, 5, 7, 9, 11, 13, 15, 17, 19],
  vfx: [.67, 2.62, 4.67, 6.73, 8.8, 10.85],
};

// Original score. All voices and accents are synthesized from a seeded phrase.
export function score(reel) {
  const { duration, index, kind } = reel;
  let seed = (index + 3) * 7781;
  const noise = () => ((seed = Math.imul(seed, 16807) >>> 0) / 2147483648 - 1);
  const length = hz * duration, board = [new Float32Array(length), new Float32Array(length)];
  const base = [50, 45, 48, 52, 55, 50, 47, 53][index] - (kind === 'boss' ? 5 : 0);
  const chime = [0, 2, 3, 7, 9, 12, 14, 15, 19];
  function sound(at, seconds, pan, amp, voice) {
    const x = Math.round(at * hz), samples = Math.min(Math.round(seconds * hz), length - x);
    const l = amp * Math.sqrt(1 - pan), r = amp * Math.sqrt(1 + pan);
    for (let i = 0; i < samples; i++) {
      const t = i / hz, v = voice(t) * Math.min(1, t * 440, (samples - i) / 450);
      board[0][x + i] += v * l;
      board[1][x + i] += v * r;
    }
  }
  function pluck(at, n, amp, pan) {
    const f = frequency(n) * tau;
    sound(at, 1.32, pan, amp, t =>
      (Math.sin(f*t + .57 * Math.sin(f*t*2) * Math.exp(-14*t)) * .75 + Math.sin(f * 2.006*t)*.16 +
      Math.sin(f * 3.011*t)*.09) * Math.exp(-4.9*t));
    sound(at + .371, .9, -pan, amp * .25, t => Math.sin(f * t) * Math.exp(-6*t));
  }
  function drum(at, weight) {
    sound(at, .48, 0, weight, t =>
      Math.sin(tau * (55 * t + 2.9 * (1 - Math.exp(-35*t)))) * Math.exp(-9*t) + noise() * .097 * Math.exp(-95*t));
  }
  const bars = duration / 2;
  for (let b = 0; b < bars; b++) {
    const start = b * 2;
    const root = base + (b === bars - 1 ? 0 : [0, -5, -2, -7][b % 4]);
    sound(start, 2.6, -.24, .095, t =>
      (Math.sin(tau * frequency(root + 7) * t) + Math.sin(tau * frequency(root + 12) * t * 1.002)) *
      Math.min(1, t * 4) * Math.exp(-.85*t));
    for (const p of [0, .75, 1.5]) {
      sound(start + p, .88, -.07, .255, t => Math.sin(tau * frequency(root - 12) * t) * Math.exp(-3.65 * t));
    }
    drum(start, .42);
    drum(start + 1, .37);
    if ((b + index) % 2) drum(start + 1.75, .22);
    for (let i = 0; i < 8; i++) {
      const at = start + i / 4 + (i % 2 ? .014 : 0);
      const pan = Math.sin(i * 7.1 + index) * .53;
      let last = 0;
      sound(at, .192, pan, i % 2 ? .067 : .032, t => {
        const v = noise(), high = v - last;
        last = v;
        return high * Math.exp(-34*t);
      });
      if (i === 2 || i === 6) {
        sound(at, .227, .18, .127, t =>
          (noise() * .7 + Math.sin(tau * t * 213)) * Math.exp(-19*t));
      }
      if ([0, 2, 3, 5, 6].includes(i)) {
        const pick = [0, 0, 2, 4, 3, 5, 1, 2][i];
        const note = i === 0 ? root + 12 : base + 7 + chime[(pick + b + index) % 7];
        pluck(at, note, i === 0 ? .194 : .14, pan);
      }
    }
  }
  for (const [i, at] of pulses[kind].entries()) {
    const pitch = base + 19 + chime[(i + 3) % 6];
    const f = frequency(pitch) * tau;
    sound(at, 1.09, .18, .142, t =>
      (Math.sin(f*t) + .32 * Math.sin(2.04*f*t)) * Math.exp(-5*t));
    sound(Math.max(0, at - .23), .44, -.18, .124, t => {
      const wind = (noise() * .46 + Math.sin(tau * (103 * t + 625 * t*t)));
      return wind * Math.exp(-((t - .22) ** 2) * 130);
    });
  }
  const pcm = Buffer.alloc(length * 4);
  for (let i = 0; i < length; i++) {
    const edge = Math.min(1, i / 930, (length - i) / (hz * .32));
    for (const channel of [0,1]) {
      pcm.writeInt16LE(Math.round(30500 * Math.tanh(board[channel][i] * 1.43) * edge), (i * 2 + channel) * 2);
    }
  }
  return pcm;
}
