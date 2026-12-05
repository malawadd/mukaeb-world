import { lazy, useCallback, useEffect, useState } from 'react';
import { primeOriginAudio } from '../origin/sound/originAudio';
import type { Profile } from '../profiles/types';
import { BirthCertificate } from './BirthCertificate';
import type { StorySlot, StorySlotId } from './model';
import type { StoryRoute } from './routes';
import { storySlotPath } from './routes';
import { SealStatus } from './SealStatus';
import { StorySlots } from './StorySlots';
import styles from './story.module.css';

const Creator = lazy(() => import('../creator/Creator').then(({ Creator }) => ({ default: Creator })));
const Origin = lazy(() => import('../origin/Origin').then(({ Origin }) => ({ default: Origin })));
const Childhood = lazy(() => import('../origin/Childhood').then(({ Childhood }) => ({ default: Childhood })));
const openSlots = () => { window.location.hash = '/story'; };

function SavedStory({ profile, saved, certificateRoute }: { profile: Profile; saved: StorySlot; certificateRoute: boolean }) {
  const { slot, stage, appearance, certificate } = saved;
  const [keepCertificate, setKeepCertificate] = useState(false);
  const closeCertificate = useCallback(() => {
    setKeepCertificate(false);
    if (certificateRoute) window.location.hash = storySlotPath(slot);
  }, [certificateRoute, slot]);
  const legacyGate = !certificate && (stage === 'childhood' || stage === 'complete');
  if (legacyGate || keepCertificate || (certificateRoute && certificate?.status === 'conflict')) {
    const signed = keepCertificate && !!certificate && certificate.status !== 'conflict';
    return <BirthCertificate config={profile.certificatePolicy} certificate={certificate} signed={signed} onContinue={closeCertificate}
      onBack={openSlots} onRetryConnection={profile.error ? profile.retry : undefined} onSign={async (input) => {
        setKeepCertificate(true);
        try { await profile.signCertificate(slot, input); }
        catch (failure) { setKeepCertificate(false); throw failure; }
      }} />;
  }

  if (stage === 'opening' || stage === 'birth-certificate' || stage === 'years-later') {
    return <Origin appearance={appearance} preview={false} replay={false} onBack={openSlots}
      onRetryConnection={profile.error ? profile.retry : undefined}
      onFinish={() => profile.advanceSlot(slot, 'prologue-ready')}
      story={{ checkpoint: stage, certificate: certificate ?? null, config: profile.certificatePolicy,
        onReachCertificate: () => profile.advanceSlot(slot, 'birth-certificate'),
        onSign: (input) => profile.signCertificate(slot, input) }} />;
  }

  if (stage === 'childhood') {
    return <Childhood appearance={appearance} completed={false} onBack={openSlots}
      onRetryConnection={profile.error ? profile.retry : undefined} onFinish={() => profile.advanceSlot(slot, 'complete')} />;
  }

  return <main className={`${styles.page} ${styles.documentPage}`} data-story-checkpoint={stage}>
    <section className={styles.endCard}>
      <h1>{stage === 'complete' ? 'Prologue Complete' : 'Prologue Ready'}</h1>
      <p>{certificate ? `${certificate.displayName}’s story is saved here.` : 'Your story is saved here.'}</p>
      {certificate && <SealStatus certificate={certificate} />}
      <button type="button" className={styles.primary} onClick={openSlots}>Return to save slots</button>
    </section>
  </main>;
}

function Slot({ slot, profile, certificateRoute }: { slot: StorySlotId; profile: Profile; certificateRoute: boolean }) {
  const saved = profile.storySlots.find((entry) => entry.slot === slot);
  if (saved) return <SavedStory profile={profile} saved={saved} certificateRoute={certificateRoute} />;
  return <Creator saved={null} onBack={openSlots} connectionError={profile.error} onRetryConnection={profile.retry}
    onSave={(appearance) => { primeOriginAudio(); return profile.saveSlot(slot, appearance); }} />;
}

export function StoryMode({ route, profile, onMenu }: { route: StoryRoute; profile: Profile; onMenu: () => void }) {
  const [prepared, setPrepared] = useState(false);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const { prepareSlots, ready } = profile;

  useEffect(() => {
    if (!ready || prepared) return;
    let active = true;
    setError('');
    void prepareSlots().then(() => { if (active) setPrepared(true); }).catch((failure: unknown) => {
      if (active) setError(failure instanceof Error ? failure.message : 'Could not open your story slots.');
    });
    return () => { active = false; };
  }, [prepareSlots, prepared, ready, retry]);

  if (!prepared) return <main className={styles.page}>
    <header className={styles.head}><h1>Story Mode</h1><button type="button" onClick={onMenu}>Title menu</button></header>
    <p role="status">{profile.error || error || 'Loading your story slots…'}</p>
    {(profile.error || error) && <button type="button" onClick={() => { if (!ready) profile.retry(); setRetry((value) => value + 1); }}>Retry</button>}
  </main>;

  return route.kind === 'slots' ? <StorySlots slots={profile.storySlots} onMenu={onMenu} warning={profile.storageWarning} />
    : <Slot key={route.slot} slot={route.slot} profile={profile} certificateRoute={route.certificate} />;
}
