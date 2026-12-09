import { useEffect, useState, type ReactNode } from 'react';
import saltCrate from '../../assets/market/salt-crate.webp';
import stormFilter from '../../assets/market/storm-filter.webp';
import { recoverMarketHash } from './client';
import { marketDefinition, type MarketCoin, type MarketItem, type MarketSettlement } from './protocol';
import type { MarketSession } from './useMarketSession';
import styles from './counter.module.css';

export const itemName = (item: MarketItem) => marketDefinition.goods[item].name;
export const coinName = (coin: MarketCoin) => marketDefinition.coins[coin].name;
export const trimAddress = (address: string) => address.length > 16 ? `${address.slice(0, 6)}…${address.slice(-4)}` : address;

const itemArt: Record<MarketItem, string> = { 'salt-crate': saltCrate, 'storm-filter': stormFilter };

export function MarketItemArt({ item, className }: { item: MarketItem; className?: string }) {
  return <img className={`${styles.itemArt} ${className ?? ''}`} src={itemArt[item]} alt="" draggable={false} />;
}

export function MarketCoinMark({ coin, className }: { coin: MarketCoin; className?: string }) {
  return <span className={`${styles.coinMark} ${className ?? ''}`} data-coin={coin} aria-hidden="true">{coin === 'WIND' ? '≋' : '◆'}</span>;
}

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

export function useActiveSettlement(operation?: MarketSettlement) {
  const seconds = useExpiry(operation?.expiresAt);
  if (operation?.status === 'pending') return true;
  return operation?.status === 'ready'
    && (operation.expiresAt === undefined || seconds > 0 || Boolean(operation.hash ?? recoverMarketHash(operation.id)));
}

export function Facts({ items }: { items: Array<[label: string, value: ReactNode]> }) {
  return <dl className={styles.facts}>{items.map(([label, value]) =>
    <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}

const labels = {
  exchange: 'Bank exchange',
  checkout: 'Shop purchase',
  restock: 'Procurement',
  credit: 'Travel credit',
  guild: 'Guild settlement',
  freight: 'Salt shipment',
} as const;

const statuses = { ready: 'Ready for signature', pending: 'Awaiting receipt', confirmed: 'Confirmed', held: 'Held', failed: 'Declined' } as const;
const fieldLabels = {
  exchange: 'Coin exchange',
  checkout: 'Purchase',
  restock: 'Freight order',
  credit: 'Travel credit',
  guild: 'Guild',
  freight: 'Salt shipment',
} as const;
const fieldConfirmed = {
  exchange: 'Coins exchanged', checkout: 'Item purchased', restock: 'Crate unloaded', credit: 'Marks delivered', guild: 'Guild order confirmed',
  freight: 'Crate received',
} as const;

function explorerHref(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol === 'https:') return url.href;
  } catch { return; }
}

export function Settlement({ operation, session, compact = false }: {
  operation: MarketSettlement; session: MarketSession; compact?: boolean;
}) {
  const sent = Boolean(operation.hash ?? recoverMarketHash(operation.id));
  const seconds = useExpiry(operation.expiresAt);
  const expired = !sent && operation.expiresAt !== undefined && seconds === 0;
  const walletAction = operation.status === 'ready' && operation.transactions?.length
    && !sent && !expired && session.mode === 'testnet';
  const recover = (operation.status === 'pending' || operation.status === 'ready' && sent)
    && (sent || operation.kind === 'restock' || operation.kind === 'credit');

  const status = expired ? 'Expired' : session.mode === 'fixture' && operation.status === 'confirmed' ? 'Fixture confirmed' : statuses[operation.status];
  const fieldStatus = compact && operation.status === 'confirmed' ? fieldConfirmed[operation.kind] : status;
  const summary = expired ? 'Ask for a fresh offer before signing.' : operation.message;
  const detail = <>
    {compact && <p>{status}</p>}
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
    {walletAction ? <ol className={styles.steps}>{operation.transactions?.map(({ label }, index) => <li key={index}>{label}</li>)}</ol> : null}
    {!!operation.receipts?.length && <ul className={styles.receipts}>{operation.receipts.map((receipt) => {
      const href = explorerHref(receipt.url);
      return <li key={receipt.reference}>{href
        ? <a href={href} target="_blank" rel="noreferrer">View receipt {trimAddress(receipt.reference)} ↗</a>
        : <code>{receipt.reference}</code>}</li>;
    })}</ul>}
  </>;
  const hasDetails = status !== fieldStatus || Boolean(operation.decision || operation.trade || walletAction || operation.receipts?.length);

  return <section className={styles.settlement} aria-label={labels[operation.kind]} data-status={operation.status}>
    <div className={styles.settlementTitle}>
      <strong>{compact ? fieldLabels[operation.kind] : labels[operation.kind]}</strong>
      <span>{fieldStatus}</span>
    </div>
    {(!compact || expired || operation.status === 'held' || operation.status === 'failed' || operation.status === 'pending') && <p>{summary}</p>}
    {compact ? hasDetails && <details className={styles.details}><summary>Trade details</summary>{detail}</details> : detail}
    {walletAction ? <button className={styles.primary} type="button" disabled={session.busy || !session.state?.wallet}
      onClick={() => {
        if (operation.expiresAt === undefined || operation.expiresAt > Date.now()) void session.settle(operation);
      }}>Sign with wallet</button> : null}
    {recover && <button type="button" disabled={session.busy} onClick={() => void session.settle(operation)}>Check settlement</button>}
  </section>;
}
