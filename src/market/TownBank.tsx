import { useState } from 'react';
import { coinName, Facts, Settlement, useExpiry } from './marketControls';
import type { MarketCoin, MarketPool, MarketQuote, MarketSettlement } from './protocol';
import type { MarketSession } from './useMarketSession';
import styles from './market.module.css';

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
  const supported = mode === 'fixture' || !!state?.live.pools.includes(pool);
  const available = supported && !!state && (mode === 'fixture' || !!state.wallet);
  const to = from === 'WIND' ? 'GLASS' : 'WIND';
  const operation = state?.operations.find(({ id }) => id === settlement?.id) ?? settlement;

  function clearOffer() {
    setQuote(undefined);
    setNotice('');
  }

  async function fetchQuote() {
    const result = await session.action({ type: 'quote', pool, from, amount });
    if (!result) return;
    setQuote(result.quote);
    if (result.message) { setNotice(result.message); speak(result.message); }
  }

  async function exchange() {
    if (!quote) return;
    const result = await session.action({ type: 'exchange', quoteId: quote.id });
    if (!result) return;
    setSettlement(result.settlement);
    setQuote(undefined);
    if (result.message) { setNotice(result.message); speak(result.message); }
  }

  const rate = quote ? (Number(quote.expected) / quote.amount).toLocaleString(undefined, { maximumFractionDigits: 6 }) : '';

  return <>
    <p className={styles.narrative}>“Marks for Windscar. Seals for Glasswind.”</p>
    <fieldset className={styles.fieldset}>
      <legend>Exchange counter</legend>
      <div className={styles.buttons}>
        {pools.map(({ id, title }) => <button key={id} type="button" aria-pressed={pool === id} disabled={busy}
          onClick={() => { setPool(id); clearOffer(); }}>{title}</button>)}
      </div>
    </fieldset>
    <p className={styles.hint}>{pool === 'guarded'
      ? 'The treasury counter limits how many seals can leave its reserve.'
      : 'The open counter quotes from its own pool of local coins.'}</p>
    <fieldset className={styles.fieldset}>
      <legend>Pay with</legend>
      <div className={styles.buttons}>
        {(['WIND', 'GLASS'] as const).map((coin) => <button key={coin} type="button" aria-pressed={from === coin} disabled={busy}
          onClick={() => { setFrom(coin); clearOffer(); }}>{coinName(coin)}</button>)}
      </div>
    </fieldset>
    <form className={styles.inputLine} onSubmit={(event) => { event.preventDefault(); void fetchQuote(); }}>
      <label>Amount <input type="number" min={1} max={25} step={1} required value={input} disabled={busy}
        onChange={(event) => { setInput(event.target.value); clearOffer(); }} /></label>
      <button type="submit" disabled={!available || busy || !Number.isSafeInteger(amount) || amount < 1 || amount > 25}>Get bank quote</button>
    </form>
    {!supported && <p className={styles.hint}>This testnet counter awaits its pool deployment.</p>}
    {supported && mode === 'testnet' && !state?.wallet && <p className={styles.hint}>Connect a Sepolia wallet to exchange.</p>}
    {notice && <p className={styles.notice} role="status">{notice}</p>}
    {quote && <section className={styles.quote} aria-label="Bank quote">
      <Facts items={[
        ['You pay', `${quote.amount} ${quote.from}`], ['You receive', `${quote.expected} ${quote.to}`],
        ['Minimum received', `${quote.minimum} ${quote.to}`], ['Rate', `${rate} ${to}/${from}`],
        ['Pool fee', `${quote.feeBps / 100}%`], ['Quote expires', seconds ? `${seconds}s` : 'Expired'],
      ]} />
      <button className={styles.primary} type="button" disabled={!seconds || busy} onClick={() => void exchange()}>Exchange coins</button>
    </section>}
    {operation && <Settlement operation={operation} session={session} />}
  </>;
}
