import { spawnSync } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { createOriginClip } from '../../src/origin/sound/synthesis.ts';
import { originCues } from '../../src/origin/sound/cues.ts';

const rate = 48_000;
const tau = Math.PI * 2;
const context = {
  createBuffer: (_channels, length, sampleRate) => {
    const samples = new Float32Array(length);
    return { sampleRate, getChannelData: () => samples };
  },
};

function makeMix(seconds) {
  const mix = new Float32Array(seconds * rate * 2);
  function place(at, length, sound, gain, pan = 0) {
    const start = Math.round(at * rate);
    const left = Math.sqrt((1 - pan) / 2) * gain;
    const right = Math.sqrt((1 + pan) / 2) * gain;
    for (let frame = 0; frame < Math.min(length * rate, mix.length / 2 - start); frame++) {
      const sample = sound(frame / rate);
      mix[(start + frame) * 2] += sample * left;
      mix[(start + frame) * 2 + 1] += sample * right;
    }
  }
  function origin(at, id, gain, pan, speed = 1, limit = Infinity) {
    const clip = createOriginClip(context, id);
    const samples = clip.getChannelData(0);
    const length = Math.min(limit, samples.length / clip.sampleRate / speed);
    place(at, length, (time) => {
      const position = time * clip.sampleRate * speed;
      const index = Math.floor(position);
      return (samples[index] + ((samples[index + 1] ?? 0) - samples[index]) * (position - index))
        * Math.min(1, (length - time) / .065);
    }, gain, pan);
  }
  function file(at, path, gain, pan) {
    const decoded = spawnSync('ffmpeg', ['-v', 'error', '-i', path, '-f', 'f32le', '-ac', '1', '-ar', String(rate), 'pipe:1']);
    if (decoded.status !== 0) throw new Error(decoded.stderr.toString() || `Could not decode ${path}`);
    place(at, decoded.stdout.length / 4 / rate, (t) => decoded.stdout.readFloatLE(Math.round(t * rate) * 4), gain, pan);
  }
  async function save(path) {
    const output = Buffer.alloc(44 + mix.length * 2);
    output.write('RIFF', 0); output.writeUInt32LE(output.length - 8, 4); output.write('WAVEfmt ', 8);
    output.writeUInt32LE(16, 16); output.writeUInt16LE(1, 20); output.writeUInt16LE(2, 22);
    output.writeUInt32LE(rate, 24); output.writeUInt32LE(rate * 4, 28); output.writeUInt16LE(4, 32);
    output.writeUInt16LE(16, 34); output.write('data', 36); output.writeUInt32LE(mix.length * 2, 40);
    for (let index = 0; index < mix.length; index++) {
      output.writeInt16LE(Math.round(Math.min(1, Math.max(-1, mix[index])) * 32767), 44 + index * 2);
    }
    await writeFile(path, output);
  }
  return { place, origin, file, save };
}

function score(mix, music = {}) {
  const phrases = music.phrases ?? [
    [10.4, ['a3', 'c4', 'e4', 'g4'], 1.72, .25], [17.6, ['c4', 'e4', 'g4', 'a4'], 1.04, .33],
    [23, ['a3', 'e4', 'a4'], 1.47, .24], [29.5, ['d4', 'a4', 'g4', 'e4'], 1.16, .31],
    [35.4, ['c4', 'e4', 'g4', 'e4', 'a4'], .77, .45], [43.9, ['d4', 'g4', 'e4'], 1.38, .31],
    [51, ['a3', 'c4', 'e4', 'g4', 'a4'], .98, .40], [59, ['g4', 'e4', 'd4'], 1.06, .25],
    [71, ['a3', 'd4'], 1.50, .23], [81, ['a3', 'c4', 'd4'], .80, .31],
    [91, ['a3', 'e4', 'g4', 'a4'], .97, .43], [100, ['c4', 'd4', 'g4', 'e4'], 1.16, .35],
    [110, ['a3', 'c4', 'e4', 'g4'], .88, .29], [120, ['d4', 'g4', 'a4'], 1.42, .27],
    [130, ['a3', 'c4', 'e4', 'g4'], 1.36, .28], [138, ['d4', 'e4', 'g4'], 1.0, .35],
    [144.1, ['c4', 'e4', 'g4', 'a4'], 1.07, .50], [147.3, ['c4', 'e4', 'g4'], .20, .45],
  ];
  for (const [at, notes, step, gain] of phrases) {
    notes.forEach((note, i) => mix.origin(at + i * step, note, gain, (i % 3 - 1) * .24));
  }
  const pads = music.pads ?? [[10, 25, 110, .026], [35, 27, 130.81, .044], [62, 34, 110, .041],
    [96, 25, 130.81, .026], [121, 23, 110, .022], [144, 6, 130.81, .048]];
  for (const [at, duration, root, gain] of pads) {
    mix.place(at, duration, (time) => {
      const swell = Math.sin(Math.PI * time / duration) ** .65;
      return swell * (.52 * Math.sin(tau * root * time) + .29 * Math.sin(tau * root * time * 1.498) + .19 * Math.sin(tau * root * time * 2.003));
    }, gain);
  }
}

