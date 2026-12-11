// Short reflections give the halls width. Only the upper register feeds the
// long tail, so low notes leave room for the game's hit and warning sounds.
export function makeSoundSpace(ctx: AudioContext, airHz: number, decay: number) {
  function gain(level: number) {
    const node = ctx.createGain();
    node.gain.value = level;
    return node;
  }

  function filter(type: BiquadFilterType, hz: number, q = .7) {
    const node = ctx.createBiquadFilter();
    node.type = type;
    node.frequency.value = hz;
    node.Q.value = q;
    return node;
  }

  function modulate(param: AudioParam, hz: number, depth: number) {
    const lfo = ctx.createOscillator();
    lfo.frequency.value = hz;
    lfo.connect(gain(depth)).connect(param);
    lfo.start();
  }

  const mix = gain(1);
  const master = gain(0);
  const percussion = gain(0);
  const score = gain(1);
  percussion.connect(score).connect(mix);
  mix.connect(master).connect(ctx.destination);

  const hall = ctx.createConvolver();
  const impulse = ctx.createBuffer(2, Math.ceil(ctx.sampleRate * decay), ctx.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const samples = impulse.getChannelData(channel);
    const preDelay = Math.floor((.035 + channel * .009) * ctx.sampleRate);
    for (let i = preDelay; i < samples.length; i++) {
      const t = (i - preDelay) / (samples.length - preDelay);
      samples[i] = (2 * Math.random() - 1) * (1 - t) ** 4 * Math.min(1, t * 80);
    }
  }
  hall.buffer = impulse;
  const wet = gain(.45);
  const send = filter('highpass', 135);
  mix.connect(send).connect(filter('lowpass', 3200)).connect(hall).connect(wet).connect(master);
  for (const side of [-1, 1]) {
    const delay = ctx.createDelay();
    delay.delayTime.value = .197 + side * .058;
    const pan = ctx.createStereoPanner();
    pan.pan.value = side * .73;
    send.connect(delay).connect(filter('lowpass', 1800)).connect(gain(.12)).connect(pan).connect(master);
  }

  const noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = 2 * Math.random() - 1;
  function wind(hz: number, rate: number, amplitude: number, offset: number) {
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    source.playbackRate.value = rate;
    const band = filter('bandpass', hz, 1.3);
    const level = gain(amplitude);
    const pan = ctx.createStereoPanner();
    modulate(band.frequency, .019 * rate, hz * .34);
    modulate(level.gain, .053 * rate, amplitude * .36);
    modulate(pan.pan, .033 * rate, .55);
    source.connect(band).connect(level).connect(pan).connect(mix);
    source.start(0, offset);
  }
  wind(airHz, 1, .078 * Math.sqrt(410 / airHz), .4);
  wind(airHz * .41, .817, .073 * Math.sqrt(410 / airHz), 2);

  function envelope(source: AudioScheduledSourceNode, signal: AudioNode, at: number, level: number,
    attack: number, length: number, position: number, bus: AudioNode) {
    const amp = gain(0);
    const pan = ctx.createStereoPanner();
    pan.pan.value = position;
    signal.connect(amp).connect(pan).connect(bus);
    amp.gain.setValueAtTime(0, at);
    amp.gain.linearRampToValueAtTime(level, at + attack);
    amp.gain.exponentialRampToValueAtTime(.00001, at + length);
    amp.gain.linearRampToValueAtTime(0, at + length + .01);
    source.onended = () => {
      source.disconnect();
      signal.disconnect();
      amp.disconnect();
      pan.disconnect();
    };
    source.start(at);
    source.stop(at + length + .02);
  }

  function tone(at: number, hz: number, level: number, attack: number, length: number,
    pan = 0, endHz = hz, wave: OscillatorType = 'sine', bus: AudioNode = score) {
    const osc = ctx.createOscillator();
    osc.type = wave;
    osc.frequency.setValueAtTime(hz, at);
    osc.frequency.exponentialRampToValueAtTime(endHz, at + Math.min(attack + .24, length * .76));
    envelope(osc, osc, at, level, attack, length, pan, bus);
  }

  function gust(at: number, hz: number, level: number, attack: number, length: number, pan = 0, bus: AudioNode = score) {
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.playbackRate.value = .9 + Math.random() * .2;
    const band = filter('bandpass', hz, 1.1);
    source.connect(band);
    envelope(source, band, at, level, attack, length, pan, bus);
  }

  function blend(room: number, intensity: number) {
    const now = ctx.currentTime;
    wet.gain.setTargetAtTime(.4 + room * .095, now, .8);
    percussion.gain.setTargetAtTime(intensity, now, .35);
  }

  function fade(on: boolean) {
    master.gain.setTargetAtTime(on ? .68 : 0, ctx.currentTime, on ? .18 : .009);
  }

  return { tone, gust, blend, fade, percussion, score, mix };
}

export type SoundSpace = ReturnType<typeof makeSoundSpace>;
