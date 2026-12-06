import { useEffect, useRef } from 'react';
import { coinName, MarketCoinMark, Settlement, trimAddress, useExpiry } from './marketControls';
import { marketDefinition } from './protocol';
import type { MarketSession } from './useMarketSession';
import styles from './market.module.css';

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
  return <div className={styles.mint}>
    <p className={styles.freightLine}>{greeting}</p>
    <div className={styles.creditPurse}>
      <div className={styles.mintStamp}><MarketCoinMark coin={coin} /></div>
      <div><strong>{amount}</strong><span>{coinName(coin)}</span></div>
    </div>
    {pending ? !operation && <button className={styles.primary} type="button" disabled={busy}
      onClick={() => void claim()}>Check settlement</button>
      : mode === 'testnet' && credit?.available && !state?.wallet
        ? <button className={styles.primary} type="button" disabled={busy} onClick={() => void session.connect()}>Connect a Sepolia wallet</button>
        : <button className={styles.primary} type="button" disabled={busy || !credit?.available || seconds > 0}
          onClick={() => void claim()}>{busy ? 'Checking the purse…' : `Claim ${amount} ${coin}`}</button>}
    {seconds > 0 ? <p className={styles.muted}>Next purse in {clock(seconds)}.</p>
      : !credit?.available && credit?.reason ? <p className={styles.muted}>{credit.reason}</p>
        : <p className={styles.muted} title={state?.wallet ?? undefined}>{note}</p>}
    {operation && <Settlement operation={operation} session={session} compact />}
  </div>;
}
