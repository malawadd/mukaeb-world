import { useEffect, useState, type ReactNode } from 'react';
import { CounterCard, CounterPlate, CounterWorkbench } from './CounterWorkbench';
import { MarketItemArt } from './marketControls';
import type { MarketSession } from './useMarketSession';
import styles from './counter.module.css';
import work from './counterWorkbench.module.css';

export function FreightRack({ session, speak, children }: {
  session: MarketSession; speak: (line: string) => void; children?: ReactNode;
}) {
  const [reply, setReply] = useState('');
  const { state, busy } = session;
  const delivered = Boolean(state?.delivered);
  const hasFilter = Boolean(state?.bag['storm-filter']);
  const greeting = delivered ? 'The caravan is cleared for the east road.'
    : hasFilter ? 'That’s the filter. We can fit it now.' : 'The caravan needs a storm filter.';
  useEffect(() => { if (!reply) speak(greeting); }, [greeting, reply, speak]);

  return <CounterWorkbench station="rack">
    <CounterPlate title="Storm filter" art={<MarketItemArt item="storm-filter" />} subdued={!hasFilter && !delivered}
      status={delivered ? 'Installed' : hasFilter ? 'Ready to fit' : 'Required cargo'} />
    <div className={work.side}>
      <CounterCard title="East road delivery" icon="rack">
        <p className={`${styles.voice} ${work.voice}`} role={reply ? 'status' : undefined}>{reply || greeting}</p>
        {hasFilter && !delivered && <button className={styles.primary} type="button" disabled={busy} onClick={() => {
          void session.action({ type: 'deliver' }).then((result) => {
            if (result?.message) { setReply(result.message); speak(result.message); }
          });
        }}>Hand over storm filter</button>}
      </CounterCard>
      {children && <div className={`${work.card} ${work.cargo}`}>{children}</div>}
    </div>
  </CounterWorkbench>;
}
