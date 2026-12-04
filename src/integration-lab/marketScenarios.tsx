import { useEffect, useState } from 'react';
import { isReady, latest } from './operationView';
import { Choices, Facts, type ScenarioProps } from './scenarioControls';
import styles from './lab.module.css';

export function EchoCartographer({ mode, history, start, busy, available }: ScenarioProps) {
  const [seal, setSeal] = useState<'storm' | 'supply'>('supply');
  const result = latest(history, 'resolve');

  return <>
    <p>The south road vanished in the dust. Find a contact who maps storms to reveal another route.</p>
    <Choices name="Contact seals" value={seal} onChange={setSeal} options={[
      { value: 'supply', label: 'Crate seal' }, { value: 'storm', label: 'Cloud seal' },
    ]} />
    <button className={styles.primary} type="button" disabled={busy || !available} onClick={() => start('ens', mode, 'resolve', { seal })}>Find contact</button>
    {isReady(result) && <Facts values={[
      ['Resolved name', String(result?.data?.name ?? 'None')], ['Declared capability', String(result?.data?.capability ?? 'Unknown')],
      ['Declared endpoint', String(result?.data?.endpoint ?? 'No endpoint in this record')],
    ]} />}
    {result?.data?.matched === true && <p className={styles.reward}>Route note unlocked. Cross the flats while the wind is still.</p>}
  </>;
}

export function DustlineQuartermaster({ mode, history, start, busy, available }: ScenarioProps) {
  const [budget, setBudget] = useState(16);
  const [cost, setCost] = useState(5);
  const result = latest(history, 'assess');
  const previous = latest(history, 'settle');
  const matches = result?.action === 'assess' && result.input.budget === budget && result.input.cost === cost;
  const choice = result?.data?.choice;
  const canSettle = result?.status === 'ready' && matches && choice !== 'defer' && !(previous?.action === 'settle'
    && previous.input.assessmentId === result.id && previous.status === 'confirmed');

  return <>
    <p>The caravan needs a storm survey. Set its budget and supply price, then decide whether to hire the surveyor.</p>
    <Choices name="Survey budget" value={budget} onChange={setBudget} options={[4, 8, 16].map((value) => ({ value, label: String(value) }))} />
    <Choices name="Supply cost" value={cost} onChange={setCost} options={[5, 12, 24].map((value) => ({ value, label: String(value) }))} />
    <div className={styles.options}>
      <button type="button" className={styles.primary} disabled={busy || !available} onClick={() => start('hedera', mode, 'assess', { budget, cost })}>Assess survey</button>
      <button type="button" disabled={busy || !available || !canSettle} onClick={() => result && start('hedera', mode, 'settle', { assessmentId: result.id })}>Buy survey</button>
    </div>
    {result?.data && matches && <Facts values={[
      ['Decision', choice === 'full' ? 'Full scan' : choice === 'cheap' ? 'Short scan' : 'Defer'],
      ['Income', `${result.data.income ?? 0} lab credits`], ['Expense', `${result.data.expense ?? 0} lab credits`], ['Margin', `${result.data.margin ?? 0} lab credits`],
    ]} />}
    {result?.data && matches && typeof result.data.explanation === 'string' && <p className={styles.context}>{result.data.explanation}</p>}
  </>;
}

export function SaltTileBroker({ mode, history, start, busy, available }: ScenarioProps) {
  const [offer, setOffer] = useState(3);
  const [now, setNow] = useState(Date.now);
  const quote = latest(history, 'quote');
  const previous = latest(history, 'swap');
  const matches = quote?.action === 'quote' && quote.input.offer === offer;
  const expires = Number(quote?.data?.expiresAt ?? 0);
  const elapsed = expires > 0 && now >= expires;
  const canSwap = quote?.status === 'ready' && matches && !elapsed && Number(quote.data?.minimum) >= 2 && !(previous?.action === 'swap'
    && previous.input.quoteId === quote.id && previous.status === 'confirmed');

  useEffect(() => {
    if (!expires) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [expires]);

  return <>
    <p>Two sun tiles will finish the mosaic. Change the number of salt tiles you offer and compare the quote.</p>
    <Choices name="Salt tiles to offer" value={offer} onChange={setOffer} options={[2, 3, 5, 8].map((value) => ({ value, label: String(value) }))} />
    <div className={styles.options}>
      <button type="button" className={styles.primary} disabled={busy || !available} onClick={() => start('uniswap', mode, 'quote', { offer })}>{quote && matches ? 'Refresh quote' : 'Get quote'}</button>
      <button type="button" disabled={busy || !available || !canSwap} onClick={() => quote && start('uniswap', mode, 'swap', { quoteId: quote.id })}>Trade tiles</button>
    </div>
    {quote?.data && matches && <Facts values={[
      ['Expected', quote.data.output], ['Minimum', quote.data.minimum],
      ['Quote', elapsed ? 'Expired' : `${Math.max(0, Math.ceil((expires - now) / 1000))} seconds left`],
    ]} />}
  </>;
}
