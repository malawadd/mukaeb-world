import { useEffect, useRef, useState } from 'react';
import { createQualityMonitor, useWorldGraphics } from '../graphics/quality';
import type { MukaebAppearance } from '../character/appearance';
import { createConversationClock } from '../playground/conversationClock';
import type { GameControls } from '../playground/controls';
import { WORLD_STEP } from '../playground/world';
import type { ChildhoodSpeaker } from './childhoodDialogue';
import { createChildhood, readLantern, stepChildhood } from './childhoodWorld';

type Status = 'loading' | 'ready' | 'unavailable';
type Renderer = Awaited<ReturnType<typeof import('./originStage')['mountChildhood']>>;

export function useChildhoodScene(appearance: MukaebAppearance, completed: boolean) {
  const host = useRef<HTMLDivElement>(null);
  const controls = useRef<GameControls | null>(null);
  const [look] = useState(appearance);
  const [snapshot, setSnapshot] = useState(() => createChildhood(completed));
  const state = useRef(snapshot);
  const conversationClock = useRef(createConversationClock<ChildhoodSpeaker>());
  const [attempt, setAttempt] = useState(0);
  const [status, setStatus] = useState<Status>(completed ? 'ready' : 'loading');
  const [needStage] = useState(!completed);
  const worldQuality = useWorldGraphics();

  useEffect(() => {
    const target = host.current;
    if (!target || !needStage) return;
    setStatus('loading');
    const monitor = createQualityMonitor();
    const slot = document.createElement('div');
    slot.className = 'origin-canvas-slot';
    target.append(slot);
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let renderer: Renderer | undefined;
    let active = true;
    let failed = false;
    let ready = false;
    let visibleAt = -1;
    let previous: number | undefined;
    let elapsed = 0;
    let accumulator = 0;
    let handle = 0;

    function unavailable() {
      if (!active || failed) return;
      failed = true;
      clearTimeout(startup);
      cancelAnimationFrame(handle);
      setStatus('unavailable');
    }

    function draw(now: number) {
      if (!active || failed || !renderer) return;
      if (document.hidden) previous = undefined;
      else {
        const delta = (now - (previous ?? now)) / 1000;
        accumulator += Math.min(.1, delta);
        previous = now;
        while (accumulator >= WORLD_STEP) {
          const input = controls.current?.read();
          if (input) state.current = stepChildhood(state.current, input);
          elapsed += WORLD_STEP;
          accumulator -= WORLD_STEP;
        }
        const current = state.current;
        const speaker: ChildhoodSpeaker | null = current.dialogue ? 'mom' : current.lantern === 'placed' ? 'dad' : null;
        const seconds = conversationClock.current.update(speaker, Math.min(.25, delta));
        const conversation = speaker && seconds !== null ? { speaker, seconds } : undefined;
        slot.dataset.conversationSpeaker = speaker ?? '';
        if (seconds === null) delete slot.dataset.conversationMs;
        else slot.dataset.conversationMs = String(Math.round(seconds * 1000));
        renderer.draw({ ...current.player, elapsed, conversation, holding: current.lantern === 'held' },
          readLantern(current), current.lantern === 'placed', motion.matches);
        if (failed) return;
        monitor(now);
        if (!ready) { ready = true; clearTimeout(startup); setStatus('ready'); }
        if (now - visibleAt > 45 || current.lantern === 'placed') { visibleAt = now; setSnapshot(current); }
      }
      handle = requestAnimationFrame(draw);
    }

    const startup = setTimeout(unavailable, 15_000);
    void import('./originStage').then(async ({ mountChildhood }) => {
      if (!active || failed) return;
      const mounted = await mountChildhood(slot, look, unavailable);
      if (!active || failed) { mounted.destroy(); return; }
      renderer = mounted;
      handle = requestAnimationFrame(draw);
    }).catch(unavailable);

    return () => {
      active = false;
      clearTimeout(startup);
      cancelAnimationFrame(handle);
      renderer?.destroy();
      slot.remove();
    };
  }, [look, attempt, needStage, worldQuality]);

  return {
    host, controls, snapshot, status,
    retry() { setStatus('loading'); setAttempt((current) => current + 1); },
  };
}
