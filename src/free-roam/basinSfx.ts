import type { SoundCue, SoundEvent, SoundState } from './sim/sound';
import type { Position, RoamSnapshot } from './sim/types';

const assets = import.meta.glob<string>('../../assets/windscar/fieldwork/sounds/*.wav', {
  eager: true, query: '?url', import: 'default',
});
const pitchVariation = [.98, 1.01, 1.03, .99];
const maxVoices = 8;
const eventLifetime = 32;
const beamCue = 'sunthread-beam-loop';
const chimes = ['field-chime-low', 'field-chime-middle', 'field-chime-high'] as const;

export function createSoundCursor() {
  let previousTick: number | undefined;
  let lastId = 0;
  return (state: SoundState, tick: number, silent: boolean) => {
    const reset = previousTick !== undefined && (tick < previousTick || state.nextId - 1 < lastId);
    const after = reset ? 0 : lastId;
    const events = silent || previousTick === undefined ? []
      : state.events.filter((event) => event.id > after && tick - event.tick <= eventLifetime);
    previousTick = tick;
    lastId = state.nextId - 1;
    return { events, reset };
  };
}

type Voice = { source: AudioBufferSourceNode; gain: GainNode; pan: StereoPannerNode };
type SoundFrame = Pick<RoamSnapshot, 'zone' | 'tick' | 'sound' | 'magic'> & { player: Position };

export function makeBasinSfx(context: AudioContext, output: GainNode, fallback?: (cue: SoundCue) => AudioBuffer | undefined) {
  const mix = context.createDynamicsCompressor();
  mix.threshold.value = -12;
  mix.ratio.value = 4;
  mix.connect(output);
  const buffers = new Map<SoundCue, Promise<AudioBuffer | undefined>>();
  const downloads = new AbortController();
  const voices = new Set<Voice>();
  const consume = createSoundCursor();
  let audible = false;
  let disposed = false;
  let epoch = 0;
  let tick = 0;
  let lastZone: RoamSnapshot['zone'] | undefined;
  let listener: Position = { x: 0, y: 0, z: 0 };
  let yaw = 0;
  let beamRequest = 0;
  let beamWanted = false;
  let beam: Voice | undefined;

  function load(cue: SoundCue) {
    let pending = buffers.get(cue);
    if (!pending) {
      const url = assets[`../../assets/windscar/fieldwork/sounds/${cue}.wav`];
      pending = url
        ? fetch(url, { signal: downloads.signal }).then((response) => {
          if (!response.ok) throw new Error(`Audio cue unavailable: ${cue}`);
          return response.arrayBuffer();
        }).then((bytes) => context.decodeAudioData(bytes)).catch(() => fallback?.(cue))
        : Promise.resolve(fallback?.(cue));
      buffers.set(cue, pending);
    }
    return pending;
  }

  function placement(at: Position, radius: number) {
    const dx = at.x - listener.x, dy = at.y - listener.y, dz = at.z - listener.z;
    const distance = Math.hypot(dx, dy * .7, dz);
    return {
      falloff: Math.max(0, 1 - distance / radius) ** 2,
      pan: Math.max(-.85, Math.min(.85, (dx * Math.cos(yaw) - dz * Math.sin(yaw)) / 15)),
    };
  }

  function connect(clip: AudioBuffer, volume: number, position: number): Voice {
    const source = context.createBufferSource();
    const gain = context.createGain();
    const pan = context.createStereoPanner();
    source.buffer = clip;
    gain.gain.value = volume;
    pan.pan.value = position;
    source.connect(gain).connect(pan).connect(mix);
    const voice = { source, gain, pan };
    source.onended = () => {
      voices.delete(voice);
      source.disconnect();
      gain.disconnect();
      pan.disconnect();
    };
    return voice;
  }

  function stopVoice(voice: Voice) {
    voice.gain.gain.setTargetAtTime(0, context.currentTime, .009);
    voice.source.stop(context.currentTime + .036);
    voices.delete(voice);
  }

  function play(event: SoundEvent) {
    const requestEpoch = epoch;
    if (event.cue === beamCue || placement(event.at, 36).falloff < .015) return;
    void load(event.cue).then((clip) => {
      if (!clip || !audible || disposed || requestEpoch !== epoch || tick - event.tick > eventLifetime) return;
      const { falloff, pan } = placement(event.at, 36);
      if (falloff < .015) return;
      const oldest = voices.values().next().value;
      if (oldest && voices.size >= maxVoices) stopVoice(oldest);
      const voice = connect(clip, falloff * .50, pan);
      voice.source.playbackRate.value = pitchVariation[event.id % pitchVariation.length];
      voices.add(voice);
      voice.source.start();
    });
  }

  function setBeam(on: boolean) {
    if (beamWanted === on) return;
    beamWanted = on;
    const ticket = ++beamRequest;
    if (!on) {
      if (beam) stopVoice(beam);
      beam = undefined;
      return;
    }
    void load(beamCue).then((clip) => {
      if (!clip || disposed || !beamWanted || ticket !== beamRequest) return;
      beam = connect(clip, 0, 0);
      beam.source.loop = true;
      beam.source.start();
      beam.gain.gain.setTargetAtTime(.19, context.currentTime, .025);
    });
  }

  function silence() {
    epoch++;
    for (const voice of voices) stopVoice(voice);
    setBeam(false);
  }

  return {
    prime() {
      for (const cue of ['ember-bolt-release', 'ember-bolt-impact', 'field-discovery', 'field-pickup'] as const) void load(cue);
    },
    update(world: SoundFrame, cameraYaw: number, muted: boolean, comparing: boolean, chimeTrial = false) {
      if (comparing) {
        if (audible) silence();
        audible = false;
        return;
      }
      const changingZone = lastZone !== undefined && lastZone !== world.zone;
      const { events, reset } = consume(world.sound, world.tick, muted || changingZone);
      if (changingZone || reset || (audible && muted)) silence();
      lastZone = world.zone;
      tick = world.tick;
      listener = world.player;
      yaw = cameraYaw;
      audible = !muted;
      if (audible) {
        const { selected } = world.magic;
        void load(`${selected}-release`);
        void load(`${selected}-impact`);
        if (selected === 'ridge-lightning') void load('ridge-lightning-charge');
        if (selected === 'sunthread-beam') void load(beamCue);
        if (chimeTrial) {
          for (const note of chimes) void load(note);
        }
      }
      for (const event of events) play(event);
      setBeam(audible && world.magic.cast?.id === 'sunthread-beam');
    },
    dispose() {
      disposed = true;
      downloads.abort();
      silence();
      mix.disconnect();
    },
  };
}
