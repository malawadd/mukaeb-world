import { useState } from 'react';
import { coinName, MarketCoinMark, Settlement, useActiveSettlement, useExpiry } from './marketControls';
import { MarketIcon } from './marketHudIcons';
import type { MarketCoin, MarketPool, MarketQuote, MarketSettlement } from './protocol';
import type { MarketSession } from './useMarketSession';
import styles from './counter.module.css';
import workspace from './guild/guildWorkspace.module.css';
import bank from './townBank.module.css';

const pools = [
  { id: 'standard', title: 'Open exchange', icon: 'bank' },
  { id: 'guarded', title: 'Treasury reserve', icon: 'glasswind' },
] as const;
const coins = ['WIND', 'GLASS'] as const;

function BankPurse({ balances }: { balances?: Record<MarketCoin, string> }) {
  return <div className={`${workspace.cashSummary} ${bank.purse}`} aria-label="Purse balances at the bank" role="group">
    {coins.map((coin) => <section key={coin} className={bank.balance} data-coin={coin}>
      <MarketCoinMark coin={coin} className={bank.purseCoin} />
      <div><span>{coinName(coin)}</span><strong>{balances?.[coin] ?? '—'} <small>{coin}</small></strong></div>
    </section>)}
  </div>;
}

function BankQuote({ quote, seconds, rate }: { quote: MarketQuote; seconds: number; rate: string }) {
  const to = quote.to;
  return <section className={`${styles.bankQuote} ${bank.terms}`} aria-label="Bank quote">
    <dl>
      <div className={bank.minimum}><dt>Minimum received</dt><dd><MarketCoinMark coin={to} /> {quote.minimum} {to}</dd></div>
      <div className={bank.rate}><dt>Rate</dt><dd>{rate} {to}/{quote.from}</dd></div>
      <div><dt>Fee</dt><dd>{quote.feeBps / 100}%</dd></div>
    </dl>
    <span className={styles.quoteTimer} data-expired={!seconds}>{seconds ? `Rate held for ${seconds}s` : 'Quote expired'}</span>
  </section>;
}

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

  return <div className={`${styles.counter} ${workspace.workspace} ${bank.workbench}`} data-counter="bank">
    <BankPurse balances={state?.balances} />
    <div className={`${styles.switchboard} ${bank.lanes}`} role="group" aria-label="Exchange counter">
      {pools.map(({ id, title, icon }) => <button key={id} type="button" aria-pressed={pool === id} disabled={busy || inProgress}
        onClick={() => { setPool(id); clearQuote(); }}><MarketIcon name={icon} />{title}</button>)}
    </div>
    <form className={`${styles.bankForm} ${bank.exchangeGrid}`} onSubmit={(event) => {
      event.preventDefault();
      if (ready) void (quote && quote.expiresAt > Date.now() ? exchange() : fetchQuote());
    }}>
      <section className={`${workspace.workspaceCard} ${bank.swapCard}`} aria-label="Set the exchange amount">
        <header><MarketIcon name="coin" /><h3>Exchange currency</h3></header>
        <div className={`${styles.coinTrays} ${bank.coinTrays}`}>
          <div className={styles.coinTray} data-coin={from}>
            <label>
              <span>Pay <MarketCoinMark coin={from} /></span>
              <input aria-label="Amount" type="number" min={1} max={25} step={1} inputMode="numeric" required
                value={input} disabled={busy || inProgress} onChange={(event) => { setInput(event.target.value); clearQuote(); }} />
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
        {pool === 'guarded' && <p className={`${styles.caption} ${bank.reserveNotice}`}>
          This counter closes to protect Seal reserves.
        </p>}
        {!supported && state && <p className={styles.caption}>This testnet counter is closed until its pool is ready.</p>}
      </section>
      <section className={`${workspace.workspaceCard} ${bank.quoteCard}`} aria-label="Review and exchange">
        <header><MarketIcon name="register" /><h3>Exchange quote</h3></header>
        {quote ? <BankQuote quote={quote} seconds={seconds} rate={rate} />
          : !inProgress && <p className={styles.caption}>Get the current rate and the minimum you’ll receive.</p>}
        {!inProgress && (mode === 'testnet' && state && !state.wallet ? <button type="button" className={styles.primary}
          disabled={busy || !supported} onClick={() => void session.connect()}>Connect a Sepolia wallet</button>
          : <button type="submit" className={styles.primary} disabled={!ready}>
            {quote ? (offerExpired ? 'Refresh quote' : 'Exchange coins') : 'Get bank quote'}
          </button>)}
        {operation && <Settlement operation={operation} session={session} compact />}
      </section>
    </form>
    {notice && <p className={`${styles.voice} ${bank.notice}`} role="status">{notice}</p>}
  </div>;
}
