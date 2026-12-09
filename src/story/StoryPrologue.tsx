import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import originStyles from '../origin/origin.module.css';
import type { Profile } from '../profiles/types';
import type { StoryCheckpoint, StorySlot } from './model';
import styles from './story.module.css';

const Origin = lazy(() => import('../origin/Origin').then(({ Origin }) => ({ default: Origin })));
const CourtyardTutorial = lazy(() => import('../tutorial/CourtyardTutorial').then(({ CourtyardTutorial }) => ({ default: CourtyardTutorial })));
const loadTimeout = 18_000;
const fadeTimeout = 320;

type Props = {
  profile: Profile;
  saved: StorySlot;
  stage: Exclude<StoryCheckpoint, 'childhood' | 'complete' | 'tutorial-complete' | 'open-world'>;
  onBack: () => void;
};

function isOpening(stage: Props['stage']) {
  return stage === 'opening' || stage === 'birth-certificate' || stage === 'years-later';
}

export function StoryPrologue({ profile, saved, stage, onBack }: Props) {
  const { slot, appearance, certificate } = saved;
  const inOpening = isOpening(stage);
  const [cover, setCover] = useState<'holding' | 'fading' | 'released'>(() => inOpening ? 'holding' : 'released');
  const [retired, setRetired] = useState(() => !inOpening);
  const still = useRef<HTMLCanvasElement | null>(null);
  const lesson = inOpening ? null : stage === 'sword-trained' ? 'magic' : 'sword';
  const transitioning = lesson !== null && cover !== 'released';
  const reveal = useCallback(() => setCover((current) => current === 'holding' ? 'fading' : current), []);
  const release = useCallback(() => { still.current = null; setCover('released'); }, []);

  const capture = useCallback((source: HTMLCanvasElement) => {
    const copy = document.createElement('canvas');
    copy.width = source.width;
    copy.height = source.height;
    try {
      const context = copy.getContext('2d');
      if (!context) return;
      context.drawImage(source, 0, 0);
      still.current = copy;
    } catch { /* The loading cover remains available when graphics cannot be copied. */ }
  }, []);

  const attachStill = useCallback((host: HTMLDivElement | null) => {
    if (host && still.current) host.replaceChildren(still.current);
  }, []);

  useEffect(() => {
    // Pixi3D caches resources across renderers. Dispose the opening before creating the yard.
    if (!inOpening && !retired) setRetired(true);
  }, [inOpening, retired]);

  useEffect(() => {
    if (!transitioning) return;
    if (cover === 'holding') {
      const timer = window.setTimeout(reveal, loadTimeout);
      return () => window.clearTimeout(timer);
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = window.setTimeout(release, reduced ? 0 : fadeTimeout);
    return () => window.clearTimeout(timer);
  }, [cover, release, reveal, transitioning]);

  return <div className={styles.prologue} data-prologue-handoff={transitioning ? cover : undefined}>
    {lesson && <div className={styles.prologueLayer} data-story-checkpoint={stage}>
      {retired && <Suspense fallback={transitioning ? null : <main className="screen-loading" role="status">Opening the courtyard…</main>}>
        <CourtyardTutorial appearance={appearance} displayName={certificate?.displayName} lesson={lesson}
          onReady={reveal} transitioning={transitioning} onBack={onBack}
          onComplete={(completed) => profile.advanceSlot(slot, completed === 'sword' ? 'sword-trained' : 'tutorial-complete')} />
      </Suspense>}
    </div>}
    {inOpening && <div className={styles.prologueLayer}>
      <Origin appearance={appearance} preview={false} replay={false} onBack={onBack} onFinalFrame={capture}
        onRetryConnection={profile.error ? profile.retry : undefined}
        onFinish={() => profile.advanceSlot(slot, 'prologue-ready')}
        story={{ checkpoint: stage, certificate: certificate ?? null, config: profile.certificatePolicy,
          onReachCertificate: () => profile.advanceSlot(slot, 'birth-certificate'),
          onSign: (input) => profile.signCertificate(slot, input) }} />
    </div>}
    {transitioning && <div className={`${styles.prologueLayer} ${styles.cinemaCover}`} data-fading={cover === 'fading'}
      onTransitionEnd={(event) => { if (event.target === event.currentTarget) release(); }}>
      {still.current ? <div className={originStyles.cinema} aria-hidden="true">
        <div className={`${originStyles.stage} ${styles.prologueStill}`} ref={attachStill} data-prologue-still />
        <div className={originStyles.shade} />
        <p className={originStyles.timeCard}>A few years later</p>
      </div> : <main className="screen-loading" role="status">Opening the courtyard…</main>}
    </div>}
  </div>;
}
