import { useEffect, useRef } from 'react';
import { makeBasinSfx } from './basinSfx';
import { worldWind } from './basinWind';
import { aqueductWaterfall } from './sim/aqueductLayout';
import type { RoamSnapshot } from './sim/types';

type Layer = { source: AudioBufferSourceNode; gain: GainNode; pan: StereoPannerNode };
type Ambience = ReturnType<typeof makeAmbience>;

function makeNoise(context: AudioContext) {
  const buffer = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
  const samples = buffer.getChannelData(0);
  let random = 2145;
  for (let i = 0; i < samples.length; i++) {
    random = (Math.imul(random, 1664525) + 1013904223) >>> 0;
    samples[i] = random / 2147483648 - 1;
  }
  return buffer;
}

function makeLayer(context: AudioContext, output: GainNode, buffer: AudioBuffer, frequency: number, q: number, phase: number): Layer {
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = context.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = frequency;
  filter.Q.value = q;
  const gain = context.createGain();
  gain.gain.value = 0;
  const pan = context.createStereoPanner();
  source.connect(filter).connect(gain).connect(pan).connect(output);
  source.start(0, phase);
  return { source, gain, pan };
}

type SoundPoint = { x: number; z: number };
const water = { x: 43, z: -50 };
const court = { x: -3, z: 12 };
const spring = { x: -123, z: 86.0, y: 13 };

function makeAmbience() {
  const context = new AudioContext();
  const output = context.createGain();
  output.gain.value = 0;
  output.connect(context.destination);
  const effects = makeBasinSfx(context, output);
  effects.prime();
  const buffer = makeNoise(context);
  const air = makeLayer(context, output, buffer, 195, .45, .1);
  const spillway = makeLayer(context, output, buffer, 750, .65, .9);
  const forebay = makeLayer(context, output, buffer, 940, .51, 1.25);
  const springFalls = makeLayer(context, output, buffer, 1250, .60, 2.74);
  const market = makeLayer(context, output, buffer, 390, 3.7, 1.6);
  const wheels = makeLayer(context, output, buffer, 230, 1.3, 2.3);
  const rattle = context.createOscillator();
  const modulation = context.createGain();
  rattle.type = 'triangle';
  rattle.frequency.value = 4;
  rattle.connect(modulation).connect(wheels.gain.gain);
  rattle.start();

  function locate(layer: Layer, afar: SoundPoint, listener: SoundPoint, radius: number, strength: number, yaw: number) {
    const dx = afar.x - listener.x, dz = afar.z - listener.z;
    const distance = Math.hypot(dx, dz);
    const falloff = Math.max(0, 1 - distance / radius) ** 2;
    const right = dx * Math.cos(yaw) - dz * Math.sin(yaw);
    layer.pan.pan.setTargetAtTime(Math.max(-.85, Math.min(.85, right / 18)), context.currentTime, .2);
    layer.gain.gain.setTargetAtTime(strength * falloff, context.currentTime, .24);
    return falloff;
  }

  return {
    resume() { if (context.state !== 'running') void context.resume().catch(() => {}); },
    update(snapshot: RoamSnapshot, yaw: number, muted: boolean, comparing: boolean) {
      const { player, tick, zone, vehicles } = snapshot;
      const interior = zone === 'cistern';
      const movingCart = Object.values(vehicles).reduce((nearest, candidate) => (
        candidate.speed > .25 && Math.hypot(candidate.x - player.x, candidate.z - player.z)
        < Math.hypot(nearest.x - player.x, nearest.z - player.z) ? candidate : nearest
      ), { x: Infinity, z: Infinity, speed: 0 });
      const wind = worldWind(tick / 60);
      const daylight = snapshot.life.day.daylight;
      output.gain.setTargetAtTime(muted || comparing ? 0 : .52, context.currentTime, .18);
      effects.update(snapshot, yaw, muted, comparing, snapshot.field.activeTrial?.id === 'echo-chimes');
      air.gain.gain.setTargetAtTime((interior ? .11 : player.y > 10 ? .29 : .22) * wind.strength, context.currentTime, .22);
      air.pan.pan.setTargetAtTime(interior ? 0 : Math.sin(wind.yaw - yaw) * .36, context.currentTime, .3);
      locate(spillway, interior ? { x: 0, z: -2 } : water, player, interior ? 47 : 42, .41, yaw);
      const waterHeight = Math.max(0, 1 - Math.abs(player.y - aqueductWaterfall.y * .5) / 19);
      locate(forebay, aqueductWaterfall, player, 30, interior ? 0 : waterHeight * .27, yaw);
      const springHeight = Math.max(0, 1 - Math.abs(player.y - spring.y) / 31);
      locate(springFalls, spring, player, 43, interior ? 0 : springHeight * .27, yaw);
      locate(market, court, player, 26, interior ? 0 : (.16 + Math.sin(tick / 58) * .04) * daylight, yaw);
      const wheelFalloff = locate(wheels, movingCart.speed ? movingCart : player, player, 22, interior ? 0 : Math.min(.26, movingCart.speed * .027), yaw);
      rattle.frequency.setTargetAtTime(Math.max(2, movingCart.speed * .9), context.currentTime, .18);
      modulation.gain.setTargetAtTime(interior || movingCart.speed < .25 ? 0 : .09 * wheelFalloff, context.currentTime, .2);
    },
    dispose() {
      effects.dispose();
      for (const layer of [air, spillway, forebay, springFalls, market, wheels]) layer.source.stop();
      rattle.stop();
      void context.close().catch(() => {});
    },
  };
}

export function useBasinAudio(snapshot: RoamSnapshot, yaw: number, muted: boolean, comparing = false) {
  const audio = useRef<Ambience | null>(null);
  const latest = useRef({ snapshot, yaw, muted, comparing });
  useEffect(() => {
    latest.current = { snapshot, yaw, muted, comparing };
    audio.current?.update(snapshot, yaw, muted || document.hidden, comparing);
  }, [snapshot, yaw, muted, comparing]);

  useEffect(() => {
    function activate() {
      const { snapshot, yaw, muted, comparing } = latest.current;
      if (muted || comparing || document.hidden) return;
      try { audio.current ??= makeAmbience(); }
      catch { return; }
      audio.current.resume();
      audio.current.update(snapshot, yaw, muted, comparing);
    }
    function visibility() {
      const { snapshot, yaw, muted, comparing } = latest.current;
      audio.current?.update(snapshot, yaw, muted || document.hidden, comparing);
    }
    window.addEventListener('pointerup', activate);
    window.addEventListener('keydown', activate);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      window.removeEventListener('pointerup', activate);
      window.removeEventListener('keydown', activate);
      document.removeEventListener('visibilitychange', visibility);
      audio.current?.dispose();
      audio.current = null;
    };
  }, []);
}
