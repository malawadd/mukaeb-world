import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { appearanceKey, type MukaebAppearance } from '../character/appearance';
import { useBasinPreferences } from '../free-roam/preferences';
import { useTutorialAudio } from './audio';
import { debriefLines, mentorLinesFor } from './conversation';
import { TutorialDialog } from './TutorialDialog';
import { TutorialHud, TutorialViews } from './TutorialHud';
import { advanceTutorial, createTutorial, interactTutorial, leaveTutorial, practiceTutorial, resetTutorial, retryTutorial,
  type TutorialLesson, type TutorialState } from './sim';
import styles from './tutorial.module.css';
import { useTutorialRuntime } from './useTutorialRuntime';

type Props = {
  appearance: MukaebAppearance;
  displayName?: string;
  lesson: TutorialLesson | 'complete';
  onBack: () => void;
  onComplete?: (lesson: TutorialLesson) => Promise<void>;
  transitioning?: boolean;
  onReady?: (available: boolean) => void;
};
const motionQuery = '(prefers-reduced-motion: reduce)';

function startNearPrevious(previous: TutorialState, lesson: TutorialLesson) {
  const next = createTutorial(lesson);
  return { ...next, player: { ...previous.player, health: 4, moving: false, hitTick: null }, tick: previous.tick,
    enteredTick: previous.tick, events: previous.events, nextEventId: previous.nextEventId };
}

