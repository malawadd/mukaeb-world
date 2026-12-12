import { useState } from 'react';
import { marketSpecialists, type SpecialistId } from '../marketSpecialists';
import { marketDialogueLimits, type MarketDialogueTurn } from '../protocol';
import type { MarketSession } from '../useMarketSession';
import { GuildOrders } from './GuildOrders';
import { type GuildAction, type MarkWaypoint } from './guildUi';
import common from './guild.module.css';

export function SpecialistCounter({ id, session, mark }: { id: SpecialistId; session: MarketSession; mark: MarkWaypoint }) {
  const guild = session.state?.guild;
  const shop = guild?.shops.find((entry) => entry.id === id);
  if (!guild || !shop) return <p>Opening the specialist’s book…</p>;
  const live = session.mode === 'testnet';
  const act: GuildAction = async (action) => {
    const result = await session.action({ type: 'guild', action });
    if (result?.settlement?.status === 'ready' && result.settlement.transactions?.length) return session.settle(result.settlement);
    return result;
  };
  return <div className={common.stack}>
    <p className={common.note}>{shop.agent} · {marketSpecialists[id].role}</p>
    <SpecialistConversation key={`${session.mode}-${id}-${session.state?.wallet ?? ''}`} id={id} session={session} />
    {live && !shop.vault && <p className={common.note}>This counter opens for Sepolia trade once its Guild vault is registered.</p>}
    {live && !session.state?.wallet && <button type="button" disabled={session.busy} onClick={session.connect}>Connect wallet</button>}
    <GuildOrders guild={guild} shop={shop} mark={mark} act={act} busy={session.busy}
      canTrade={!live || Boolean(guild.live && shop.vault && session.state?.wallet)} />
  </div>;
}

function SpecialistConversation({ id, session }: { id: SpecialistId; session: MarketSession }) {
  const [draft, setDraft] = useState('');
  const [history, setHistory] = useState<MarketDialogueTurn[]>([]);
  const name = marketSpecialists[id].agent;
  async function ask(question: string) {
    const message = question.trim();
    if (!message || session.busy) return;
    const context = history.map((turn) => ({ ...turn, text: turn.text.slice(0, marketDialogueLimits.text) }));
    const reply = await session.action({ type: 'talk', station: id, message, history: context });
    if (!reply?.message) return;
    const exchange: MarketDialogueTurn[] = [{ speaker: 'player', text: message }, { speaker: 'merchant', text: reply.message }];
    setHistory((previous) => [...previous, ...exchange].slice(-marketDialogueLimits.history));
    setDraft((current) => current.trim() === message ? '' : current);
  }
  return <details className={common.details}>
    <summary>Talk to {name}</summary>
    <div className={common.stack}>
      <div className={common.row}>
        <button type="button" className={common.small} disabled={session.busy} onClick={() => void ask('What do you have in stock?')}>Shelf stock</button>
        <button type="button" className={common.small} disabled={session.busy} onClick={() => void ask('What are you buying?')}>What are you buying?</button>
      </div>
      <div aria-live="polite" aria-label={`Conversation with ${name}`}>
        {history.map((turn, index) => <p key={index} className={common.note}>
          <strong>{turn.speaker === 'merchant' ? name : 'You'}</strong> · {turn.text}
        </p>)}
      </div>
      <form className={common.stack} onSubmit={(event) => { event.preventDefault(); void ask(draft); }}>
        <label className={common.field}>Ask {name}
          <input value={draft} maxLength={marketDialogueLimits.text} onChange={(event) => setDraft(event.target.value)} />
        </label>
        <button type="submit" className={common.small} disabled={session.busy || !draft.trim()}>Ask</button>
      </form>
    </div>
  </details>;
}
