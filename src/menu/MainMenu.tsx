import { useEffect, useRef } from 'react';
import { MukaebPortrait } from '../character/MukaebPortrait';
import { primeOriginAudio } from '../origin/sound/originAudio';
import type { useProfile } from '../profiles/useProfile';
import { TitleScene } from './TitleScene';
import styles from './menu.module.css';

type Profile = ReturnType<typeof useProfile>;

export function MainMenu({ profile, labEnabled = false }: { profile: Profile; labEnabled?: boolean }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const worldOpen = profile.story === 'legacy' || profile.story === 'complete';

  useEffect(() => {
    if (window.location.hash === '#/') heading.current?.focus({ preventScroll: true });
  }, []);

  return (
    <main className={styles.menu}>
      <TitleScene />
      <div className={styles.veil} aria-hidden="true" />
      <section className={styles.hero} aria-labelledby="game-title">
        <div className={styles.mark} aria-hidden="true"><i /><i /><i /></div>
        <h1 id="game-title" className={styles.title} ref={heading} tabIndex={-1}>
          Mukaeb <span>World</span>
        </h1>
        <p className={styles.description}>A cube-built desert adventure.</p>
        <div className={styles.actions}>
          {profile.appearance ? (
            <>
              {worldOpen ? <>
                <a className={styles.primary} href="#/playground">Playground</a>
                <a className={styles.secondary} href="#/free-roam">Free Roam</a>
                <a className={styles.secondary} href="#/origin/replay" onClick={primeOriginAudio}>Replay Opening</a>
              </> : (
                <a className={styles.primary} href={profile.story === 'childhood' ? '#/childhood' : '#/origin'}
                  onClick={profile.story === 'opening' ? primeOriginAudio : undefined}>Continue Story</a>
              )}
              <a className={styles.secondary} href="#/create">Edit Mukaeb</a>
            </>
          ) : profile.ready ? (
            <a className={styles.primary} href="#/create">Create Mukaeb</a>
          ) : profile.error ? (
            <button className={styles.primary} type="button" onClick={profile.retry}>Retry connection</button>
          ) : (
            <p className={styles.status} role="status">Connecting to your character profile…</p>
          )}
          <a className={styles.secondary} href="#/animations">Animation Preview</a>
          {labEnabled && worldOpen && <a className={styles.secondary} href="#/integration-lab">Integration Lab</a>}
        </div>
        {(profile.error || profile.storageWarning) && (
          <div className={styles.status} role="status">
            {profile.error ?? profile.storageWarning}
            {profile.error && profile.appearance && <button type="button" onClick={profile.retry}>Retry connection</button>}
          </div>
        )}
      </section>
      {profile.appearance && (
        <aside className={styles.player} aria-label="Saved character">
          <div className={styles.portrait}><MukaebPortrait size={66} appearance={profile.appearance} /></div>
          <div><strong>Your Mukaeb</strong><small>{profile.mode === 'browser' ? 'Browser save' : 'SpacetimeDB save'}</small></div>
        </aside>
      )}
    </main>
  );
}
