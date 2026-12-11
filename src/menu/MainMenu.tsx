import { useEffect, useRef } from 'react';
import { MukaebPortrait } from '../character/MukaebPortrait';
import { GraphicsQuality } from '../graphics/GraphicsQuality';
import { Gateways } from '../dungeons/Gateways';
import { primeOriginAudio } from '../origin/sound/originAudio';
import { districtHash, districtNames, type DistrictId } from '../free-roam/districts/model';
import type { useProfile } from '../profiles/useProfile';
import { liveSealPreview } from '../story/runtime';
import { tutorialPreviewEnabled, tutorialPreviewRoutes } from '../tutorial/previewRoutes';
import { TitleScene } from './TitleScene';
import styles from './menu.module.css';

type Profile = ReturnType<typeof useProfile>;

export function MainMenu({ profile, labEnabled = false }: { profile: Profile; labEnabled?: boolean }) {
  const heading = useRef<HTMLHeadingElement>(null);
  const development = import.meta.env.DEV;
  const worldOpen = profile.story === 'legacy' || profile.story === 'complete';
  const sandboxOpen = liveSealPreview || worldOpen || profile.storySlots.length > 0;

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
          <a className={styles.primary} href="#/story">Play Game</a>
          <a className={styles.secondary} href="#/west-spring">West Spring</a>
        </div>
        <div className={styles.graphics}><GraphicsQuality /></div>
        {development && <div className={styles.development} aria-label="Development tools">
          <div className={styles.actions}>
            {sandboxOpen && <>
                <a className={styles.primary} href="#/playground">Playground</a>
                <a className={styles.secondary} href="#/free-roam">Free Roam</a>
                <a className={styles.secondary} href="#/origin/replay" onClick={primeOriginAudio}>Replay Opening</a>
            </>}
            {profile.appearance ? <>
              {!worldOpen && <a className={styles.primary} href={profile.story === 'childhood' ? '#/childhood' : '#/origin'}
                  onClick={profile.story === 'opening' ? primeOriginAudio : undefined}>Continue Story</a>
              }
              <a className={styles.secondary} href="#/create">Edit Mukaeb</a>
            </> : profile.ready ? (
              <a className={styles.secondary} href="#/create">Create Mukaeb</a>
            ) : profile.error ? (
              <button className={styles.primary} type="button" onClick={profile.retry}>Retry connection</button>
            ) : (
              <p className={styles.status} role="status">Connecting to your character profile…</p>
            )}
            <a className={styles.secondary} href="#/animations">Animation Preview</a>
            <a className={styles.secondary} href="#/seal-preview">Seal Interaction Preview</a>
            {labEnabled && sandboxOpen && <a className={styles.secondary} href="#/integration-lab">Integration Lab</a>}
            {labEnabled && (profile.appearance || profile.storySlots[0]?.appearance || profile.sealPreview?.characters[0]?.appearance)
              && <a className={styles.secondary} href="#/market">Caravan Exchange</a>}
          </div>
          <details className={styles.actions}>
            <summary className={styles.secondary}>Windscar Districts</summary>
            <nav className={styles.actions} aria-label="Windscar districts">
              {Object.entries(districtNames).map(([id, title]) => (
                <a className={styles.secondary} key={id} href={districtHash(id as DistrictId)}>{title}</a>
              ))}
              <a className={styles.secondary} href={districtHash('joined')}>Joined district preview</a>
            </nav>
          </details>
          {tutorialPreviewEnabled && <nav className={`${styles.actions} ${styles.development}`} aria-label="Tutorial previews">
            <a className={styles.secondary} href={tutorialPreviewRoutes.sword}>Sword Tutorial</a>
            <a className={styles.secondary} href={tutorialPreviewRoutes.magic}>Magic Tutorial</a>
          </nav>}
        </div>}
        {development && (profile.error || profile.storageWarning) && (
          <div className={styles.status} role="status">
            {profile.error ?? profile.storageWarning}
            {profile.error && profile.appearance && <button type="button" onClick={profile.retry}>Retry connection</button>}
          </div>
        )}
      </section>
      <Gateways book={profile.keepers} />
      {development && profile.appearance && (
        <aside className={styles.player} aria-label="Saved character">
          <div className={styles.portrait}><MukaebPortrait size={66} appearance={profile.appearance} /></div>
          <div><strong>Your Mukaeb</strong><small>{profile.mode === 'browser' ? 'Browser save' : 'SpacetimeDB save'}</small></div>
        </aside>
      )}
    </main>
  );
}
