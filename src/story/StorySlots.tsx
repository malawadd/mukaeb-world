import { useEffect, useRef } from 'react';
import { MukaebPortrait } from '../character/MukaebPortrait';
import { primeOriginAudio } from '../origin/sound/originAudio';
import { storySlotIds, type StoryCheckpoint, type StorySlot } from './model';
import { storySlotPath } from './routes';
import { SealStatus } from './SealStatus';
import styles from './story.module.css';

const chapters: Record<StoryCheckpoint, string> = {
  opening: 'A Light in the Court', 'birth-certificate': 'Birth Certificate', 'years-later': 'Years Later',
  'prologue-ready': 'Sword Training', 'sword-trained': 'Magic Training', 'tutorial-complete': 'Market Tour', 'open-world': 'Windscar Basin',
  childhood: 'Childhood courtyard', complete: 'Prologue Complete',
};

export function StorySlots({ slots, onMenu, warning }: { slots: readonly StorySlot[]; onMenu: () => void; warning: string | null }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { heading.current?.focus({ preventScroll: true }); }, []);

  return <main className={styles.page}>
    <header className={styles.head}>
      <div><h1 ref={heading} tabIndex={-1}>Story Mode</h1><p>Choose a save slot.</p></div>
      <button type="button" onClick={onMenu}>Title menu</button>
    </header>
    {warning && <p className={styles.notice} role="status">{warning}</p>}
    <div className={styles.slotGrid} aria-label="Story save slots">
      {storySlotIds.map((slot) => {
        const saved = slots.find((entry) => entry.slot === slot);
        const certificate = saved?.certificate;
        const needsCertificate = saved && !certificate && ['birth-certificate', 'childhood', 'complete'].includes(saved.stage);
        return <article key={slot} className={styles.slot} aria-labelledby={`story-slot-heading-${slot}`}>
          <h2 id={`story-slot-heading-${slot}`}>Slot {slot}</h2>
          {saved ? <>
            <div className={styles.character}><MukaebPortrait size={72} appearance={saved.appearance} />
              <div><strong>{certificate?.displayName ?? 'Your Mukaeb'}</strong><p>{chapters[saved.stage]}</p></div>
            </div>
            {certificate && <SealStatus certificate={certificate} />}
            {certificate?.status === 'conflict' && <a className={styles.button} href={storySlotPath(slot, true)}>Change ENS handle</a>}
            <a className={styles.primary} href={storySlotPath(slot)} onClick={primeOriginAudio}>{needsCertificate ? 'Sign birth certificate' : 'Continue'}</a>
          </> : <>
            <p className={styles.empty}>Empty slot</p>
            <a className={styles.primary} href={storySlotPath(slot)}>New Game</a>
          </>}
        </article>;
      })}
    </div>
  </main>;
}
