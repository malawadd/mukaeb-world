import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { FIELD_ACTIVITIES, FIELD_FINDS, FIELD_SITES, FIELD_STORIES, fieldSitesById } from './sim/field/content';
import type { HostileSpecies } from './sim/field/frontier';
import { WILDLIFE_NAMES, type WildlifeSpecies } from './sim/field/wildlife';
import { ROAM_STEP } from './sim/movement';
import type { RoamSnapshot } from './sim/types';
import styles from './fieldJournal.module.css';

const art = import.meta.glob<string>('../../assets/windscar/fieldwork/journal/*.png', {
  eager: true, query: '?url', import: 'default',
});
const illustration = (name: string) => art[`../../assets/windscar/fieldwork/journal/${name}.png`];
const topics = ['Leads', 'Finds', 'Creatures', 'Records'] as const;
type Topic = (typeof topics)[number];
type Creature = WildlifeSpecies | HostileSpecies;

const creatureGuide: Record<Creature, { name: string; note: string }> = {
  'salt-skitter': { name: WILDLIFE_NAMES['salt-skitter'], note: 'Gathers in the salt pans and by shaded water at dawn.' },
  'glass-lizard': { name: WILDLIFE_NAMES['glass-lizard'], note: 'Basks on warm stone. It vanishes into shade when approached.' },
  'dune-hare': { name: WILDLIFE_NAMES['dune-hare'], note: 'Forages at dusk. Its long ears show above the low scrub.' },
  'lantern-moth': { name: WILDLIFE_NAMES['lantern-moth'], note: 'Follows the lanterns when the basin goes dark.' },
  'ridge-kite': { name: WILDLIFE_NAMES['ridge-kite'], note: 'Circles high ledges by day and perches when the wind drops.' },
  'silt-hound': { name: 'Silt hound', note: 'Hunts in short bursts along the rough frontier trail.' },
  shardback: { name: 'Shardback', note: 'Its shell rises before it charges. Give its den a wide berth.' },
};

function JournalLeads({ field }: { field: RoamSnapshot['field'] }) {
  const visited = new Set(field.discovered);
  const stories = FIELD_STORIES.filter(({ id, siteId }) => visited.has(siteId) || (field.stories[id] ?? 0) > 0);
  const sites = FIELD_SITES.filter(({ id }) => visited.has(id) && !stories.some(({ siteId }) => siteId === id));
  return (
    <>
      <p className={styles.count}>{visited.size} of {FIELD_SITES.length} places discovered</p>
      {stories.length === 0 && sites.length === 0 && <p className={styles.empty}>Follow a roadside landmark or talk with a traveler to find a lead.</p>}
      {!!stories.length && (
        <ul className={styles.entries}>
          {stories.map((story) => {
            const stage = field.stories[story.id] ?? 0;
            const site = fieldSitesById.get(story.siteId);
            const complete = stage >= story.steps.length;
            return (
              <li key={story.id} className={styles.entry}>
                <div className={styles.entryHeading}>
                  <strong>{story.name}</strong>
                  <span className={complete ? styles.complete : styles.badge}>{complete ? 'Complete' : 'Lead'}</span>
                </div>
                <p>{story.steps[stage - 1]?.text ?? site?.summary}</p>
                {!complete && <small>{story.steps[stage].label}</small>}
              </li>
            );
          })}
        </ul>
      )}
      {!!sites.length && (
        <ul className={styles.entries}>
          {sites.map((site) => <li key={site.id} className={styles.entry}><strong>{site.name}</strong><p>{site.summary}</p></li>)}
        </ul>
      )}
    </>
  );
}

