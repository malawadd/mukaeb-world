import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createQualityMonitor, useWorldGraphics } from '../graphics/quality';
import { appearanceKey, type MukaebAppearance } from '../character/appearance';
import { createCameraControls, useCameraInput } from '../free-roam/cameraInput';
import { createTutorialPresentation, type MentorLines } from './conversation';
import { useTutorialControls } from './controls';
import type { TutorialRenderer } from './render';
import { tutorialMove, type TutorialView } from './render/camera';
import { createTutorial, stepTutorial, type TutorialLesson, type TutorialState } from './sim';

const step = 1000 / 60;
const cameraHandoff = 280;
const demoSeconds = .55;
type GraphicsStatus = 'loading' | 'ready' | 'unavailable';

export function useTutorialRuntime(appearance: MukaebAppearance, lesson: TutorialLesson | 'complete', reduced: boolean,
  suspended: boolean, dialogueLine: number, mentorLines: MentorLines) {
  const host = useRef<HTMLDivElement>(null);
  const cameraPad = useRef<HTMLDivElement>(null);
  const camera = useMemo(createCameraControls, []);
  const [world, setWorld] = useState(() => {
    const initial = createTutorial(lesson === 'complete' ? 'magic' : lesson);
    if (lesson === 'complete') {
      initial.stage = 'complete';
      initial.targets.lantern.lit = true;
    }
    return initial;
  });
  const current = useRef(world);
  const [view, setView] = useState<TutorialView>('perspective');
  const [status, setStatus] = useState<GraphicsStatus>('loading');
  const worldQuality = useWorldGraphics();
  const pendingMount = useRef(Promise.resolve());
  const [revision, setRevision] = useState(0);
  const [handingOff, setHandingOff] = useState(false);
  const [watching, setWatching] = useState(false);
  const ready = useRef(false);
  const savedAppearance = useRef(appearance);
  const appearanceStamp = appearanceKey(appearance);
  const reducedRef = useRef(reduced);
  const suspendedRef = useRef(suspended);
  const dialogueRef = useRef({ index: dialogueLine, lines: mentorLines });
  const presentation = useMemo(createTutorialPresentation, []);
  const handoffUntil = useRef(0);
  const demonstration = useRef<{ started: number; blocks: boolean } | undefined>(undefined);
  const modal = world.stage === 'dialogue' || world.stage === 'debrief' || world.stage === 'complete' || world.defeated;
  const interactive = status === 'ready' && !modal && !handingOff && !suspended;
  const controls = useTutorialControls(interactive);
  useCameraInput(cameraPad, camera, interactive);

  useLayoutEffect(() => { camera.setView(view); }, [camera, view]);
  useLayoutEffect(() => { savedAppearance.current = appearance; }, [appearance]);
  useLayoutEffect(() => { reducedRef.current = reduced; }, [reduced]);
  useLayoutEffect(() => { suspendedRef.current = suspended; }, [suspended]);
  useLayoutEffect(() => { dialogueRef.current = { index: dialogueLine, lines: mentorLines }; }, [dialogueLine, mentorLines]);

  const replace = useCallback((next: TutorialState, handoff = false) => {
    controls.clear();
    demonstration.current = undefined;
    setWatching(false);
    if (current.current.stage !== next.stage) presentation.resetLine();
    current.current = next;
    setWorld(next);
    handoffUntil.current = handoff && !reducedRef.current ? performance.now() + cameraHandoff : 0;
    setHandingOff(Boolean(handoffUntil.current));
  }, [controls, presentation]);

  const demonstrate = useCallback(() => {
    const blocks = !reducedRef.current;
    demonstration.current = { started: presentation.seconds, blocks };
    setWatching(blocks);
  }, [presentation]);

  const chooseView = useCallback((next: TutorialView) => {
    if (view === next) return;
    ready.current = false;
    controls.clear();
    setStatus('loading');
    setView(next);
  }, [controls, view]);

  const retryGraphics = useCallback(() => {
    ready.current = false;
    controls.clear();
    setStatus('loading');
    setRevision((value) => value + 1);
  }, [controls]);

  useEffect(() => {
    const node = host.current;
    if (!node) return;
    const { dataset } = node;
    const monitor = createQualityMonitor();
    ready.current = false;
    controls.clear();
    setStatus('loading');
    let disposed = false;
    let frame = 0;
    let previous = 0;
    let accumulated = 0;
    let lastHud = 0;
    let unavailable = false;
    let renderer: TutorialRenderer | undefined;
    let presentationResume = false;
    let reportedDialogueMs = '';
    const onVisibility = () => { presentationResume = true; };
    document.addEventListener('visibilitychange', onVisibility);
    function onUnavailable() {
      if (disposed) return;
      unavailable = true;
      ready.current = false;
      controls.clear();
      cancelAnimationFrame(frame);
      setStatus('unavailable');
    }

    function draw(now: number) {
      if (!renderer || !ready.current) return;
      const elapsed = previous ? Math.min(250, now - previous) : 0;
      previous = now;
      if (handoffUntil.current && (now >= handoffUntil.current || reducedRef.current)) {
        handoffUntil.current = 0;
        setHandingOff(false);
      }
      const was = current.current;
      const pose = camera.read();
      let next = was;
      const canStep = () => !document.hidden && !suspendedRef.current && !handoffUntil.current && !next.defeated
        && next.stage !== 'dialogue' && next.stage !== 'debrief' && next.stage !== 'complete';
      if (canStep()) {
        accumulated += elapsed;
        while (accumulated >= step && canStep()) {
          const input = controls.read();
          const movement = tutorialMove(view, input.x, input.z, pose.yaw);
          next = stepTutorial(next, { ...input, ...movement });
          accumulated -= step;
        }
      } else accumulated = 0;
      if (next.stage !== was.stage || next.defeated !== was.defeated) controls.clear();
      current.current = next;
      if (next !== was && (next.stage !== was.stage || next.defeated !== was.defeated || now - lastHud >= 64)) {
        lastHud = now;
        setWorld(next);
      }
      const animated = !document.hidden && !suspendedRef.current && !presentationResume;
      const { index, lines } = dialogueRef.current;
      const animation = presentation.advance(animated ? elapsed / 1000 : 0, next.lesson, next.stage, index, lines);
      presentationResume = false;
      const demo = demonstration.current;
      const demoTime = demo && animation.seconds - demo.started;
      if (demo && demoTime !== undefined && (demoTime >= demoSeconds || reducedRef.current)) {
        if (demo.blocks) {
          setWatching(false);
          demo.blocks = false;
        }
        if (demoTime >= demoSeconds) demonstration.current = undefined;
      }
      const dialogue = animation.dialogue;
      const milliseconds = dialogue ? String(Math.floor(dialogue.seconds * 20) * 50) : '';
      if (milliseconds !== reportedDialogueMs || dataset.conversationLine !== dialogue?.line.id) {
        if (dialogue) {
          dataset.conversationLine = dialogue.line.id;
          dataset.conversationMs = milliseconds;
        } else {
          delete dataset.conversationLine;
          delete dataset.conversationMs;
        }
        reportedDialogueMs = milliseconds;
      }
      try { renderer.draw(next, { deltaSeconds: elapsed / 1000, reducedMotion: reducedRef.current,
        demonstration: demoTime, camera: pose, presentation: animation }); }
      catch { onUnavailable(); return; }
      if (!document.hidden && !suspendedRef.current) monitor(now);
      frame = requestAnimationFrame(draw);
    }

    pendingMount.current = pendingMount.current.then(async () => {
      if (disposed) return;
      const { mountTutorialRenderer } = await import('./render');
      if (disposed) return;
      const instance = await mountTutorialRenderer(node, savedAppearance.current, view, { onUnavailable });
      if (disposed || unavailable) { instance.destroy(); return; }
      renderer = instance;
      ready.current = true;
      draw(performance.now());
      if (ready.current) setStatus('ready');
    }).catch((error: unknown) => {
      if (disposed) return;
      console.error('The courtyard view could not start.', error);
      onUnavailable();
    });
    return () => {
      disposed = true;
      ready.current = false;
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', onVisibility);
      renderer?.destroy();
    };
  }, [appearanceStamp, camera, controls, presentation, view, revision, worldQuality]);

  return { host, cameraPad, camera, world, current, replace, demonstrate, view, chooseView, status, retryGraphics, handingOff, watching, controls };
}
