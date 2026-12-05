import type { Clip } from '../character/animations/model';
import { lastPreviewFrame, type useClipPlayback } from './useClipPlayback';
import styles from './preview.module.css';

export function PlaybackControls({ clip, playback }: { clip: Pick<Clip, 'frames' | 'playback'>; playback: ReturnType<typeof useClipPlayback> }) {
  const lastFrame = lastPreviewFrame(clip);
  return (
    <div className={styles.timeline}>
      <div className={styles.transport}>
        <button type="button" onClick={playback.toggle} disabled={lastFrame === 0} className={styles.play}>
          {playback.playing && lastFrame > 0 ? 'Pause' : 'Play'}
        </button>
        <button type="button" onClick={playback.reset} className={styles.button}>Restart</button>
      </div>
      <label className={styles.scrubber}>
        <span>Playhead</span>
        <input type="range" min={0} max={lastFrame} step={1} value={playback.frame} onChange={(event) => playback.seek(event.currentTarget.valueAsNumber)} disabled={lastFrame === 0} />
      </label>
      <output className={styles.frameCounter} aria-label="Current frame" aria-live="off">
        <span>{playback.frame}</span> / {lastFrame}
      </output>
    </div>
  );
}
