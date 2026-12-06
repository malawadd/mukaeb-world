import { useState } from 'react';
import { coinName, MarketCoinMark, Settlement, useActiveSettlement, useExpiry } from './marketControls';
import type { MarketCoin, MarketPool, MarketQuote, MarketSettlement } from './protocol';
import type { MarketSession } from './useMarketSession';
import styles from './counter.module.css';

const pools = [
  { id: 'standard', title: 'Open exchange' },
  { id: 'guarded', title: 'Treasury reserve' },
] as const;

export function TownBank({ session, speak }: { session: MarketSession; speak: (line: string) => void }) {
  const [pool, setPool] = useState<MarketPool>('standard');
  const [from, setFrom] = useState<MarketCoin>('WIND');
  const [input, setInput] = useState('10');
  const [quote, setQuote] = useState<MarketQuote>();
  const [settlement, setSettlement] = useState<MarketSettlement>();
  const [notice, setNotice] = useState('');
  const { mode, state, busy } = session;
  const seconds = useExpiry(quote?.expiresAt);
  const amount = Number(input);
  const supported = mode === 'fixture' || Boolean(state?.live.pools.includes(pool));
  const available = supported && !!state && (mode === 'fixture' || !!state.wallet);
  const to = from === 'WIND' ? 'GLASS' : 'WIND';
  const operation = state?.operations.find(({ id }) => id === settlement?.id) ?? settlement
    ?? state?.operations.find(({ kind, status }) => kind === 'exchange' && (status === 'ready' || status === 'pending'));
  const inProgress = useActiveSettlement(operation);
  const offerExpired = Boolean(quote && !seconds);
  const ready = available && !busy && !inProgress && Number.isSafeInteger(amount) && amount >= 1 && amount <= 25;

  function clearQuote() {
    setQuote(undefined);
    setNotice('');
  }

  function announce(line?: string) {
    if (!line) return;
    setNotice(line);
    speak(line);
  }

  async function fetchQuote() {
    const result = await session.action({ type: 'quote', pool, from, amount });
    if (!result) return;
    setQuote(result.quote);
    announce(result.message);
  }

  async function exchange() {
    if (!quote) return;
    const result = await session.action({ type: 'exchange', quoteId: quote.id });
    if (!result) return;
    setSettlement(result.settlement);
    setQuote(undefined);
    announce(result.message);
  }

  const rate = quote ? (Number(quote.expected) / quote.amount).toLocaleString(undefined, { maximumFractionDigits: 6 }) : '';

  return <div className={styles.counter} data-counter="bank">
    <div className={styles.switchboard} role="group" aria-label="Exchange counter">
      {pools.map(({ id, title }) => <button key={id} type="button" aria-pressed={pool === id} disabled={busy || inProgress}
        onClick={() => { setPool(id); clearQuote(); }}>{title}</button>)}
    </div>
    {pool === 'guarded' && <p className={styles.caption}>The treasury keeps a reserve of Seals. The counter closes when it reaches its limit.</p>}
    <form className={styles.bankForm} onSubmit={(event) => {
      event.preventDefault();
      if (ready) void (quote && quote.expiresAt > Date.now() ? exchange() : fetchQuote());
    }}>
      <div className={styles.coinTrays}>
        <div className={styles.coinTray} data-coin={from}>
          <label>
            <span>Pay <MarketCoinMark coin={from} /></span>
            <input aria-label="Amount" type="number" min={1} max={25} step={1} required value={input} disabled={busy || inProgress}
              onChange={(event) => { setInput(event.target.value); clearQuote(); }} />
          </label>
          <span>{coinName(from)}</span>
        </div>
        <button className={styles.flip} type="button" aria-label={`Swap direction, pay with ${coinName(to)}`} title="Reverse exchange"
          disabled={busy || inProgress} onClick={() => { setFrom(to); clearQuote(); }}>
          <span aria-hidden="true">⇄</span>
        </button>
        <div className={styles.coinTray} data-coin={to}>
          <span>Receive <MarketCoinMark coin={to} /></span>
          <output aria-label="Expected coins">{quote?.expected ?? '—'}</output>
          <span>{coinName(to)}</span>
        </div>
      </div>
      {quote && <section className={styles.bankQuote} aria-label="Bank quote">
        <dl>
          <div><dt>Minimum received</dt><dd>{quote.minimum} {to}</dd></div>
          <div><dt>Rate</dt><dd>{rate} {to}/{from}</dd></div>
          <div><dt>Fee</dt><dd>{quote.feeBps / 100}%</dd></div>
        </dl>
        <span className={styles.quoteTimer} data-expired={offerExpired}>{offerExpired ? 'Quote expired' : `Rate held for ${seconds}s`}</span>
      </section>}
      {!inProgress && (mode === 'testnet' && state && !state.wallet ? <button type="button" className={styles.primary}
        disabled={busy || !supported} onClick={() => void session.connect()}>Connect a Sepolia wallet</button>
        : <button type="submit" className={styles.primary} disabled={!ready}>
          {quote ? (offerExpired ? 'Refresh quote' : 'Exchange coins') : 'Get bank quote'}
        </button>)}
    </form>
    {!supported && state && <p className={styles.caption}>This testnet counter is closed until its pool is ready.</p>}
    {notice && <p className={styles.voice} role="status">{notice}</p>}
    {operation && <Settlement operation={operation} session={session} compact />}
  </div>;
}
