import { useEffect, useRef } from 'react';
import { CounterCard, CounterPlate, CounterWorkbench } from './CounterWorkbench';
import { coinName, MarketCoinMark, Settlement, trimAddress, useExpiry } from './marketControls';
import { marketDefinition } from './protocol';
import type { MarketSession } from './useMarketSession';
import styles from './counter.module.css';
import work from './counterWorkbench.module.css';

const { amount, coin } = marketDefinition.credit;
const greeting = 'Marks for the road. Come back when you need another purse.';

function clock(seconds: number) {
  return seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

export function CaravanMint({ session, speak }: { session: MarketSession; speak: (line: string) => void }) {
  const { mode, busy, state } = session;
  const credit = state?.credit;
  const latest = state?.operations.find(({ kind }) => kind === 'credit');
  const pending = credit?.pendingId ?? (latest?.status === 'pending' ? latest.id : undefined);
  const operation = pending ? state?.operations.find(({ id }) => id === pending) : latest;
  const seconds = useExpiry(credit?.nextClaimAt);
  const request = useRef<string | undefined>(undefined);

  useEffect(() => speak(greeting), [speak]);

  async function claim() {
    const id = pending ?? (request.current ??= crypto.randomUUID());
    const response = await session.action({ type: 'claim-credit', id });
    if (!response) return;
    if (response.settlement?.status !== 'pending') request.current = undefined;
    const line = response.message ?? response.settlement?.message;
    if (line) speak(line);
  }

  const wallet = state?.wallet ? trimAddress(state.wallet) : null;
  const note = mode === 'testnet'
    ? `${wallet ? `Sepolia wallet ${wallet}.` : 'Goes to your Sepolia wallet.'} Keep test ETH for trading fees.`
    : 'Adds Marks to this Practice purse.';
  const art = <div className={work.coinTray} aria-hidden="true">
    <MarketCoinMark coin={coin} /><MarketCoinMark coin={coin} /><MarketCoinMark coin={coin} />
  </div>;
  return <CounterWorkbench station="faucet">
    <CounterPlate title="Travel purse" art={art}>
      <span className={work.purseAmount}><b>{amount}</b> {coinName(coin)}</span>
    </CounterPlate>
    <CounterCard title="Mint counter" icon="faucet">
      <p className={`${styles.voice} ${work.voice}`}>{greeting}</p>
      {pending ? !operation && <button className={styles.primary} type="button" disabled={busy}
        onClick={() => void claim()}>Check settlement</button>
        : mode === 'testnet' && credit?.available && !state?.wallet
          ? <button className={styles.primary} type="button" disabled={busy} onClick={() => void session.connect()}>Connect a Sepolia wallet</button>
          : <button className={styles.primary} type="button" disabled={busy || !credit?.available || seconds > 0}
            onClick={() => void claim()}>{busy ? 'Checking the purse…' : `Claim ${amount} ${coin}`}</button>}
      {seconds > 0 ? <p className={styles.caption}>Next purse in {clock(seconds)}.</p>
        : !credit?.available && credit?.reason ? <p className={styles.caption}>{credit.reason}</p>
          : <p className={styles.caption} title={state?.wallet ?? undefined}>{note}</p>}
      {operation && <Settlement operation={operation} session={session} compact />}
    </CounterCard>
  </CounterWorkbench>;
}
