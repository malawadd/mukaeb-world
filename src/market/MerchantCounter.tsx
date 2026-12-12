import { useEffect, useRef, useState } from 'react';
import { CounterCard, CounterPlate, CounterWorkbench } from './CounterWorkbench';
import { coinName, itemName, MarketCoinMark, MarketItemArt, Settlement, trimAddress, useActiveSettlement, useExpiry } from './marketControls';
import { MarketIcon } from './marketHudIcons';
import {
  counterPrice, marketDefinition, marketDialogueLimits, type MarketCoin, type MarketDialogueTurn, type MarketItem, type MarketOffer,
  type MarketResponse, type MarketSeller, type MarketSettlement,
} from './protocol';
import type { MarketSession } from './useMarketSession';
import styles from './counter.module.css';
import work from './counterWorkbench.module.css';

type CounterProps = { station: MarketSeller; session: MarketSession; speak: (line: string) => void; markGuild?: () => void };
type ConversationLine = MarketDialogueTurn & Pick<MarketResponse, 'dialogueSource'>;
const { history: historyLimit, text: questionLimit } = marketDialogueLimits;

const stories = {
  glasswind: 'The storm emptied my shelf. Ask the quartermaster to bring in a crate.',
  windscar: 'Fresh salt from the ridge. It’ll keep the caravan’s supplies through the dust.',
  stall: 'Choose a court at the Guild registrar. The market opens new wards as pitches fill.',
} as const;

function Shelf({ item, quantity, price, coin, clerkAway }: {
  item: MarketItem; quantity: number; price: number; coin: MarketCoin; clerkAway?: boolean;
}) {
  return <CounterPlate title={itemName(item)} art={<MarketItemArt item={item} />} subdued={!quantity}
    status={clerkAway ? 'Clerk away' : quantity ? `${quantity} on the shelf` : 'Sold out'}>
    <span className={styles.price}><MarketCoinMark coin={coin} />{price} {coinName(coin)}</span>
  </CounterPlate>;
}

function StallOwner({ session, reply, markGuild }: { session: MarketSession; reply: (line?: string) => void; markGuild?: () => void }) {
  const { state, busy } = session;
  const [item, setItem] = useState<MarketItem>(state?.stall?.item ?? 'salt-crate');
  const [price, setPrice] = useState(String(state?.stall?.price ?? 6));
  if (!state?.stall?.mine) return null;
  const repricing = state.stall.item === item;
  const readyToList = repricing || state.bag[item] > 0;
  const payroll = state.guild?.own?.payroll;
  const shift = payroll?.last;
  const paid = Boolean(shift && shift.endsAt > Date.now() && !payroll?.paused);

  return <section className={styles.stallOwner} aria-label="Your stall">
    <div className={styles.stallLine}>
      <span>{state.stall.clerk ? 'Clerk on duty' : 'Clerk needed'}</span>
      {state.stall.item && <b>{itemName(state.stall.item)} · {state.stall.price} GLASS</b>}
    </div>
    {!paid ? <div>
      <p className={styles.caption}>Pay for a clerk shift at the Guild. The registrar keeps your existing license.</p>
      {markGuild && <button type="button" onClick={markGuild}>Mark Guild registrar</button>}</div>
      : !state.stall.clerk
      ? <button className={styles.primary} type="button" disabled={busy}
        onClick={() => void session.action({ type: 'assign-clerk' }).then((result) => reply(result?.message))}>Assign agent clerk</button>
      : <form className={styles.stallForm} onSubmit={(event) => {
        event.preventDefault();
        void session.action({ type: 'list-item', item, price: Number(price) }).then((result) => reply(result?.message));
      }}>
        <fieldset className={styles.stockPicker}>
          <legend>Choose what to sell</legend>
          {(['salt-crate', 'storm-filter'] as const).map((key) => <button key={key} type="button"
            aria-pressed={item === key} disabled={busy || (!state.bag[key] && state.stall?.item !== key)}
            onClick={() => setItem(key)}>
            <MarketItemArt item={key} /><span>{itemName(key)} <small>×{state.bag[key]}</small></span>
          </button>)}
        </fieldset>
        <label className={styles.stallPrice}><MarketCoinMark coin="GLASS" /><span>Price in GLASS</span>
          <input type="number" value={price} min={1} max={100} step={1} required disabled={busy}
            onChange={(event) => setPrice(event.target.value)} />
        </label>
        <button type="submit" className={styles.primary} disabled={busy || !readyToList}>
          {repricing ? 'Update asking price' : 'Put on the shelf'}
        </button>
        {!readyToList && <small className={styles.caption}>Bring something in your bag to sell.</small>}
      </form>}
  </section>;
}

