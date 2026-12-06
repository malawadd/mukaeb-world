import { useState } from 'react';
import { Facts, coinName, itemName, Settlement, trimAddress, useExpiry } from './marketControls';
import { marketDefinition, type MarketItem, type MarketOffer, type MarketSeller, type MarketSettlement } from './protocol';
import type { MarketSession } from './useMarketSession';
import styles from './market.module.css';

type CounterProps = { station: MarketSeller; session: MarketSession; speak: (line: string) => void };

const greetings: Record<MarketSeller, string> = {
  glasswind: '“The last dust storm clogged every filter on the east road. The next crate hasn’t come in.”',
  windscar: '“Salt from our ridge. Put a crate on your cart and the Ash Road will know where you came from.”',
  stall: '“There’s space under this awning. A merchant could do well here.”',
};

function StallOwner({ session }: { session: MarketSession }) {
  const { state, busy } = session;
  const [item, setItem] = useState<MarketItem>(state?.stall?.item ?? 'salt-crate');
  const [price, setPrice] = useState(String(state?.stall?.price ?? 6));
  if (!state?.stall?.mine) return null;
  const repricing = state.stall.item === item;
  return <div className={styles.owner}>
    <Facts items={[
      ['Clerk', state.stall.clerk ? 'Assigned' : 'Unassigned'],
      ['On the shelf', state.stall.item ? `${itemName(state.stall.item)} · ${state.stall.price} GLASS` : 'Empty'],
    ]} />
    {!state.stall.clerk && <button type="button" disabled={busy} onClick={() => void session.action({ type: 'assign-clerk' })}>Assign agent clerk</button>}
    <form className={styles.ownerForm} onSubmit={(event) => {
      event.preventDefault();
      void session.action({ type: 'list-item', item, price: Number(price) });
    }}>
      <label>Item to list <select value={item} onChange={(event) => setItem(event.target.value as MarketItem)} disabled={busy}>
        {(['salt-crate', 'storm-filter'] as const).map((key) => <option key={key} value={key}>{itemName(key)} ({state.bag[key]})</option>)}
      </select></label>
      <label>Price in GLASS <input type="number" value={price} min={1} max={100} step={1} required disabled={busy}
        onChange={(event) => setPrice(event.target.value)} /></label>
      <button type="submit" className={styles.primary} disabled={busy || !repricing && !state.bag[item]}>
        {repricing ? 'Update asking price' : 'Put on the shelf'}
      </button>
    </form>
  </div>;
}

export function MerchantCounter({ station, session, speak }: CounterProps) {
  const [message, setMessage] = useState('');
  const [response, setResponse] = useState('');
  const [offer, setOffer] = useState<MarketOffer>();
  const [trade, setTrade] = useState<MarketSettlement>();
  const [restock, setRestock] = useState<MarketSettlement>();
  const { mode, state, busy } = session;
  const seconds = useExpiry(offer?.expiresAt);
  const seller = station === 'stall' ? state?.stall?.item : station === 'glasswind' ? 'storm-filter' : 'salt-crate';
  const goods = seller ? marketDefinition.goods[seller] : undefined;
  const stock = seller && state ? (station === 'stall' ? 1 : state.stock[seller]) : 0;
  const worker = state?.operations.find(({ id }) => id === restock?.id) ?? restock
    ?? (station === 'glasswind' ? state?.operations.find(({ kind }) => kind === 'restock') : undefined);
  const operation = state?.operations.find(({ id }) => id === trade?.id) ?? trade;
  const signed = mode === 'fixture' || !!state?.wallet;
  const checkoutAvailable = signed && (mode === 'fixture' || !!state?.live.checkout);

  const say = (line?: string) => { if (line) { setResponse(line); speak(line); } };

  async function talk() {
    if (!message.trim()) return;
    const result = await session.action({ type: 'talk', station, message: message.trim() });
    say(result?.message);
    if (result) setMessage('');
  }

  async function procure() {
    const result = await session.action({ type: 'restock', id: crypto.randomUUID() });
    say(result?.message ?? result?.settlement?.message);
    if (result?.settlement) setRestock(result.settlement);
  }

  async function requestOffer() {
    const result = await session.action({ type: 'offer', station });
    say(result?.message);
    if (result) setOffer(result.offer);
  }

  async function buy() {
    if (!offer) return;
    const result = await session.action({ type: 'buy', offerId: offer.id });
    say(result?.message);
    if (result?.settlement) setTrade(result.settlement);
    if (result) setOffer(undefined);
  }

  return <>
    <p className={styles.narrative}>{station === 'glasswind' && stock > 0
      ? '“The freight crew brought fresh filters. These will stand up to the dust on the east road.”'
      : greetings[station]}</p>
    {goods && seller && <Facts items={[
      ['Ware', itemName(seller)], ['On hand', stock], ['Currency', coinName(station === 'stall' ? 'GLASS' : goods.coin)],
    ]} />}
    <form className={styles.inputLine} onSubmit={(event) => { event.preventDefault(); void talk(); }}>
      <label>Talk to the merchant <input type="text" maxLength={180} value={message} onChange={(event) => setMessage(event.target.value)}
        placeholder={station === 'glasswind' ? 'Do you have a storm filter?' : 'What are you selling?'} /></label>
      <button type="submit" disabled={busy || !message.trim()}>Ask</button>
    </form>
    {station === 'stall' && !state?.stall && <button type="button" className={styles.primary} disabled={!signed || busy}
      onClick={() => void session.action({ type: 'claim-stall' }).then((result) => say(result?.message))}>Claim this stall</button>}
    {station === 'stall' && <StallOwner session={session} />}
    <div className={styles.buttons}>
      {station === 'glasswind' && <button type="button" disabled={busy || (mode === 'testnet' && (!signed || !state?.live.worker))
        || worker?.status === 'pending'} onClick={() => void procure()}>Ask worker to restock</button>}
      {goods && !(station === 'stall' && state?.stall?.mine) && <button type="button" disabled={busy || !checkoutAvailable}
        onClick={() => void requestOffer()}>Ask for an offer</button>}
    </div>
    {response && <p className={styles.notice} role="status">{response}</p>}
    {worker && <Settlement operation={worker} session={session} />}
    {offer && <section className={styles.quote} aria-label="Merchant offer">
      <Facts items={[
        ['Offered', itemName(offer.item)], ['Price', `${offer.price} ${offer.coin}`],
        ['Seller', trimAddress(offer.seller)], ['Offer expires', seconds ? `${seconds}s` : 'Expired'],
      ]} />
      <button type="button" className={styles.primary} disabled={busy || !seconds || !checkoutAvailable} onClick={() => void buy()}>Accept offer</button>
    </section>}
    {operation && <Settlement operation={operation} session={session} />}
  </>;
}
