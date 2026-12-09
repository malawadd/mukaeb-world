import { useEffect, useRef, useState } from 'react';
import type { View } from '../creatures/preview/stage';
import { createTrialAudio } from './trialAudio';
import { useTrialControls } from './trialControls';
import { createTrial, stepTrial, type TrialState } from './trialSim';

const fixedMs = 1000 / 60;

function speak(audio: ReturnType<typeof createTrialAudio>, before: TrialState, next: TrialState) {
  if (next.event && next.event !== before.event) {
    const { actor, kind } = next.event;
    if (kind === 'hit') audio.play(actor === 'player' ? 'hit' : 'hurt');
    else if (kind === 'block' || kind === 'parry') audio.play(kind);
  }
  const dad = next.dad.action;
  if (dad?.contact !== undefined && dad.age === 0 && before.dad.action !== dad) audio.play('tell');
  const player = next.player.action;
  if (!player || player === before.player.action) return;
  if (player.contact !== undefined && player.age === Math.max(1, player.contact - 4)) audio.play('cut');
  if (player.age === 0 && player.id.startsWith('dodge-')) audio.play('evade');
}

export function useElasticTrial(ready: boolean, view: View, sound: boolean, impactPause: boolean) {
  const [world, setWorld] = useState(createTrial);
  const current = useRef(world);
  const [started, setStarted] = useState(false);
  const [playing, setPlaying] = useState(false);
  const active = playing && ready && world.outcome === 'active';
  const controls = useTrialControls(active);
  const [audio] = useState(createTrialAudio);

  function start() {
    controls.clear();
    current.current = createTrial();
    setWorld(current.current);
    if (sound) audio.resume();
    setStarted(true);
    setPlaying(true);
  }
  function togglePause() {
    if (!playing && sound) audio.resume();
    if (playing) controls.clear();
    setPlaying(!playing);
  }

  useEffect(() => () => audio.destroy(), [audio]);
  useEffect(() => {
    function pause() {
      controls.clear();
      setPlaying(false);
    }
    function visibility() { if (document.hidden) pause(); }
    window.addEventListener('blur', pause);
    document.addEventListener('visibilitychange', visibility);
    return () => {
      window.removeEventListener('blur', pause);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [controls]);
  useEffect(() => {
    if (!active) return;
    let previous: number | undefined;
    let elapsed = 0, frame = 0;
    function tick(now: number) {
      elapsed += previous === undefined ? 0 : Math.min(now - previous, 100);
      previous = now;
      const before = current.current;
      let next = before;
      let showContact = false;
      while (elapsed >= fixedMs && next.outcome === 'active') {
        const step = stepTrial(next, controls.read(), { impactPause });
        if (sound) speak(audio, next, step);
        showContact ||= step.event !== next.event;
        next = step;
        elapsed -= fixedMs;
      }
      current.current = next;
      if (next !== before && (view === 'mesh' || showContact || next.tick % 2 === 0 || next.outcome !== 'active')) setWorld(next);
      if (next.outcome === 'active') frame = requestAnimationFrame(tick);
    }
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      setWorld(current.current);
    };
  }, [active, audio, controls, impactPause, sound, view]);
  return { world, controls, audio, started, playing, active, start, togglePause };
}
