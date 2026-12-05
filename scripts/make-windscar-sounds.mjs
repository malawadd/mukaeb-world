import { mkdir, writeFile } from 'node:fs/promises';

const sampleRate = 22050;
const tau = Math.PI * 2;
const cues = new Map();
const design = (name, duration, peak, layers) => cues.set(name, { duration, peak, layers });

function addTone(samples, at, length, from, to, volume, { harmonic = 0, bend = 0, wobble = 0, attack = .009 } = {}) {
  const start = Math.floor(at * sampleRate), count = Math.floor(length * sampleRate);
  const glide = (to - from) / length;
  for (let i = 0; i < count && start + i < samples.length; i++) {
    const time = i / sampleRate, progress = i / count;
    const phase = tau * (from * time + glide * time * time * .5);
    const envelope = Math.min(1, time / attack) * (1 - progress) ** 2.25;
    const fm = bend * Math.sin(phase * 1.491) + wobble * Math.sin(tau * 15 * time);
    samples[start + i] += volume * envelope * (Math.sin(phase + fm) + harmonic * Math.sin(phase * 2 + fm));
  }
}

function addGrain(samples, at, length, lowHz, highHz, volume, { wobble = 0, attack = .004, seed = 15233 } = {}) {
  const start = Math.floor(at * sampleRate), count = Math.floor(length * sampleRate);
  const slow = 1 - Math.exp(-tau * lowHz / sampleRate), fast = 1 - Math.exp(-tau * highHz / sampleRate);
  let low = 0, high = 0, state = seed;
  for (let i = 0; i < count && start + i < samples.length; i++) {
    const time = i / sampleRate;
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    const white = state / 2147483648 - 1;
    low += (white - low) * slow;
    high += (white - high) * fast;
    const envelope = Math.min(1, time / attack) * (1 - i / count) ** 1.8;
    const pulse = 1 + wobble * Math.sin(tau * 43 * time);
    samples[start + i] += volume * envelope * (high - low) * pulse;
  }
}

const tone = (...args) => [addTone, args];
const grain = (...args) => [addGrain, args];

design('ember-bolt-release', .32, .70, [
  grain(0, .30, 350, 4400, .73, { wobble: .33, attack: .019 }),
  tone(.012, .24, 480, 117, .45, { harmonic: .13, bend: .24 }),
  grain(.075, .14, 2150, 6900, .32, { seed: 554 }),
]);
design('ember-bolt-impact', .24, .78, [
  tone(0, .24, 154, 59, .74, { harmonic: .34 }),
  grain(0, .13, 600, 5900, .84, { wobble: .41, seed: 740 }),
  grain(.03, .18, 190, 1040, .47),
]);
design('frost-shard-release', .42, .67, [
  tone(0, .31, 875, 1074, .52, { harmonic: .19, bend: .16 }),
  tone(.026, .36, 1318, 1550, .31, { bend: .11 }),
  tone(.085, .30, 2090, 1920, .16),
  grain(.04, .25, 1900, 6500, .29),
]);
design('frost-shard-impact', .38, .74, [
  grain(0, .12, 1800, 7960, .78),
  tone(0, .31, 1990, 1950, .48, { harmonic: .23, bend: .55 }),
  tone(.035, .34, 1285, 1277, .34, { bend: .25 }),
  tone(.110, .23, 749, 727, .28),
]);
design('clay-orb-release', .36, .69, [
  grain(0, .34, 180, 1850, .54, { attack: .040, wobble: .2 }),
  tone(.013, .31, 198, 486, .46, { harmonic: .4, bend: .13, attack: .045 }),
  tone(.105, .18, 661, 462, .23),
]);
design('clay-orb-impact', .39, .78, [
  tone(0, .23, 106, 67, .71, { bend: .57 }),
  tone(.009, .28, 476, 386, .43, { harmonic: .13, bend: 1.22 }),
  tone(.047, .19, 948, 855, .26, { bend: .58 }),
  grain(0, .12, 800, 4920, .76),
  grain(.090, .21, 570, 3300, .41, { wobble: .68, seed: 99 }),
]);
design('ridge-lightning-charge', .56, .61, [
  tone(.01, .54, 126, 574, .52, { harmonic: .54, bend: .64, attack: .16 }),
  tone(.04, .49, 310, 989, .26, { bend: .85, wobble: .48, attack: .20 }),
  grain(.15, .38, 1250, 4750, .26, { attack: .14, wobble: .79 }),
]);
design('ridge-lightning-release', .29, .82, [
  grain(0, .24, 690, 7950, .83, { wobble: .58, seed: 8431 }),
  tone(.015, .25, 525, 141, .56, { harmonic: .38, bend: 1.15 }),
  tone(.04, .18, 850, 709, .17, { wobble: .74 }),
]);
design('ridge-lightning-impact', .57, .82, [
  grain(0, .17, 1140, 8270, .80, { seed: 878 }),
  tone(.006, .49, 117, 47, .63, { harmonic: .46, bend: .75 }),
  grain(.04, .50, 67, 602, .66, { wobble: .27 }),
  grain(.110, .16, 601, 4210, .34, { seed: 513 }),
]);
design('fault-ring-release', .32, .71, [
  tone(0, .31, 102, 67, .57, { harmonic: .64, bend: .25, attack: .022 }),
  grain(.02, .29, 92, 892, .59, { wobble: .45, attack: .027 }),
]);
design('fault-ring-impact', .58, .80, [
  tone(0, .36, 127, 58, .70, { harmonic: .36, bend: .15 }),
  grain(.007, .49, 85, 1250, .75, { wobble: .56, seed: 2836 }),
  tone(.099, .35, 98, 51, .47, { harmonic: .47 }),
  grain(.112, .39, 420, 2390, .48, { wobble: .64, seed: 21 }),
]);
design('sunthread-beam-release', .33, .67, [
  tone(0, .31, 170, 490, .48, { harmonic: .34, bend: .87 }),
  tone(.04, .27, 788, 621, .26, { bend: .35, attack: .034 }),
  grain(.015, .30, 450, 3650, .37, { attack: .025 }),
]);
design('sunthread-beam-impact', .17, .55, [
  tone(0, .15, 331, 249, .48, { harmonic: .27, bend: .56 }),
  tone(.014, .12, 870, 692, .28),
  grain(0, .11, 630, 4630, .65, { seed: 710 }),
]);
design('cast-fizzle', .30, .60, [
  tone(0, .25, 538, 115, .38, { harmonic: .32, bend: 1.46 }),
  grain(.03, .24, 570, 6350, .68, { wobble: .77 }),
]);

