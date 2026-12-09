import { useEffect, useRef, useState } from 'react';
import { mentorLines } from '../tutorial/conversation';
import { mountTutorialRenderer } from '../tutorial/render';
import { advanceTutorial, createTutorial, interactTutorial, stepTutorial, tutorialLayout, type TutorialLesson } from '../tutorial/sim';
import { trailerAppearance } from './appearance';

declare global {
  interface Window {
    mukaebTrailerTraining?: (seconds: number, practice: boolean) => string;
  }
}

function stageLesson(lesson: TutorialLesson, practice: boolean, seconds: number) {
  const initial = createTutorial(lesson);
  const mentor = lesson === 'sword' ? initial.father : initial.mother;
  const near = lesson === 'sword' ? { x: mentor.x, z: mentor.z - 1.32 } : { x: mentor.x + 1.11, z: mentor.z - .48 };
  const dialogue = interactTutorial({ ...initial, player: { ...initial.player, ...near } });
  if (dialogue.stage !== 'dialogue') throw new Error(`The ${lesson} mentor is out of reach.`);
  if (!practice) return dialogue;
  let world = advanceTutorial(dialogue);
  const mark = lesson === 'sword' ? { ...tutorialLayout.strikeStart, z: tutorialLayout.targets.dummy.z - 1.31 } : tutorialLayout.magicStart;
  world = { ...world, player: { ...world.player, ...mark } };
  for (let tick = 0; tick < Math.round(seconds * 60); tick++) {
    const attack = lesson === 'sword' && (tick === 66 || tick === 168);
    const cast = lesson === 'magic' && (tick === 58 || tick === 173);
    world = stepTutorial(world, { x: 0, z: 0, attack, cast, spell: tick < 170 ? 'ember-bolt' : 'frost-shard' });
  }
  return world;
}

export function TrailerTraining({ lesson }: { lesson: TutorialLesson }) {
  const host = useRef<HTMLElement>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const slot = document.createElement('div');
    slot.style.cssText = 'position:absolute;inset:0';
    if (!host.current) return;
    host.current.append(slot);
    let active = true;
    let stage: Awaited<ReturnType<typeof mountTutorialRenderer>> | undefined;
    const mount = requestAnimationFrame(() => void mountTutorialRenderer(slot, trailerAppearance, 'perspective', {
      onUnavailable: () => { if (active) setFailed(true); },
    }).then((renderer) => {
      if (!active) { renderer.destroy(); return; }
      stage = renderer;
      const canvas = slot.querySelector('canvas');
      if (!canvas) throw new Error('Training capture needs a canvas.');
      window.mukaebTrailerTraining = (seconds, practice) => {
        const state = stageLesson(lesson, practice, seconds);
        const line = mentorLines[lesson][lesson === 'sword' && seconds < 1.6 ? 0 : 1];
        const demonstration = lesson === 'sword' && !practice && seconds >= 1.6 ? seconds - 1.6 : undefined;
        renderer.draw(state, {
          deltaSeconds: 1 / 30, reducedMotion: false, demonstration,
          camera: { yaw: (lesson === 'sword' ? -.74 : -.37) + seconds * .032, pitch: .31, zoom: .52 },
          presentation: { seconds, dialogue: practice ? undefined : { line, seconds } },
        });
        return canvas.toDataURL('image/jpeg', .93).split(',')[1];
      };
    }).catch(() => { if (active) setFailed(true); }));
    return () => {
      active = false;
      cancelAnimationFrame(mount);
      delete window.mukaebTrailerTraining;
      stage?.destroy();
      slot.remove();
    };
  }, [lesson]);

  return <main ref={host} style={{ position: 'fixed', inset: 0 }} aria-label="Training capture">
    {failed && <p role="alert">Training graphics unavailable.</p>}
  </main>;
}
