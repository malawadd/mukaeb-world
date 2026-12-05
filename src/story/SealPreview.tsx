import { useState } from 'react';
import type { MukaebAppearance } from '../character/appearance';
import type { Profile, SealPreviewCharacter } from '../profiles/types';
import type { StoryCertificateInput } from './model';
import { storyTestFixtures } from './runtime';
import { SealEncounter } from './SealEncounter';
import { SealPreviewCreator } from './SealPreviewCreator';
import { fixtureContacts, fixturePresenter, previewEntry, storyPreviewEntries } from './sealPreviewEntries';
import styles from './story.module.css';

type Draft = { requestId: string; existing?: SealPreviewCharacter };

export function SealPreview({ profile, onBack }: { profile: Profile; onBack: () => void }) {
  const [source, setSource] = useState('');
  const [draft, setDraft] = useState<Draft | null>(null);
  const { certificatePolicy, ready, sealPreview } = profile;
  const policy = certificatePolicy?.network === 'sepolia' ? certificatePolicy : null;
  const canCreate = ready && sealPreview?.enabled && policy;

  const previewCharacters = sealPreview?.characters ?? [];
  const signed = [...previewCharacters.map((entry) => previewEntry(entry, 'Preview')), ...storyPreviewEntries(profile.storySlots, storyTestFixtures)];
  const actors = storyTestFixtures ? [fixturePresenter, ...signed] : signed;
  const actor = actors.find(({ id }) => id === source) ?? actors[0];
  const contacts = storyTestFixtures ? fixtureContacts : actors.filter(({ id }) => id !== actor?.id);
  const repair = previewCharacters.find(({ id, certificate }) => id === actor?.id && certificate.status === 'conflict');

  async function sign(appearance: MukaebAppearance, input: StoryCertificateInput) {
    if (!sealPreview || !draft) throw new Error('Reconnect to Sepolia to save this character.');
    const { requestId, existing } = draft;
    if (existing) await sealPreview.rename(existing.id, requestId, input);
    else await sealPreview.create(requestId, appearance, input);
    setSource(existing?.id ?? requestId);
    setDraft(null);
  }

  return <main className={styles.page}>
    <header className={styles.head}>
      <div><h1>Seal Interaction Preview</h1><p>Create preview characters and test how their Sepolia seals are recognized.</p></div>
      <button type="button" onClick={onBack}>Title menu</button>
    </header>
    {canCreate && <div className={`${styles.actions} ${styles.previewToolbar}`}>
      <button type="button" className={styles.primary} onClick={() => setDraft({ requestId: crypto.randomUUID() })}>Create preview character</button>
      {repair && <button type="button" onClick={() => setDraft({ requestId: crypto.randomUUID(), existing: repair })}>Replace ENS handle</button>}
      {previewCharacters.length > 0 && <span>{previewCharacters.length} preview {previewCharacters.length === 1 ? 'character' : 'characters'}</span>}
    </div>}
    {profile.error && <div className={styles.notice} role="status">
      <p>{profile.error}</p><button type="button" onClick={profile.retry}>Retry connection</button>
    </div>}
    {actor ? <SealEncounter key={actor.id} actor={actor} actors={actors} contacts={contacts}
      selectActor={setSource} fixtures={storyTestFixtures} />
      : canCreate ? <p className={styles.notice}>Create your first character to try its seal at the Caravan Court Registry.</p>
        : !profile.error && <p className={styles.notice} role="status">
          {ready ? 'The Sepolia preview issuer is unavailable.' : 'Connecting to the Sepolia preview…'}
        </p>}
    {draft && <SealPreviewCreator policy={policy} existing={draft.existing} onCreate={sign}
      onCancel={() => setDraft(null)} onRetryConnection={profile.error ? profile.retry : undefined} />}
  </main>;
}
