import { useLayoutEffect, useRef, type ReactNode } from 'react';
import styles from './tutorial.module.css';

export function TutorialDialog({ title, caption, children, toolbar, actions, onLeave }: {
  title: string; caption?: string; children: ReactNode; toolbar: ReactNode; actions: ReactNode; onLeave?: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const element = dialog.current;
    if (!element) return;
    element.showModal();
    return () => { element.close(); };
  }, []);
  useLayoutEffect(() => {
    const element = dialog.current;
    const target = element?.querySelector<HTMLElement>('[data-primary]:not(:disabled)')
      ?? element?.querySelector<HTMLElement>('h2');
    target?.focus({ preventScroll: true });
  }, [title]);
  return <dialog ref={dialog} className={styles.dialog} aria-labelledby="courtyard-dialog-title"
    onCancel={(event) => { event.preventDefault(); onLeave?.(); }}>
    <div className={styles.dialogTop}>
      <div>
        {caption && <p className={styles.caption}>{caption}</p>}
        <h2 id="courtyard-dialog-title" tabIndex={-1}>{title}</h2>
      </div>
      {toolbar}
    </div>
    <div className={styles.dialogText} aria-live="polite">{children}</div>
    <div className={styles.dialogActions}>{actions}</div>
  </dialog>;
}
