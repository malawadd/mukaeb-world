import type { BossId } from '../catalog';
import { makeSoundSpace, type SoundSpace } from './soundSpace';

type Event = 'gate' | 'seal' | 'reveal' | 'victory' | 'fall';
type Theme = {
  root: number;
  mode: number[];
  air: number;
  decay: number;
  beat: number;
  rhythm: string;
};

// The pitches are semitones above each hall's fundamental. Keep the fifth
// common to all seven so the same traversal cues work in every key.
const themes: Record<BossId, Theme> = {
  gloves:    { root: 73.42, mode: [0, 2, 5, 7, 9, 12], air: 560, decay: 3.2, beat: .31, rhythm: 'X..x..x.x...' },
  gauntlets: { root: 55, mode: [0, 1, 3, 7, 8, 12], air: 190, decay: 2.4, beat: .38, rhythm: 'X...X.x.' },
  cannon:    { root: 65.41, mode: [0, 2, 4, 7, 11, 12], air: 335, decay: 4, beat: .4, rhythm: 'X...x...x...' },
  frost:     { root: 82.41, mode: [0, 2, 3, 7, 10, 12], air: 1320, decay: 3.6, beat: .275, rhythm: 'X..x...x..' },
  bloom:     { root: 87.31, mode: [0, 2, 4, 7, 9, 12], air: 890, decay: 2, beat: .33, rhythm: 'X.x...X..x..' },
  sun:       { root: 69.3, mode: [0, 1, 4, 7, 8, 12], air: 720, decay: 2.8, beat: .29, rhythm: 'X..x..x.' },
  magnet:    { root: 61.74, mode: [0, 3, 5, 7, 10, 12], air: 225, decay: 3, beat: .35, rhythm: 'X.x.X..x.x..' },
};

function compose(id: BossId, space: SoundSpace) {
  const { tone, gust, percussion, mix, score } = space;
  const { root, mode, beat, rhythm } = themes[id];
  const note = (degree: number, octave = 1) => root * 2 ** (mode[degree] / 12 + octave);
  const spread = () => (Math.random() - .5) * 1.36;
  let phrase = 0, step = 0, seal = 0;
  let nextPad = 0, nextCall = 0, nextBeat = 0;
  let restUntil = 0;

  function call(t: number, room: number) {
    const hz = note((phrase + room) % mode.length, 2);
    const side = spread();
    switch (id) {
      case 'gloves': // Distant bronze bells, caught by a gust.
        gust(t, 380, .12, .5, 2.7, side);
        tone(t + .45, hz, .023, .015, 3.3, side);
        tone(t + .45, hz * 2.73, .008, .004, 1.5, side);
        break;
      case 'gauntlets':
        gust(t, 150, .19, .012, 1.9, side);
        tone(t, root * 3.02, .035, .008, 1.7, side, root * 2.97, 'triangle');
        tone(t + .52, hz * 1.63, .018, .008, 2.1, -side);
        break;
      case 'cannon': // Whale song underneath a glint of starlight.
        tone(t, hz * .34, .029, 1.1, 4.6, side, hz * .5);
        tone(t + 1.3, hz * .5, .018, .65, 3.4, -side, hz * .375);
        tone(t + 1.7, hz * 2, .009, .075, 2.9, side);
        break;
      case 'frost':
        for (let i = 0; i < 3; i++) {
          const ping = hz * [2, 3, 1.5][i];
          tone(t + i * .17, ping, .015 / (i + 1), .004, 1.8, side - i * .13, ping * 1.06);
        }
        break;
      case 'bloom':
        gust(t, 1750, .037, .38, 1.8, side);
        tone(t + .23, hz * 2, .013, .036, .51, side, hz * 3);
        tone(t + .46, hz * 2.5, .01, .038, .63, side, hz * 2);
        break;
      case 'sun':
        for (const harmonic of [1, 2.005, 3]) {
          tone(t, hz * harmonic, .018 / harmonic, .79, 3.7, side, hz * harmonic * .995, 'triangle');
        }
        break;
      case 'magnet':
        for (const pole of [-1, 1]) {
          tone(t + (pole + 1) * .26, hz * (1 + pole * .32), .02, .17, 1.6, pole * .65, hz, 'triangle');
        }
    }
  }

  function tick(now: number, room: number, intensity: number) {
    if (now < restUntil) return;
    if (now + .17 >= nextPad) {
      const t = Math.max(nextPad, now + .015);
      const key = [0, 3, 2, 4, 0][(phrase + room) % 5];
      const bass = phrase % 3 === 2 ? note(3, 0) : root;
      const high = note(key, 1);
      tone(t, bass, .048, 1.7, 11, -.12, bass, 'triangle');
      tone(t, root * 2.003, .021, 2.4, 9.2, .29);
      tone(t + .28, high, .024, 1.9, 8.8, -.47);
      tone(t + .59, high * 1.004, .014, 2, 8.2, .47);
      if (room > 0) tone(t + 1.3, note(3, 2), .007 + room * .0016, 1.4, 7, spread());
      nextPad = t + 3.35 + Math.random() * 1.08;
      phrase++;
    }
    if (now + .17 >= nextCall) {
      const t = Math.max(nextCall, now + .07);
      call(t, room);
      nextCall = t + 5.2 + Math.random() * 6.8;
    }
    if (intensity <= .005 || now + .17 < nextBeat) return;
    const t = Math.max(nextBeat, now + .018);
    const accent = rhythm[step % rhythm.length];
    if (accent !== '.') {
      const down = accent === 'X';
      tone(t, root * 1.87, down ? .096 : .049, .009, down ? 1.4 : .78, 0, root * .88, 'sine', percussion);
      gust(t, down ? 265 : 555, .12, .006, .6, spread() * .5, percussion);
      tone(t, note(down ? 0 : 3), .037, .035, 1.45, -.15, note(down ? 0 : 3), 'triangle', percussion);
    }
    if (step % rhythm.length === 0) {
      const lead = note([2, 3, 4, 1][phrase % 4], 2);
      tone(t, lead * .99, .022, .6, 4.3, .33, lead, 'triangle', percussion);
    }
    step++;
    nextBeat = t + beat * (1.12 - intensity * .2);
  }

  function cue(event: Event, now: number) {
    const t = now + .012;
    if (event === 'seal') {
      const hz = note([0, 2, 3, 5][seal++ % 4], 2);
      tone(t, hz, .08, .013, 2.2, -.21, hz, 'sine', mix);
      tone(t + .105, hz * 1.5, .03, .016, 1.55, .3, hz * 1.5, 'sine', mix);
      return;
    }
    seal = step = 0;
    const fall = event === 'fall';
    const victory = event === 'victory';
    const reveal = event === 'reveal';
    const passage = reveal || victory;
    restUntil = t + (fall ? 1.4 : victory ? 2.7 : reveal ? 1.1 : .4);
    score.gain.cancelScheduledValues(now);
    score.gain.setTargetAtTime(.18, now, .065);
    score.gain.setTargetAtTime(1, restUntil, .47);
    gust(t, fall ? 360 : 175, .27, .1, 2.4, 0, mix);
    tone(t, root * 2, .104, .024, 2.7, 0, root * (fall ? .5 : 1), 'triangle', mix);
    const notes = fall ? [3, 2, 0] : victory ? [0, 2, 3, 5] : reveal ? [0, 3, 5] : [3, 0];
    notes.forEach((degree, i) => {
      const hz = note(degree, passage ? 2 : 1);
      tone(t + .09 + i * .21, hz, .047, passage ? .15 : .042, 3.6, i * .24 - .34, hz, 'sine', mix);
    });
    if (passage) gust(t, 1100, .077, .56, 2.9, .24, mix);
  }

  return { tick, cue };
}

