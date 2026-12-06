import type { ReactNode } from 'react';
import { MarketIcon, type HudIcon } from './marketHudIcons';
import type { MarketStation } from './protocol';
import common from './counter.module.css';
import styles from './counterWorkbench.module.css';

export function CounterWorkbench({ station, children }: { station: MarketStation; children: ReactNode }) {
  return <div className={`${common.counter} ${styles.workbench}`} data-counter={station}>
    <div className={styles.layout}>{children}</div>
  </div>;
}

export function CounterPlate({ title, art, status, children, subdued = false }: {
  title: string; art: ReactNode; status?: string; children?: ReactNode; subdued?: boolean;
}) {
  return <figure className={styles.plate} data-subdued={subdued || undefined}>
    <div className={styles.art}>{art}</div>
    <figcaption className={styles.plateCaption}>
      <h3>{title}</h3>
      {status && <span className={styles.seal}>{status}</span>}
      {children}
    </figcaption>
  </figure>;
}

export function CounterCard({ title, icon, children }: { title: string; icon: HudIcon; children: ReactNode }) {
  return <section className={styles.card} aria-label={title}>
    <header><MarketIcon name={icon} /><h3>{title}</h3></header>
    {children}
  </section>;
}
