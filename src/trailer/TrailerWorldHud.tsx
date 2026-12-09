import { BasinSettings } from '../free-roam/BasinSettings';
import { environmentLook } from '../free-roam/environment';
import { FieldActivityHud } from '../free-roam/FieldActivityHud';
import { FieldJournal } from '../free-roam/FieldJournal';
import { useRoamControls } from '../free-roam/input';
import { createPerformanceMeter } from '../free-roam/performance/metrics';
import { PerformancePanel } from '../free-roam/performance/PerformancePanel';
import type { BasinPreferences } from '../free-roam/preferences';
import { RoamControlsHud, RoamLocation } from '../free-roam/RoamHud';
import styles from '../free-roam/roam.module.css';
import type { RoamSnapshot } from '../free-roam/sim/types';

const offlineMeter = createPerformanceMeter().read();
const look = environmentLook('sunlit');
const preferences: BasinPreferences = { muted: true, reduced: false, experimental: 1, environment: look };
const ignore = () => {};

export function TrailerWorldHud({ snapshot }: { snapshot: RoamSnapshot }) {
  const controls = useRoamControls(false, Boolean(snapshot.dialogue), snapshot.player.ride === 'flight');
  return <>
    <div className={styles.top}>
      <RoamLocation snapshot={snapshot} />
      <div className={styles.tools}>
        <PerformancePanel live={offlineMeter} report={null} preset="baseline" ready={false}
          onPresetChange={ignore} onStart={ignore} onStop={ignore} />
        <BasinSettings value={preferences} onChange={ignore} onCenter={ignore} disabled
          environment={{ look, onLook: ignore, time: 'noon', onTime: ignore, showClassic: false, onShowClassic: ignore }} />
        <FieldJournal snapshot={snapshot} />
      </div>
    </div>
    <FieldActivityHud snapshot={snapshot} />
    <RoamControlsHud snapshot={snapshot} controls={controls} reset={() => location.reload()} />
  </>;
}