export function createAmbience(id: BossId) {
  let ctx: AudioContext | undefined;
  let space: SoundSpace | undefined;
  let music: ReturnType<typeof compose> | undefined;
  let started = false, enabled = true, disposed = false;
  let room = 0, intensity = 0;
  let timer: number | undefined, pause: number | undefined;

  function tick() {
    if (ctx?.state === 'running') music?.tick(ctx.currentTime, room, intensity);
  }

  function sync() {
    if (disposed || !started) return;
    const audible = enabled && !document.hidden;
    window.clearTimeout(pause);
    if (!audible) {
      window.clearInterval(timer);
      timer = undefined;
      space?.fade(false);
      if (ctx) pause = window.setTimeout(() => void ctx?.suspend().catch(() => {}), 80);
      return;
    }
    if (!ctx) {
      try {
        ctx = new AudioContext();
        space = makeSoundSpace(ctx, themes[id].air, themes[id].decay);
        music = compose(id, space);
        space.blend(room, intensity);
      } catch {
        void ctx?.close().catch(() => {});
        ctx = undefined;
        return;
      }
    }
    if (ctx.state !== 'running') void ctx.resume().catch(() => {});
    if (timer !== undefined) return;
    space?.fade(true);
    tick();
    timer = window.setInterval(tick, 88);
  }

  return {
    start() {
      if (disposed || typeof document === 'undefined') return;
      if (!started) document.addEventListener('visibilitychange', sync);
      started = true;
      sync();
    },
    setSound(on: boolean) {
      if (enabled === on) return;
      enabled = on;
      sync();
    },
    update(currentRoom: number, amount: number) {
      const nextRoom = Math.min(4, Math.max(0, Math.round(currentRoom)));
      const nextIntensity = Math.min(1, Math.max(0, amount));
      if (room === nextRoom && Math.abs(nextIntensity - intensity) < .005) return;
      room = nextRoom;
      intensity = nextIntensity;
      space?.blend(room, intensity);
    },
    cue(event: Event) {
      if (timer !== undefined && ctx) music?.cue(event, ctx.currentTime);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      if (!started) return;
      document.removeEventListener('visibilitychange', sync);
      window.clearTimeout(pause);
      window.clearInterval(timer);
      timer = undefined;
      space?.fade(false);
      const old = ctx;
      if (old) window.setTimeout(() => void old.close().catch(() => {}), 65);
      ctx = space = music = undefined;
    },
  };
}