export function CourtyardTutorial({ appearance, displayName, lesson, onBack, onComplete, transitioning = false, onReady }: Props) {
  const prefs = useBasinPreferences();
  const [systemReduced, setSystemReduced] = useState(() => matchMedia(motionQuery).matches);
  const reduced = systemReduced || prefs.value.reduced;
  const [line, setLine] = useState(0);
  const mentorLines = useMemo(() => mentorLinesFor(displayName), [displayName]);
  const runtime = useTutorialRuntime(appearance, lesson, reduced, transitioning, line, mentorLines);
  const { world, current, replace, status, view, chooseView, handingOff, watching, controls } = runtime;
  const [touchRun, setTouchRun] = useState(false);
  const [save, setSave] = useState<'idle' | 'saving' | 'failed'>('idle');
  const saving = useRef(false);
  const checkpoint = useRef(lesson);
  const game = useRef<HTMLElement>(null);
  const stage = world.stage;
  const mentor = world.lesson === 'sword' ? 'Dad' : 'Mom';
  const heading = world.lesson === 'sword' ? 'Sword Training' : 'Magic Training';
  const speaking = stage === 'dialogue';
  const debrief = stage === 'debrief';
  const finished = stage === 'complete';
  const modal = speaking || debrief || finished || world.defeated;
  const lines = mentorLines[world.lesson];
  const finalLine = line === lines.length - 1;
  const ready = status === 'ready';
  const camera = runtime.camera.read();
  const backLabel = onComplete ? 'Return to save slots' : 'Back to title';
  useTutorialAudio(world, prefs.value.muted || !ready || transitioning);

  useEffect(() => {
    const media = matchMedia(motionQuery);
    const update = () => setSystemReduced(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);

  useEffect(() => { controls.setTouchRun(touchRun); }, [controls, touchRun]);
  useEffect(() => { if (status !== 'loading') onReady?.(status === 'ready'); }, [onReady, status]);

  useLayoutEffect(() => {
    if (lesson === checkpoint.current) return;
    checkpoint.current = lesson;
    saving.current = false;
    setSave('idle');
    setLine(0);
    replace(lesson === 'complete' ? advanceTutorial(current.current) : startNearPrevious(current.current, lesson), true);
  }, [lesson, current, replace]);

  useEffect(() => {
    if (ready && !modal && !handingOff && !transitioning) game.current?.focus({ preventScroll: true });
  }, [ready, modal, handingOff, transitioning]);

  function nextLine() {
    if (!ready || watching) return;
    if (!finalLine) {
      setLine(line + 1);
      if (world.lesson === 'sword') runtime.demonstrate();
      return;
    }
    setLine(0);
    replace(advanceTutorial(current.current), true);
  }

  function closeConversation() {
    setLine(0);
    replace(leaveTutorial(current.current), true);
  }

  function tryAgain() {
    setSave('idle');
    replace(retryTutorial(current.current), true);
  }

  async function finishLesson() {
    if (saving.current) return;
    if (!onComplete || lesson === 'complete') {
      replace(advanceTutorial(current.current), true);
      return;
    }
    saving.current = true;
    setSave('saving');
    try { await onComplete(current.current.lesson); }
    catch {
      saving.current = false;
      setSave('failed');
    }
  }

  function reset() {
    setLine(0);
    setSave('idle');
    replace(resetTutorial(current.current), true);
  }

  function repeatLesson(nextLesson: TutorialLesson) {
    const next = startNearPrevious(current.current, nextLesson);
    replace(resetTutorial(next), true);
  }

  const views = <TutorialViews view={view} chooseView={chooseView} />;
  const mute = <button type="button" className={styles.quietButton} aria-pressed={prefs.value.muted}
    onClick={() => prefs.change({ ...prefs.value, muted: !prefs.value.muted })}>{prefs.value.muted ? 'Sound off' : 'Sound on'}</button>;
  const retryView = <button type="button" className={styles.quietButton} onClick={runtime.retryGraphics}>Retry view</button>;

  return <main className={styles.page} ref={game} tabIndex={-1} aria-label="Courtyard training" inert={transitioning}
    data-courtyard data-view={view} data-graphics={status} data-stage={stage} data-tick={world.tick}
    data-appearance-key={appearanceKey(appearance)}
    data-camera-yaw={camera.yaw.toFixed(3)} data-camera-zoom={camera.zoom.toFixed(3)}
    data-handoff={handingOff} data-casting={world.magic.cast?.id}
    data-health={world.player.health} data-progress={world.progress} data-blocks={world.blocks}
    data-guard={world.combat.guardSince !== null} data-windup={Boolean(world.combat.fatherSwing && world.tick < world.combat.fatherSwing.contactTick)}
    data-focus={world.magic.focus} data-selected-spell={world.magic.selected} data-lantern={world.targets.lantern.lit}
    data-player-x={world.player.x.toFixed(3)} data-player-z={world.player.z.toFixed(3)} data-player-yaw={world.player.yaw.toFixed(3)}>
    <div className={styles.canvas} ref={runtime.host} aria-hidden="true" />
    <div className={styles.cameraPad} ref={runtime.cameraPad} aria-hidden="true" />
    <div className={styles.shade} aria-hidden="true" />
    <header className={styles.header}>
      <div className={styles.chapter}>
        <p className={styles.caption}>Homestead <span aria-hidden="true">·</span> Lesson {world.lesson === 'sword' ? '1' : '2'} of 2</p>
        <h1>{finished && lesson === 'complete' ? 'The Prologue' : heading}</h1>
      </div>
      {!modal && <div className={styles.toolbar}>
        {views}
        {mute}
        {!onComplete && <button type="button" className={styles.quietButton} onClick={reset}>Restart lesson</button>}
        <button type="button" className={styles.quietButton} onClick={onBack}>{backLabel}</button>
      </div>}
    </header>

    {!modal && !ready && <div className={styles.systemMessage} role="status">
      {status === 'loading' ? 'Opening the courtyard…' : <>The courtyard view is unavailable. {retryView}</>}
    </div>}
    {!modal && ready && <TutorialHud world={world} controls={controls}
      view={view} centerView={runtime.camera.center} touchRun={touchRun} toggleRun={() => setTouchRun((value) => !value)}
      onInteract={() => { if (!handingOff) replace(interactTutorial(current.current)); }}
      onReplay={() => replace(advanceTutorial(current.current), true)} />}

    {modal && <TutorialDialog title={finished ? (lesson === 'complete' ? 'Prologue Complete' : 'Training Complete')
      : world.defeated ? 'Try the spar again' : mentor}
      caption={speaking ? heading : debrief ? 'Lesson passed' : undefined}
      toolbar={<div className={styles.dialogTools}>{views}{mute}</div>} onLeave={speaking ? closeConversation : undefined}
      actions={speaking ? <>
        <button type="button" className={styles.mainButton} data-primary disabled={!ready}
          aria-disabled={watching || undefined} onClick={nextLine}>
          {finalLine ? 'Start practice' : 'Continue'}
        </button>
        <button type="button" className={styles.plainButton} onClick={closeConversation}>Leave</button>
      </> : debrief ? <>
        <button type="button" className={styles.mainButton} data-primary disabled={save === 'saving'} onClick={() => void finishLesson()}>
          {save === 'saving' ? 'Saving…' : save === 'failed' ? 'Retry save'
            : onComplete && lesson === 'magic' ? 'Continue to market' : 'Finish lesson'}
        </button>
        <button type="button" className={styles.plainButton} disabled={save === 'saving'} onClick={tryAgain}>Practise again</button>
      </> : world.defeated ? <>
        <button type="button" className={styles.mainButton} data-primary onClick={tryAgain}>Rematch</button>
        <button type="button" className={styles.plainButton} onClick={onBack}>{backLabel}</button>
      </> : <>
        {lesson === 'complete' && <button type="button" className={styles.mainButton} data-primary onClick={() => repeatLesson('sword')}>Practise sword</button>}
        {lesson === 'complete' && <button type="button" className={styles.plainButton} onClick={() => repeatLesson('magic')}>Practise magic</button>}
        {world.lesson === 'magic' && <button type="button" className={styles.mainButton} data-primary
          onClick={() => replace(practiceTutorial(current.current), true)}>Free spell practice</button>}
        {!onComplete && <button type="button" className={styles.plainButton} onClick={reset}>Restart lesson</button>}
        <button type="button" className={styles.plainButton} onClick={onBack}>{backLabel}</button>
      </>}>
      {speaking ? <p>{lines[line]?.text}</p> : debrief ? <p>{debriefLines[world.lesson].text}</p>
        : finished ? <p>{lesson === 'complete' ? 'Both lessons are saved. You can come back here to practise anytime.'
          : 'You can return to the yard whenever you want another round.'}</p>
          : <p>Take a breath. Face Dad’s blade, hold your guard through the strike, and cut when he recovers.</p>}
      {save === 'failed' && <p role="alert">Your lesson is passed. The checkpoint could not be saved. You can retry here.</p>}
      {status === 'unavailable' && <p role="status">The courtyard view is unavailable. {retryView}</p>}
    </TutorialDialog>}
  </main>;
}
