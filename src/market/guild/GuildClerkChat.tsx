import { useEffect, useRef, useState } from 'react';
import type { GuildSalePlan } from '../guildProtocol';
import { useExpiry } from '../marketControls';
import { Coin, Item, type GuildAction } from './guildUi';
import common from './guild.module.css';
import styles from './guildClerkChat.module.css';

const marketPriceRequest = "Sell what's in my shop at market price.";
const requestLimit = 320;
const visibleTurns = 3;

type Turn = { id: string; request: string; reply?: string };
type Props = { act: GuildAction; busy: boolean; canTrade: boolean };

export function GuildClerkChat({ act, busy, canTrade }: Props) {
  const [message, setMessage] = useState('');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [plan, setPlan] = useState<GuildSalePlan>();
  const lastRequest = useRef(marketPriceRequest);
  const transcript = useRef<HTMLOListElement>(null);
  const seconds = useExpiry(plan?.expiresAt);
  const expired = plan?.status === 'review' && seconds === 0;
  const reviewing = plan?.status === 'review';

  useEffect(() => {
    const list = transcript.current;
    if (list) list.scrollTop = list.scrollHeight;
  }, [turns]);

  function reply(id: string, answer?: string) {
    setTurns((current) => current.map((turn) => turn.id === id ? { ...turn, reply: answer } : turn));
  }

  async function ask(text: string) {
    const request = text.trim();
    if (!request || busy) return;
    const id = crypto.randomUUID();
    setMessage('');
    setTurns((current) => [...current.slice(1 - visibleTurns), { id, request }]);
    const result = await act({ type: 'propose-sale', id, message: request });
    if (!result) {
      setMessage((current) => current || request);
      setTurns((current) => current.filter((turn) => turn.id !== id));
      return;
    }
    setPlan(result.guildSalePlan);
    lastRequest.current = request;
    reply(id, result.guildSalePlan?.explanation ?? result.message);
  }

  async function post() {
    if (!plan || plan.status !== 'review' || !canTrade || busy || plan.expiresAt <= Date.now()) return;
    const response = await act({ type: 'post-sale-plan', id: plan.id });
    if (!response) return;
    if (response.guildSalePlan) setPlan(response.guildSalePlan);
    const answer = response.message ?? response.guildSalePlan?.explanation;
    if (answer) setTurns((current) => [...current.slice(1 - visibleTurns),
      { id: crypto.randomUUID(), request: 'Post the listings.', reply: answer }]);
  }

  return <section className={styles.conversation} aria-label="Clerk conversation">
    <div role="log" aria-label="Clerk replies">
      <ol ref={transcript} className={styles.transcript}>
        {!turns.length && <li data-speaker="clerk">Tell me what to sell and I’ll check the Guild board for a price.</li>}
        {turns.map(({ id, request, reply: answer }) => <TurnPair key={id} request={request} answer={answer} />)}
      </ol>
    </div>
    {plan && <SaleReview plan={plan} busy={busy} canPost={!busy && canTrade && !expired} expired={expired}
      onPost={() => void post()} refresh={() => void ask(lastRequest.current)} />}
    <form className={styles.composer} onSubmit={(event) => {
      event.preventDefault();
      void ask(message);
    }}>
      <label className={common.field}>Tell the clerk what to price
        <textarea rows={2} maxLength={requestLimit} value={message}
          placeholder="Sell what’s in my shop at market price."
          onChange={(event) => setMessage(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              void ask(message);
            }
          }} />
      </label>
      <div className={styles.actions}>
        {!reviewing && <button className={common.small} type="button" disabled={busy}
          onClick={() => void ask(marketPriceRequest)}>Price my stock</button>}
        <button className={common.primary} type="submit" disabled={busy || !message.trim()}>{busy ? 'One moment…' : 'Send'}</button>
      </div>
    </form>
  </section>;
}

function TurnPair({ request, answer }: { request: string; answer?: string }) {
  return <>
    <li data-speaker="player">{request}</li>
    {answer && <li data-speaker="clerk">{answer}</li>}
  </>;
}

function SaleReview({ plan, canPost, busy, expired, onPost, refresh }: {
  plan: GuildSalePlan; canPost: boolean; busy: boolean; expired: boolean; onPost: () => void; refresh: () => void;
}) {
  const posted = plan.status === 'posted';
  return <article className={styles.review} aria-label={posted ? 'Posted listings' : 'Review listings'}>
    <h3>{posted ? 'Listings posted' : 'Proposed listings'}</h3>
    <ul className={styles.lines}>{plan.lines.map((line) => {
      const count = line.basis.observations;
      const source = count === 1 ? {
        'active-ask': '1 active asking price', 'recent-sale': '1 recent sale', 'funded-bid': '1 funded buy bid',
      }[line.basis.kind] : {
        'active-ask': `${count} active asking prices`, 'recent-sale': `${count} recent sales`, 'funded-bid': `${count} funded buy bids`,
      }[line.basis.kind];
      return <li key={`${line.item}-${line.coin}`}>
        <div><Item item={line.item} /><span className={styles.units}>{line.quantity} units</span></div>
        <div><Coin coin={line.coin} amount={line.unitPrice} /><span className={styles.units}>per unit</span></div>
        <small>{source}</small>
      </li>;
    })}</ul>
    {!posted && <div className={common.row}>
      {expired ? <p className={common.note}>These prices expired.</p>
        : <button type="button" className={common.primary} disabled={!canPost} onClick={onPost}>
          {plan.lines.length === 1 ? 'Post listing' : 'Post listings'}
        </button>}
      <button type="button" className={common.small} disabled={busy} onClick={refresh}>Check prices again</button>
    </div>}
  </article>;
}
