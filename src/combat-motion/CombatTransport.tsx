import { PlaybackControls } from '../animations-preview/PlaybackControls';
import { lastPreviewFrame, type useClipPlayback } from '../animations-preview/useClipPlayback';
import styles from '../animations-preview/preview.module.css';
import type { Clip } from '../character/animations/model';
import { outcomeLabel, type Outcome } from './contacts';
import motionStyles from './combatMotion.module.css';

export function CombatTransport({ timeline, playback, speed, setSpeed, separation, outcome, showContact }: {
  timeline: Pick<Clip, 'frames' | 'playback'>;
  playback: ReturnType<typeof useClipPlayback>;
  speed: number;
  setSpeed: (speed: number) => void;
  separation?: number;
  outcome?: Outcome;
  showContact: boolean;
}) {
  const limit = lastPreviewFrame(timeline);
  return <>
    <PlaybackControls clip={timeline} playback={playback} />
    <div className={motionStyles.reviewBar}>
      <div className={motionStyles.frameSteps} role="group" aria-label="Frame stepping">
        <button type="button" className={styles.button} aria-label="Previous frame" disabled={playback.frame === 0}
          onClick={() => playback.seek(playback.frame - 1)}>−1</button>
        <button type="button" className={styles.button} aria-label="Next frame" disabled={playback.frame === limit}
          onClick={() => playback.seek(playback.frame + 1)}>+1</button>
      </div>
      <label className={motionStyles.speed}>Speed
        <select value={speed} onChange={(event) => setSpeed(Number(event.currentTarget.value))}>
          <option value={1}>1×</option><option value={.25}>¼×</option>
        </select>
      </label>
      {(separation !== undefined || outcome) && <output className={motionStyles.readout} aria-label="Exchange readout">
        {separation !== undefined && <span>{separation.toFixed(2)} units apart</span>}
        {outcome && <span className={motionStyles[outcome]}>{outcomeLabel[outcome]}</span>}
      </output>}
    </div>
    {showContact && <p className={motionStyles.legend}>
      <span>Attack path</span><span>Shield face</span><span>Target bounds</span><span>Contact</span>
    </p>}
  </>;
}
