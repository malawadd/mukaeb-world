import { useState } from 'react';
import { available, questDestination, questNode, springExpeditions, springQuests } from './quest/questBook';
import { irrigationGuide } from './quest/irrigation';
import { irrigating, type SpringWorld } from './simulation';
import styles from './westSpring.module.css';

const wind = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const journalGroups = [
  { title: 'Expeditions', quests: springExpeditions },
  { title: 'Town orders', quests: springQuests.filter(quest => !springExpeditions.includes(quest)) },
];
function compass(x: number, z: number) {
  return wind[(Math.round(Math.atan2(x, -z) * 4 / Math.PI) + 8) % 8];
}

export function QuestJournal({ world, cameraYaw, onTrack }: { world: SpringWorld; cameraYaw: number; onTrack: (id: string) => void }) {
  const [open, setOpen] = useState(false);
  const { book, player } = world;
  const current = springQuests.find(quest => quest.id === book.tracked);
  const water = irrigating(world) && book.tracked === 'waterworks' ? irrigationGuide(world.irrigation, world.tick) : null;
  const node = current && questNode(book, current);
  const questPoint = questDestination(book, player), destination = water?.next ?? questPoint;
  const dx = (destination?.x ?? player.x) - player.x, dz = (destination?.z ?? player.z) - player.z;
  const screenBearing = Math.atan2(dx, -dz) + cameraYaw;
  const via = water ? undefined : questPoint?.via;
  const completed = springQuests.filter(quest => book.progress[quest.id] === 'done').length;
  return <div className={styles.questHud}>
    <details className={styles.settings} onToggle={event => setOpen(event.currentTarget.open)}>
      <summary>Quest journal · {completed}/{springQuests.length}</summary>
      {open && <section className={`${styles.options} ${styles.journal}`} aria-label="West Spring quest journal">
      {book.cargo && <p>Carrying {book.cargo.label.toLowerCase()}</p>}
      {book.flags.commonDrawResolved && book.commonDrawCheckpoint?.phase === 'clear' && <section aria-label="Signed water charter"
        className={styles.journalGroup}>
        <h3>Signed water charter</h3>
        <p>Public trough {book.commonDrawCheckpoint.delivered.trough} units · Orchard share {book.commonDrawCheckpoint.delivered.beds} units</p>
        <p>Proof cup {book.commonDrawCheckpoint.delivered.proof} measures</p>
        <p>{book.flags.commonDrawRefill ? 'Wafa has the public refill shift.' : 'Ilyas has the young orchard shift.'}</p>
      </section>}
      {journalGroups.map(({ title, quests }) => <section key={title} className={styles.journalGroup} aria-label={title}>
        <h3>{title}</h3>
        {quests.filter(quest => available(book, quest)).map(quest => {
          const done = book.progress[quest.id] === 'done', tracked = quest.id === current?.id;
          return <article key={quest.id} className={styles.journalQuest}>
            <strong>{quest.title} {done && '· Complete'}</strong>
            <p>{done ? quest.summary : questNode(book, quest)?.objective}</p>
            {!done && <button type="button" onClick={() => onTrack(quest.id)} aria-pressed={tracked}>{tracked ? 'Tracking' : 'Track quest'}</button>}
          </article>;
        })}
      </section>)}
      </section>}
    </details>
    {current && node && !open && !world.opened && <div className={styles.objective}>
      <strong>{current.title}</strong><p>{water?.instruction ?? node.objective}</p>
      {destination && <small><span className={styles.bearing} aria-hidden="true" style={{ rotate: `${screenBearing}rad` }}>↑</span>
        {via && `Via ${via} · `}{Math.ceil(Math.hypot(dx, dz))} units {compass(dx, dz)}</small>}
      {water && <small>Pressure {water.pressure}% · Nursery {water.nursery}% · Citrus {water.citrus}%</small>}
    </div>}
  </div>;
}