function wheels(mix, at, duration) {
  let noise = 9021;
  let low = 0;
  mix.place(at, duration, (time) => {
    noise = (Math.imul(noise, 1664525) + 1013904223) >>> 0;
    low += (noise / 2147483648 - 1 - low) * .095;
    const wheels = Math.sin(tau * 1.7 * time) ** 6;
    const creak = Math.sin(tau * 129 * time + Math.sin(tau * 3 * time)) * wheels * .12;
    return (low * (.4 + .32 * wheels) + creak) * Math.min(1, time * 3, (duration - time) * 2);
  }, .19, .12);
}

const originalAmbience = {
  cart: [35, 10.4],
  steps: [[35.25, 19, .46, .24, .81, -.27, .19, .09], [45.33, 13, .53, .17, 1.19, -.31, .25],
    [99.5, 9, .87, .12, 1.23, .2, -.35]],
  clips: [[0, 'air', .55], [4.1, 'air', .55], [8.6, 'air', .55], [13.7, 'wind', .39], [55.2, 'wind', .29, .15]],
  wildlife: [[57.8, 'ridge-kite', .22, -.43]],
};

function ambience(mix, cues) {
  if (cues.cart) wheels(mix, ...cues.cart);
  for (const [at, count, stride, gain, rate, left = -.27, right = .23, variation = 0] of cues.steps ?? []) {
    for (let i = 0; i < count; i++) mix.origin(at + i * stride, 'step', gain, i % 2 ? left : right, rate + (i % 3) * variation);
  }
  for (const clip of cues.clips ?? []) mix.origin(...clip);
}

function blade(mix, at, pan) {
  let seed = 78113, low = 0;
  mix.place(at - .14, .39, (time) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const noise = seed / 2147483648 - 1;
    low += (noise - low) * .22;
    const sweep = (time - .086) / .061;
    const swing = Math.exp(-sweep * sweep) * (noise - low) * .24;
    const hit = Math.max(0, time - .14);
    const strike = hit > 0 ? Math.exp(-hit * 26) * (Math.sin(hit * tau * 173) * .41 + low * .31) : 0;
    const ring = hit > 0 ? Math.sin(hit * tau * 1130) * Math.exp(-hit * 39) * .075 : 0;
    return (swing + strike + ring) * Math.min(1, time / .018, (.39 - time) / .04);
  }, .59, pan);
}

export async function writeTrailerBed(path, edit, duration = 150) {
  const mix = makeMix(duration);
  const environmentalCues = edit.ambience ?? originalAmbience;
  score(mix, edit.music);
  ambience(mix, environmentalCues);
  let at = 0;
  for (const shot of edit.shots) {
    const from = shot.originAt;
    if (from !== undefined) {
      for (const cue of originCues) {
        if (cue.at >= from && cue.at < from + shot.seconds) {
          const remaining = from + shot.seconds - cue.at + (shot.carryOriginAudio ?? 0);
          mix.origin(at + cue.at - from, cue.clip, cue.gain, cue.pan, cue.rate, remaining);
        }
      }
    }
    at += shot.seconds;
  }
  for (const { at, name, gain, pan } of edit.sounds ?? []) {
    mix.file(at, `assets/windscar/fieldwork/sounds/${name}.wav`, gain, pan);
  }
  for (const [at, name, gain, pan] of environmentalCues.wildlife ?? []) {
    mix.file(at, `assets/windscar/fieldwork/sounds/${name}.wav`, gain, pan);
  }
  for (const [time, pan] of edit.swords ?? []) blade(mix, time, pan);
  await mix.save(path);
}
