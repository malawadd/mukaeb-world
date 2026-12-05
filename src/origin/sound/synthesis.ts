import type { ClipName } from './cues';

const sampleRate = 22_050;
const tau = Math.PI * 2;
const pitches = { a3: 220, c4: 261.63, d4: 293.66, e4: 329.63, g4: 392, a4: 440 };

function fade(time: number, length: number, ramp: number) {
  return Math.max(0, Math.min(1, time / ramp, (length - time) / ramp));
}

function gaussian(time: number, center: number, width: number) {
  const distance = (time - center) / width;
  return Math.exp(-distance * distance);
}

function noiseMachine(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2147483648 - 1;
  };
}

function sample(context: AudioContext, length: number, waveform: (time: number) => number) {
  const buffer = context.createBuffer(1, Math.floor(sampleRate * length), sampleRate);
  const channel = buffer.getChannelData(0);
  for (let i = 0; i < channel.length; i++) channel[i] = waveform(i / sampleRate);
  return buffer;
}

function wind(context: AudioContext, indoor: boolean) {
  const random = noiseMachine(indoor ? 18936 : 69767);
  const length = 6;
  let low = 0, medium = 0;
  return sample(context, length, (time) => {
    const dust = random();
    low += (dust - low) * .021;
    medium += (dust - medium) * .055;
    const swell = .67 + .25 * Math.sin(tau * time / length) + .08 * Math.cos(tau * time / (length * .5) + .7);
    return (indoor ? low * .92 + medium * .24 : low * .79 + medium * .62) * swell * fade(time, length, .095);
  });
}

function fabric(context: AudioContext, breathing: boolean) {
  const random = noiseMachine(breathing ? 13745 : 3071);
  const length = breathing ? 1.26 : 1.08;
  let air = 0, dull = 0;
  return sample(context, length, (time) => {
    const dust = random();
    air += (dust - air) * (breathing ? .059 : .19);
    dull += (dust - dull) * .025;
    const effort = breathing ? Math.sin(Math.PI * time / length) ** 1.6
      : Math.exp(-6.1 * time) * (.59 + .41 * Math.sin(52 * time + 1) ** 2)
        + .29 * gaussian(time, .36, .13);
    return (air - dull * .72) * effort * fade(time, length, .045) * (breathing ? .77 : 1.45);
  });
}

function firstCry(context: AudioContext) {
  const random = noiseMachine(50463);
  const length = 1.75;
  let phase = 0, air = 0;
  return sample(context, length, (time) => {
    air += (random() - air) * .12;
    const voice = Math.max(0, time - .24);
    const pulse = gaussian(voice, .29, .21) + .45 * gaussian(voice, .92, .15);
    const tremor = Math.sin(voice * tau * 6.04) * 18;
    const frequency = 447 + 119 * gaussian(voice, .18, .16) - voice * 73 + tremor;
    phase += frequency * tau / sampleRate;
    const timbre = .49 * Math.sin(phase) + .21 * Math.sin(phase * 2 + .11)
      + .18 * Math.sin(phase * 3 + .29) + .05 * Math.sin(phase * 4);
    const intake = gaussian(time, .14, .083) * .81;
    return (intake * air + pulse * Math.min(1, voice * 26) * (timbre * .63 + air * .23)) * fade(time, length, .039);
  });
}

function footstep(context: AudioContext) {
  const random = noiseMachine(3348);
  let low = 0;
  const length = .36;
  return sample(context, length, (time) => {
    low += (random() - low) * .36;
    const heel = Math.exp(-29 * time) * Math.sin(tau * (69 * time - 36 * time ** 2)) * .60;
    const crunch = low * (Math.exp(-19 * time) * .68 + .32 * gaussian(time, .082, .03));
    return (heel + crunch) * fade(time, length, .009) * .79;
  });
}

function bird(context: AudioContext) {
  const length = .87;
  let phase = 0;
  return sample(context, length, (time) => {
    const noteTime = time < .36 ? time : time - .36;
    const whistle = (time < .36 ? 1530 : 1830) + 660 * Math.sin(Math.PI * Math.min(noteTime * 2.3, 1));
    const envelope = Math.max(0, Math.sin(Math.PI * Math.min(noteTime / .3, 1))) ** 2.3;
    phase += whistle * tau / sampleRate;
    return (Math.sin(phase) + .11 * Math.sin(2 * phase)) * envelope * fade(time, length, .022) * .26;
  });
}

function note(context: AudioContext, frequency: number) {
  const length = 3.2;
  return sample(context, length, (time) => {
    const phase = tau * frequency * time;
    const body = (Math.sin(phase) * .44 + Math.sin(phase * 2.006 + .39) * .14) * Math.exp(-1.5 * time);
    const hammer = (Math.sin(phase * 3.021) * .16 + Math.sin(phase * 4.091) * .05) * Math.exp(-6.5 * time);
    const sympathetic = Math.sin(phase * .498 + .17) * .17 * Math.exp(-2.8 * time);
    return (body + hammer + sympathetic) * fade(time, length, .048) * .82;
  });
}

export function createOriginClip(context: AudioContext, id: ClipName) {
  switch (id) {
    case 'air': return wind(context, true);
    case 'wind': return wind(context, false);
    case 'linen': return fabric(context, false);
    case 'breath': return fabric(context, true);
    case 'newborn': return firstCry(context);
    case 'step': return footstep(context);
    case 'bird': return bird(context);
    default: return note(context, pitches[id]);
  }
}