function JournalFinds({ field }: { field: RoamSnapshot['field'] }) {
  const collected = new Set(field.finds);
  const finds = FIELD_FINDS.filter(({ id }) => collected.has(id));
  return (
    <>
      <p className={styles.count}>{finds.length} of {FIELD_FINDS.length} finds collected</p>
      {!finds.length && <p className={styles.empty}>Look around stopping places for things left by travelers and the wind.</p>}
      <ul className={styles.entries}>
        {finds.map(({ id, name, kind, description }) => {
          const image = id === 'axle-shaving' ? 'wheel-wedge' : id === 'lamp-coal' ? 'oil-lantern'
            : kind === 'letter' ? 'survey-letter' : kind === 'fossil' ? 'fossil-comb' : undefined;
          return (
            <li className={styles.illustrated} key={id}>
              {image && <img src={illustration(image)} alt="" />}
              <div><strong>{name}</strong><p>{description}</p></div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function JournalCreatures({ snapshot }: { snapshot: RoamSnapshot }) {
  const seen: Creature[] = [...snapshot.wildlife.sightings, ...snapshot.frontier.sightings];
  return (
    <>
      <p className={styles.count}>{seen.length} of {Object.keys(creatureGuide).length} creatures sighted</p>
      {!seen.length && <p className={styles.empty}>Watch the wells, rocks, and ridgelines as the basin day changes.</p>}
      <ul className={styles.entries}>
        {seen.map((species) => (
          <li className={styles.illustrated} key={species}>
            <img src={illustration(species)} alt="" />
            <div><strong>{creatureGuide[species].name}</strong><p>{creatureGuide[species].note}</p></div>
          </li>
        ))}
      </ul>
    </>
  );
}

function JournalRecords({ field }: { field: RoamSnapshot['field'] }) {
  const activities = FIELD_ACTIVITIES.filter(({ id, siteId }) =>
    field.discovered.includes(siteId) || field.bestTimes[id] !== undefined || field.activeTrial?.id === id);
  return (
    <>
      <p className={styles.count}>{Object.keys(field.bestTimes).length} of {FIELD_ACTIVITIES.length} activities completed</p>
      {!activities.length && <p className={styles.empty}>Look for staging posts, chimes, and tracks to find activities.</p>}
      <ul className={styles.entries}>
        {activities.map((activity) => {
          const best = field.bestTimes[activity.id];
          const status = field.activeTrial?.id === activity.id ? 'Underway' : 'Ready';
          return (
            <li className={styles.entry} key={activity.id}>
              <div className={styles.entryHeading}>
                <strong>{activity.name}</strong>
                {best === undefined ? <span className={styles.badge}>{status}</span>
                  : <span className={styles.complete}>{activity.limit === null ? 'Complete' : `${(best * ROAM_STEP).toFixed(2)} s`}</span>}
              </div>
              <p>{activity.instructions}</p>
            </li>
          );
        })}
      </ul>
    </>
  );
}

export function FieldJournal({ snapshot }: { snapshot: RoamSnapshot }) {
  const [topic, setTopic] = useState<Topic>('Leads');
  const [open, setOpen] = useState(false);
  const disclosure = useRef<HTMLDetailsElement>(null);
  const summary = useRef<HTMLElement>(null);
  const contentId = useId();

  function handleKey(event: KeyboardEvent<HTMLDetailsElement>) {
    event.stopPropagation();
    if (event.key !== 'Escape' || !disclosure.current?.open) return;
    event.preventDefault();
    disclosure.current.open = false;
    summary.current?.focus();
  }

  return (
    <details className={styles.journal} ref={disclosure} onToggle={(event) => setOpen(event.currentTarget.open)} onKeyDown={handleKey}>
      <summary ref={summary} aria-label="Field Journal" aria-controls={open ? contentId : undefined}>
        Field Journal <span aria-hidden="true">{snapshot.field.finds.length}/{FIELD_FINDS.length}</span>
      </summary>
      {open && (
        <div className={styles.book} id={contentId}>
          <div className={styles.topics} role="group" aria-label="Journal topics">
            {topics.map((name) => <button type="button" key={name} aria-pressed={name === topic} onClick={() => setTopic(name)}>{name}</button>)}
          </div>
          <div className={styles.sheet} role="region" aria-label={`Journal ${topic.toLowerCase()}`} tabIndex={0} key={topic}>
            {topic === 'Leads' && <JournalLeads field={snapshot.field} />}
            {topic === 'Finds' && <JournalFinds field={snapshot.field} />}
            {topic === 'Creatures' && <JournalCreatures snapshot={snapshot} />}
            {topic === 'Records' && <JournalRecords field={snapshot.field} />}
          </div>
        </div>
      )}
    </details>
  );
}
