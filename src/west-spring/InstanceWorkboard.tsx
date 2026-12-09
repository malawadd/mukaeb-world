import { instanceMukaebs, instanceWork, type ArchiveWorkOrder, type CrownWorkOrder, type LanternWorkOrder, type MarshWorkOrder, type OrchardWorkOrder, type WaterShareWorkOrder, type WorkPhase } from './instanceWork';
import styles from './westSpring.module.css';
import type { mothglassProduction } from './quest/mothglassProduction';

const phases: Record<WorkPhase, string> = {
  gathering: 'Gathering supplies', outbound: 'Carrying supplies', working: 'At work', returning: 'Returning',
};

export function InstanceWorkboard({ tick, orchard, freight, allocation, reserve, archive, waterShare, seedStock }: {
  tick: number; orchard?: OrchardWorkOrder; freight?: LanternWorkOrder; allocation?: CrownWorkOrder; reserve?: MarshWorkOrder;
  archive?: ArchiveWorkOrder;
  waterShare?: WaterShareWorkOrder;
  seedStock?: ReturnType<typeof mothglassProduction>;
}) {
  return <details className={styles.settings}>
    <summary>Work crews · {instanceMukaebs} in rehearsal</summary>
    <div className={`${styles.options} ${styles.workboard}`}>
      <p>You and {instanceMukaebs - 1} simulated Mukaebs working across the spring.</p>
      <ul>{instanceWork(tick, orchard, freight, allocation, reserve, archive, waterShare).map(({ job, phase, completed }) => <li key={job.name}>
        <strong>{job.name} · {job.site}</strong>
        <div>{job.work} · {phases[phase]}</div>
        <small>{completed} {job.output} completed</small>
      </li>)}{seedStock && <li><strong>Halima · Indigo Seed Garden</strong>
        <div>{seedStock.work} · {seedStock.status}</div>
        <small>{seedStock.completed} {seedStock.output}</small>
      </li>}</ul>
    </div>
  </details>;
}
