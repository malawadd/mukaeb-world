import { useState } from 'react';
import type { DistrictVisit } from './model';
import { readLine } from './model';
import { districtDesign } from './designs';
import { stationPosition, workAt } from './simulation';
import type { Position } from '../sim/types';
import styles from './districts.module.css';

type PanelProps = {
  visit: DistrictVisit;
  pin: (enabled: boolean) => void;
  reset: () => void;
  player: Position;
};

export function DistrictPanel({ visit, pin, reset, player }: PanelProps) {
  const [pinned, setPinned] = useState(false);
  const descriptor = districtDesign(visit.focus);
  const run = visit.runs[visit.focus]!;
  const work = workAt(visit);
  const waypoint = work ? stationPosition(work.station) : null;
  const heading = waypoint ? Math.atan2(waypoint.x - player.x, player.z - waypoint.z) : 0;
  const compass = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
  const direction = compass[(Math.round(heading / (Math.PI / 4)) + 8) % 8];
  const rise = waypoint ? waypoint.y - player.y : 0;
  return (
      <details className={styles.panel}>
        <summary>District workboard</summary>
        <div className={styles.body} data-district-stage={run.stage} data-district-finished={run.completed} data-district-steps={visit.steps}>
          <strong>{descriptor.title}</strong>
          <p>{descriptor.brief}</p>
          {work && <p>{readLine(work.stage.goal, work.run)}</p>}
          {work?.station.approach && <p>{work.station.approach}</p>}
          {pinned && waypoint && work && <p><strong>{work.station.label}</strong> · {work.station.zone === 'cistern' ? 'Inside Amber Cistern'
            : `${Math.round(Math.hypot(waypoint.x - player.x, waypoint.z - player.z))} units ${direction}${rise > 2 ? ', above you' : rise < -2 ? ', below you' : ''}`}</p>}
          <p><strong>Basin contribution</strong> {descriptor.contribution}</p>
          {run.notice && <p role="status">{run.notice}</p>}
          {run.completed && <p><strong>Job complete</strong></p>}
          <div className={styles.controls}>
            <button type="button" aria-pressed={pinned} onClick={() => { pin(!pinned); setPinned(!pinned); }}>
              {pinned ? 'Hide work pin' : 'Show work pin'}
            </button>
            {visit.scenario.id !== 'joined' && <button type="button" onClick={reset}>Restart district</button>}
          </div>
        </div>
      </details>
  );
}

export function DistrictStationPanel({ visit, choose }: Pick<PanelProps, 'visit'> & { choose: (id: string) => void }) {
  const run = visit.runs[visit.focus]!;
  const work = workAt(visit);
  return (
    <>
      {run.notice && !visit.opened && !visit.discovery && <p className={styles.notice} role="status">
        {run.notice} {work?.station.approach}
      </p>}
      {visit.discovery && (
        <section className={styles.station} aria-label="District discovery">
          <h2>{visit.discovery.label}</h2>
          <p>{visit.discovery.text}</p>
          <button type="button" onClick={() => choose('close')}>Back to the district</button>
        </section>
      )}
      {visit.opened && work && (
        <section className={styles.station} aria-label="District work station" data-job={work.stage.id}>
          <h2>{work.station.label}</h2>
          <p>{readLine(work.stage.read, work.run)}</p>
          {run.notice && <p role="status">{run.notice}</p>}
          <div className={styles.controls}>
            {work.stage.choices.map((choice) => (
              <button key={choice.id} type="button" onClick={() => choose(choice.id)}>{readLine(choice.label, work.run)}</button>
            ))}
            <button type="button" className={styles.secondary} onClick={() => choose('close')}>Step away</button>
          </div>
        </section>
      )}
    </>
  );
}
