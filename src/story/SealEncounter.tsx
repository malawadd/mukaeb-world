import { useState } from 'react';
import { MukaebPortrait } from '../character/MukaebPortrait';
import { SealStatus } from './SealStatus';
import type { PreviewEntry } from './sealPreviewEntries';
import { verifySealPresentation } from './seals';
import styles from './story.module.css';

type Scenario = 'matched' | 'pending' | 'mismatched';
const outcomes: Record<ReturnType<typeof verifySealPresentation>, string> = {
  mismatch: 'Seal mismatch', pending: 'Publication pending', unavailable: 'Seal unavailable',
  simulated: 'Verified in this simulation', verified: 'Verified through ENS',
};

function Character({ entry }: { entry: PreviewEntry }) {
  return <>
    <div className={styles.character}>
      <MukaebPortrait size={72} appearance={entry.appearance} />
      <div><strong>{entry.displayName}</strong>{!entry.certificate && <p className={styles.ensName}>{entry.seal.fullName}</p>}</div>
    </div>
    {entry.certificate ? <SealStatus certificate={entry.certificate} /> : <p>{entry.label}</p>}
  </>;
}

export function SealEncounter({ actor, actors, contacts, selectActor, fixtures }: {
  actor: PreviewEntry; actors: readonly PreviewEntry[]; contacts: readonly PreviewEntry[];
  selectActor: (id: string) => void; fixtures: boolean;
}) {
  const [contactId, setContactId] = useState('');
  const [sealId, setSealId] = useState('');
  const [scenario, setScenario] = useState<Scenario>('matched');
  const [action, setAction] = useState<'present' | 'inspect' | null>(null);
  const contact = contacts.find(({ id }) => id === contactId) ?? contacts[0];
  const presented = actors.find(({ id }) => id === sealId) ?? actor;
  const subject = action === 'inspect' && contact ? contact : actor;
  const evidence = fixtures && scenario === 'pending' && subject.seal.source === 'fixture'
    ? { ...subject, seal: { ...subject.seal, status: 'pending' as const } } : subject;
  const claim = fixtures && scenario === 'mismatched' ? { ...subject.seal, sealId: 'fixture-altered-seal' }
    : action === 'present' ? presented.seal : subject.seal;
  const result = action && verifySealPresentation([evidence], subject.id, claim);
  const greeting = action === 'present' && (result === 'verified' || result === 'simulated')
    ? `${contact?.displayName ?? 'Caravan Court Registry'}: Welcome, ${actor.displayName}. I recognize your seal.` : null;

  return <>
    <div className={styles.previewGrid}>
      <section className={styles.slot} aria-labelledby="seal-you">
        <h2 id="seal-you">Presenter</h2>
        <label>{fixtures ? 'Seal to present' : 'Presenting character'}<select value={actor.id} onChange={(event) => selectActor(event.target.value)}>
          {actors.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
        </select></label>
        <Character entry={actor} />
      </section>
      <section className={styles.slot} aria-labelledby="seal-contact">
        <h2 id="seal-contact">Contact</h2>
        {contact ? <>
          <label>Meet<select value={contact.id} onChange={(event) => { setContactId(event.target.value); setAction(null); }}>
            {contacts.map((entry) => <option key={entry.id} value={entry.id}>{entry.displayName}</option>)}
          </select></label>
          <Character entry={contact} />
        </> : <>
          <strong>Caravan Court Registry</strong>
          <p>Create another character to see how two signed characters greet each other.</p>
        </>}
      </section>
    </div>
    <section className={styles.encounter} aria-label="Seal encounter">
      {fixtures ? <label>Example<select value={scenario} onChange={(event) => { setScenario(event.target.value as Scenario); setAction(null); }}>
        <option value="matched">Matching seal</option><option value="pending">Pending fixture</option><option value="mismatched">Mismatched seal</option>
      </select></label> : <label>Presented seal<select value={presented.id} onChange={(event) => { setSealId(event.target.value); setAction(null); }}>
        {actors.map((entry) => <option key={entry.id} value={entry.id}>{entry.label}</option>)}
      </select></label>}
      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={() => setAction('present')}>Present my seal</button>
        <button type="button" onClick={() => setAction('inspect')}>{contact ? 'Inspect contact seal' : 'Inspect my seal'}</button>
      </div>
      {result && <div className={styles.notice} role="status" data-verification={result}>
        <strong>{outcomes[result]}</strong>
        <p className={styles.ensName}>{claim.fullName}</p>
        {greeting && <p>{greeting}</p>}
      </div>}
    </section>
  </>;
}