export function MerchantCounter({ station, session, speak, markGuild }: CounterProps) {
  const [message, setMessage] = useState('');
  const [notice, setNotice] = useState('');
  const [chat, setChat] = useState(false);
  const [conversation, setConversation] = useState<ConversationLine[]>([]);
  const transcript = useRef<HTMLOListElement>(null);
  const [offer, setOffer] = useState<MarketOffer>();
  const [trade, setTrade] = useState<MarketSettlement>();
  const [restock, setRestock] = useState<MarketSettlement>();
  const { mode, state, busy } = session;
  const seconds = useExpiry(offer?.expiresAt);
  const stall = station === 'stall' ? state?.stall : null;
  const item = station === 'stall' ? stall?.item : station === 'glasswind' ? 'storm-filter' : 'salt-crate';
  const goods = item ? marketDefinition.goods[item] : undefined;
  const stock = item && state ? (stall ? 1 : state.stock[item]) : 0;
  const worker = state?.operations.find(({ id }) => id === restock?.id) ?? restock
    ?? (station === 'glasswind' ? state?.operations.find(({ kind }) => kind === 'restock') : undefined);
  const operation = state?.operations.find(({ id }) => id === trade?.id) ?? trade;
  const signed = mode === 'fixture' || Boolean(state?.wallet);
  const ready = Boolean(state && !busy);
  const checkoutAvailable = signed && (mode === 'fixture' || Boolean(state?.live.checkout));
  const moved = station === 'stall' && state?.guild?.shops.find((shop) => shop.id === 'legacy-stall')?.pitch;
  const canOrder = stock > 0 && !moved && !stall?.mine && (!stall || stall.clerk);
  const canRestock = station === 'glasswind' && stock === 0 && worker?.status !== 'pending';
  const showDirections = station === 'stall' && (!stall || Boolean(moved));
  const restartBlocked = mode === 'testnet' && !state?.live.worker;
  const settlementPending = useActiveSettlement(operation);

  function say(line?: string) {
    if (!line) return;
    setNotice(line);
    speak(line);
  }

  async function talk() {
    const question = message.trim();
    if (!question) return;
    const history = conversation.map(({ speaker, text }) => ({ speaker, text: text.slice(0, questionLimit).trim() }));
    const result = await session.action({ type: 'talk', station, message: question, ...(history.length ? { history } : {}) });
    if (!result?.message) return;
    const answer = result.message;
    const exchange: ConversationLine[] = [
      { speaker: 'player', text: question },
      { speaker: 'merchant', text: answer, dialogueSource: result.dialogueSource },
    ];
    setConversation((previous) => [...previous, ...exchange].slice(-historyLimit));
    setNotice('');
    setMessage((draft) => draft.trim() === question ? '' : draft);
    speak(answer);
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

  const greeting = moved ? 'This shop is registered with the Guild. Find it at its pitch in the court.'
    : stall?.mine ? 'Set out a good and give your clerk an asking price.'
    : stall?.clerk && !item ? 'Come back when I’ve something on the shelf.'
    : stall && !stall.clerk ? 'The keeper hasn’t sent a clerk yet.'
    : stall?.clerk ? 'The keeper set this aside for passing caravans.'
    : station === 'glasswind' && stock > 0 ? 'Fresh filters from the freight rack. Take one before the wind picks up.'
    : stories[station];
  useEffect(() => { if (!notice && !conversation.length) speak(greeting); }, [greeting, notice, conversation.length, speak]);
  useEffect(() => {
    const log = transcript.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [chat, conversation]);

  const title = showDirections ? 'From the Guild' : canRestock ? 'Restock request' : stall?.mine ? 'Your counter' : 'Shop counter';
  return <CounterWorkbench station={station}>
    {item && goods && !moved
      ? <Shelf item={item} quantity={stock} price={stall?.price ?? counterPrice(state, item)} coin={stall ? 'GLASS' : goods.coin}
        clerkAway={Boolean(stall && !stall.clerk)} />
      : <CounterPlate title={showDirections ? 'Guild stall licenses' : 'Trading shelf'} art={<MarketIcon name={showDirections ? 'guild' : 'stall'} />}
        status={showDirections ? 'Guild Hall' : stall?.clerk ? 'Clerk on duty' : 'Shelf empty'} />}
    <div className={work.side}>
      <CounterCard title={title} icon={showDirections ? 'register' : canRestock ? 'rack' : 'stall'}>
        {(notice || !conversation.length) && <p className={`${styles.voice} ${work.voice}`} role={notice ? 'status' : undefined}>
          {notice || greeting}
        </p>}
        {stall?.mine && !moved && <StallOwner session={session} reply={say} markGuild={markGuild} />}
        {offer && <section className={`${styles.offer} ${work.offer}`} aria-label="Merchant offer">
          <div>
            <b><MarketCoinMark coin={offer.coin} />{offer.price} {offer.coin}</b>
            <small>{seconds ? `Held for you · ${seconds}s` : 'Offer expired'}</small>
          </div>
          <button type="button" className={styles.primary} disabled={!ready || !checkoutAvailable}
            onClick={() => void (offer.expiresAt > Date.now() ? buy() : requestOffer())}>{seconds ? 'Accept offer' : 'Get a fresh offer'}</button>
          {mode === 'testnet' && <details className={styles.details}><summary>Seller</summary><p title={offer.seller}>{trimAddress(offer.seller)}</p></details>}
        </section>}
        {showDirections && <button type="button" className={styles.primary} onClick={markGuild}>Mark the Guild Registrar</button>}
        {signed && !offer && !settlementPending && canRestock && <button type="button" className={styles.primary}
          disabled={!ready || restartBlocked} onClick={() => void procure()}>Ask worker to restock</button>}
        {signed && !offer && !settlementPending && canOrder && <button type="button" className={styles.primary}
          disabled={!ready || !checkoutAvailable} onClick={() => void requestOffer()}>Ask for an offer</button>}
        {mode === 'testnet' && state && !signed && (canOrder || canRestock) && <button type="button" className={styles.primary} disabled={busy}
          onClick={() => void session.connect()}>Connect a Sepolia wallet</button>}
        {mode === 'testnet' && state && signed && (
          canRestock && restartBlocked || canOrder && !checkoutAvailable
        ) && <p className={styles.caption}>{canRestock ? 'The testnet worker is off duty.' : 'Testnet checkout is closed.'}</p>}
        {worker && <Settlement operation={worker} session={session} compact />}
        {operation && <Settlement operation={operation} session={session} compact />}
      </CounterCard>
      <CounterCard title="Conversation" icon="directory">
        <div className={work.conversation}>
          <button type="button" className={work.askToggle} aria-expanded={chat} onClick={() => setChat((open) => !open)}>
            {chat ? 'Hide conversation' : 'Ask the merchant'}
          </button>
          {chat && <form className={`${styles.chat} ${work.chat}`} onSubmit={(event) => { event.preventDefault(); if (ready) void talk(); }}>
            {!!conversation.length && <ol ref={transcript} className={styles.transcript} aria-label="Merchant conversation" tabIndex={0}>
              {conversation.map(({ speaker, text, dialogueSource }, index) => <li key={index} data-speaker={speaker}>
                <p role={!notice && index === conversation.length - 1 ? 'status' : undefined}
                  title={dialogueSource ? (dialogueSource === 'ai' ? 'AI reply' : 'Authored reply') : undefined}>
                  <strong>{speaker === 'player' ? 'You' : 'Merchant'}</strong>{' '}{text}
                </p>
              </li>)}
            </ol>}
            <label>Talk to the merchant <input type="text" maxLength={questionLimit} value={message}
              onChange={(event) => setMessage(event.target.value)}
              placeholder={station === 'glasswind' ? 'Ask about filters' : 'Ask about stock'} autoFocus /></label>
            <button type="submit" disabled={!ready || !message.trim()}>Ask</button>
          </form>}
        </div>
      </CounterCard>
    </div>
  </CounterWorkbench>;
}
