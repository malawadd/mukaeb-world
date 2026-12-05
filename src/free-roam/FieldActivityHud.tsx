import { activityStatus } from './sim/field/activityRuntime';
import { FRONTIER_POCKETS } from './sim/field/frontier';
import type { RoamSnapshot } from './sim/types';
import styles from './fieldActivityHud.module.css';

export function FieldActivityHud({ snapshot }: { snapshot: RoamSnapshot }) {
  if (snapshot.dialogue) return null;
  const state = activityStatus(snapshot.field);
  const near = snapshot.frontier.engaged ? FRONTIER_POCKETS.find(({ center, radius }) =>
    Math.hypot(snapshot.player.x - center.x, snapshot.player.z - center.z) <= radius) : undefined;
  if (!state && !near) return null;
  const timeLeft = state && state.activity.limit !== null && state.startedTick !== null
    ? Math.max(0, state.activity.limit - Math.floor((snapshot.tick - state.startedTick) / 60)) : null;

  return (
    <aside className={styles.status} aria-label="Field activity">
      {near && <span className={styles.danger}>{near.name} · Danger</span>}
      {state && (
        <div className={styles.trial}>
          <div aria-live="polite">
            <strong>{state.activity.name} · {state.step}/{state.total}</strong>
            <small>{state.hint}</small>
          </div>
          {timeLeft !== null && <span className={styles.time}>{timeLeft}s</span>}
        </div>
      )}
    </aside>
  );
}
