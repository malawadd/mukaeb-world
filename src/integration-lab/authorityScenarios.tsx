import { useState } from 'react';
import type { Operation } from '../integrations/contracts';
import type { WaymarkId } from './labWorld';
import { latest } from './operationView';
import { Choices, Facts, type ScenarioProps } from './scenarioControls';
import styles from './lab.module.css';

export function activeCourierJob(history: readonly Operation[]) {
  const job = latest(history, 'fund');
  if (job?.action !== 'fund' || job.status !== 'confirmed') return null;
  const complete = history.some((entry) => (entry.action === 'deliver' || entry.action === 'refund') && entry.input.jobId === job.id && entry.status === 'confirmed');
  return complete ? null : job;
}

export function SurveyCourier({ mode, history, start, busy, available, seals, close }: ScenarioProps & { seals: readonly WaymarkId[]; close: () => void }) {
  const [route, setRoute] = useState<'sheltered' | 'shortcut'>('sheltered');
  const job = activeCourierJob(history);
  const expiry = job?.data?.expiresAt;
  const refundTime = typeof expiry === 'number' ? new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: 'numeric', second: 'numeric' }).format(expiry) : null;

  return <>
    <p>The courier fee stays locked until the survey comes back with seals from the well and the ridge.</p>
    {job ? <>
      <Facts values={[
        ['Route', job.input.route === 'shortcut' ? 'Ridge shortcut' : 'Sheltered trail'], ['Ridge seal', seals.includes('ridge') ? 'Collected' : 'Missing'],
        ['Well seal', seals.includes('well') ? 'Collected' : 'Missing'],
        ...(refundTime ? [['Refund available at', refundTime] as [string, string]] : []),
      ]} />
      <div className={styles.options}>
        <button className={styles.primary} type="button" onClick={close}>Walk the route</button>
        <button type="button" disabled={busy || !available} onClick={() => start('tachi', mode, 'deliver', { jobId: job.id, seals: [...seals] })}>Deliver survey</button>
        <button type="button" disabled={busy || !available} onClick={() => start('tachi', mode, 'refund', { jobId: job.id })}>Request refund</button>
      </div>
    </> : <>
      <Choices name="Courier route" value={route} onChange={setRoute} options={[
        { value: 'sheltered', label: 'Sheltered trail' }, { value: 'shortcut', label: 'Ridge shortcut' },
      ]} />
      <p className={styles.context}>{route === 'sheltered' ? 'The long trail marks both seals.' : 'The short trail leads straight to the ridge. Find the well by yourself.'}</p>
      <button className={styles.primary} type="button" disabled={busy || !available} onClick={() => start('tachi', mode, 'fund', { route })}>Accept delivery job</button>
    </>}
  </>;
}

export function VaultSteward({ mode, history, start, busy, available }: ScenarioProps) {
  const [role, setRole] = useState<'requester' | 'reviewer' | 'executor'>('requester');
  const [review, setReview] = useState<string>();
  const denial = latest(history, 'reject');
  const denied = denial?.status === 'denied';
  const previous = latest(history, 'open');
  const opened = previous?.action === 'open' && previous.input.denialId === denial?.id && previous.status === 'confirmed';
  const reviewed = denied && review === denial.id;

  return <>
    <p>The steward keeps three seals. A requester proposes the opening, a reviewer approves it, and an executor turns the lock.</p>
    <Choices name="Role seal" value={role} onChange={setRole} options={[
      { value: 'requester', label: 'Requester' }, { value: 'reviewer', label: 'Reviewer' }, { value: 'executor', label: 'Executor' },
    ]} />
    <p className={styles.context}>{opened ? 'The vault opened.' : reviewed ? 'Review recorded. Use the executor seal.' : denied ? 'Request on record. Ask the reviewer to approve.' : 'Test whether the requester can review its own action.'}</p>
    <div className={styles.options}>
      <button type="button" className={styles.primary} disabled={busy || !available || denied || role !== 'requester'} onClick={() => start('bloxchain', mode, 'reject', {})}>Test requester seal</button>
      <button type="button" disabled={busy || !available || !denied || reviewed || role !== 'reviewer'} onClick={() => setReview(denial?.id)}>Approve as reviewer</button>
      <button type="button" disabled={busy || !available || !reviewed || opened || role !== 'executor'} onClick={() => denial && start('bloxchain', mode, 'open', { denialId: denial.id })}>Open vault</button>
    </div>
  </>;
}