design('salt-skitter', .25, .56, [
  ...[0, .072, .158].map((at, i) => grain(at, .065, 1400, 5850 + i * 140, .69 - i * .1, { seed: 337 + i })),
  tone(.03, .073, 340, 198, .32, { harmonic: .44, bend: .76 }),
]);
design('glass-lizard', .36, .55, [
  tone(0, .13, 1430, 1040, .52, { harmonic: .18, bend: 1.05 }),
  tone(.117, .17, 1133, 1677, .47, { harmonic: .43, bend: .37 }),
  grain(.04, .29, 408, 3840, .25, { wobble: .6 }),
]);
design('dune-hare', .32, .49, [
  tone(0, .11, 148, 93, .60, { harmonic: .42 }),
  tone(.14, .16, 127, 78, .47, { harmonic: .37 }),
  grain(.015, .22, 680, 2800, .40),
]);
design('lantern-moth', .37, .45, [
  grain(0, .37, 280, 1930, .69, { wobble: .86, attack: .013 }),
  tone(.048, .31, 629, 427, .23, { attack: .027, wobble: .76 }),
]);
design('ridge-kite', .52, .57, [
  tone(0, .24, 1367, 1850, .57, { harmonic: .11, bend: .45, wobble: .19 }),
  tone(.18, .31, 1811, 1060, .44, { harmonic: .15, wobble: .38 }),
  grain(.114, .32, 1150, 4130, .29, { attack: .097 }),
]);
design('silt-hound-tell', .38, .68, [
  tone(0, .34, 127, 214, .56, { harmonic: .57, bend: 1.36, wobble: .77 }),
  grain(.018, .31, 140, 2850, .45, { wobble: .63 }),
]);
design('shardback-tell', .40, .68, [
  ...[0, .082, .183].map((at, i) => tone(at, .18, 288 + i * 46, 156, .48, { bend: 1.23 })),
  grain(.12, .26, 490, 6340, .47, { seed: 212, wobble: .52 }),
]);
design('field-discovery', .50, .65, [
  tone(0, .30, 440, 439, .55, { harmonic: .22 }),
  tone(.11, .33, 659, 657, .45, { harmonic: .17 }),
  tone(.23, .27, 880, 877, .34, { harmonic: .13 }),
]);
design('field-pickup', .23, .56, [
  tone(0, .17, 663, 662, .56, { harmonic: .18 }),
  tone(.055, .17, 993, 989, .51, { harmonic: .09 }),
]);
design('field-activity', .51, .65, [
  tone(0, .27, 392, 388, .49, { harmonic: .26 }),
  tone(.08, .31, 588, 582, .42, { harmonic: .19 }),
  tone(.19, .31, 785, 781, .31, { harmonic: .11 }),
  tone(.21, .29, 991, 989, .23, { harmonic: .14 }),
]);
for (const [register, hz] of [['low', 349.23], ['middle', 440], ['high', 587.33]]) {
  design(`field-chime-${register}`, .35, .61, [
    tone(0, .35, hz, hz, .62, { harmonic: .21 }),
    tone(.008, .24, hz * 2.48, hz * 2.48, .21),
  ]);
}

function beamLoop() {
  const samples = new Float32Array(sampleRate / 2);
  for (let i = 0; i < samples.length; i++) {
    const time = i / sampleRate;
    const carrier = Math.sin(tau * 168 * time + .43 * Math.sin(tau * 236 * time));
    const harmonic = .24 * Math.sin(tau * 336 * time) + .10 * Math.sin(tau * 676 * time);
    samples[i] = (carrier + harmonic) * (.7 + .17 * Math.sin(tau * 6 * time));
  }
  return samples;
}

function encode(samples, peak) {
  let loudest = 0;
  for (const sample of samples) loudest = Math.max(loudest, Math.abs(sample));
  const wav = Buffer.alloc(44 + samples.length * 2);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(wav.length - 8, 4);
  wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(sampleRate, 24);
  wav.writeUInt32LE(sampleRate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(wav.length - 44, 40);
  for (let i = 0; i < samples.length; i++) {
    wav.writeInt16LE(Math.round(samples[i] * (peak * 32767 / loudest)), 44 + i * 2);
  }
  return wav;
}

const output = new URL('../assets/windscar/fieldwork/sounds/', import.meta.url);
await mkdir(output, { recursive: true });
for (const [name, { duration, peak, layers }] of cues) {
  const samples = new Float32Array(Math.floor(duration * sampleRate));
  for (const [layer, args] of layers) layer(samples, ...args);
  await writeFile(new URL(`${name}.wav`, output), encode(samples, peak));
}
await writeFile(new URL('sunthread-beam-loop.wav', output), encode(beamLoop(), .57));
console.log(`Wrote ${cues.size + 1} original Windscar sound files.`);
