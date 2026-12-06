import { useEffect, useState, type ReactNode } from 'react';
import { recoverMarketHash } from './client';
import { marketDefinition, type MarketCoin, type MarketItem, type MarketSettlement } from './protocol';
import type { MarketSession } from './useMarketSession';
import styles from './market.module.css';

export const itemName = (item: MarketItem) => marketDefinition.goods[item].name;
export const coinName = (coin: MarketCoin) => marketDefinition.coins[coin].name;
export const trimAddress = (address: string) => address.length > 16 ? `${address.slice(0, 6)}…${address.slice(-4)}` : address;

function baseUnits(value: number | string, decimals: number) {
  const raw = String(value).padStart(decimals + 1, '0');
  const whole = raw.slice(0, -decimals);
  const fraction = raw.slice(-decimals).replace(/0+$/, '');
  return fraction ? `${whole}.${fraction}` : whole;
}

export function useExpiry(expiresAt?: number) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!expiresAt) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [expiresAt]);
  return expiresAt ? Math.max(0, Math.ceil((expiresAt - now) / 1000)) : 0;
}

export function Facts({ items }: { items: Array<[label: string, value: ReactNode]> }) {
  return <dl className={styles.facts}>{items.map(([label, value]) =>
    <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}

const labels = {
  exchange: 'Bank exchange',
  checkout: 'Shop purchase',
  restock: 'Procurement',
} as const;

const statuses = { ready: 'Ready for signature', pending: 'Awaiting receipt', confirmed: 'Confirmed', held: 'Held', failed: 'Declined' } as const;

function explorerHref(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol === 'https:') return url.href;
  } catch { return; }
}

export function Settlement({ operation, session }: { operation: MarketSettlement; session: MarketSession }) {
  const sent = Boolean(operation.hash ?? recoverMarketHash(operation.id));
  const seconds = useExpiry(operation.expiresAt);
  const expired = !sent && operation.expiresAt !== undefined && seconds === 0;
  const walletAction = operation.status === 'ready' && operation.transactions?.length
    && !sent && !expired && session.mode === 'testnet';
  const recover = (operation.status === 'pending' || operation.status === 'ready' && sent)
    && (sent || operation.kind === 'restock');

  return <section className={styles.settlement} aria-label={labels[operation.kind]} data-status={operation.status}>
    <div className={styles.settlementTitle}><strong>{labels[operation.kind]}</strong>
      <span>{expired ? 'Expired' : session.mode === 'fixture' && operation.status === 'confirmed' ? 'Fixture confirmed' : statuses[operation.status]}</span></div>
    <p>{expired ? 'Ask for a fresh offer before signing.' : operation.message}</p>
    {operation.decision && <div className={styles.decision}>
      <b>{operation.decision.choice === 'hold' ? 'Hold stock' : `Buy ${operation.decision.choice} lot`}</b>
      <span>{operation.decision.reason}</span>
      <small>{operation.decision.source === 'codex' ? 'Codex worker' : 'Market policy'}</small>
    </div>}
    {operation.trade && <Facts items={[
      ['Worker spent', `${baseUnits(operation.trade.inputTinybars, 8)} HBAR`],
      ['Network fee', `${baseUnits(operation.trade.feeTinybars, 8)} HBAR`],
      ['Worker received', `${baseUnits(operation.trade.outputSauceBaseUnits, 6)} SAUCE`],
    ]} />}
    {walletAction && <><ol className={styles.steps}>{operation.transactions?.map(({ label }, index) => <li key={index}>{label}</li>)}</ol>
      <button className={styles.primary} type="button" disabled={session.busy || !session.state?.wallet}
        onClick={() => void session.settle(operation)}>Sign with wallet</button></>}
    {recover && <button type="button" disabled={session.busy} onClick={() => void session.settle(operation)}>Check settlement</button>}
    {!!operation.receipts?.length && <ul className={styles.receipts}>{operation.receipts.map((receipt) => {
      const href = explorerHref(receipt.url);
      return <li key={receipt.reference}>{href
        ? <a href={href} target="_blank" rel="noreferrer">View receipt {trimAddress(receipt.reference)} ↗</a>
        : <code>{receipt.reference}</code>}</li>;
    })}</ul>}
  </section>;
}
