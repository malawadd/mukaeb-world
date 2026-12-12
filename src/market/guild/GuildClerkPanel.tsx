import { useState } from 'react';
import { guildCatalog, guildStrategies, type GuildClerkGoal, type GuildMandate } from '../guildProtocol';
import { useExpiry } from '../marketControls';
import { MarketIcon } from '../marketHudIcons';
import { GuildClerkChat } from './GuildClerkChat';
import { GuildPayroll } from './GuildPayroll';
import { GuildStrategyPicker, StrategyBrief } from './GuildStrategyPicker';
import { Coin, Item, Receipt, townCoins } from './guildUi';
import type { GuildWorkspaceProps } from './guildWorkspace';
import common from './guild.module.css';
import styles from './guildWorkspace.module.css';

const goalStatus = {
  draft: 'Ready to review', running: 'In progress', paused: 'Paused', complete: 'Completed', expired: 'Expired',
};

export function GuildClerkPanel(props: GuildWorkspaceProps & { openTreasury: () => void }) {
  const { guild, shop, act, busy, mode, canTrade } = props;
  const { mandate } = shop;
  const onDuty = useExpiry(shop.payroll?.last?.endsAt) > 0 && !shop.payroll?.paused && !shop.packed;
  const service = !onDuty ? 'Off duty' : mandate.paused && !shop.saleReviewAvailable ? 'Paused'
    : shop.clerkGoal?.status === 'running' ? 'Working on a goal'
      : shop.clerkGoal?.status === 'paused' ? 'Goal paused' : 'Waiting for a goal';
  return <div className={styles.clerkGrid}>
    <ClerkGoal {...props} onDuty={onDuty} />
    <div className={common.stack}>
    <GuildPayroll {...props} />
    <section className={styles.workspaceCard}>
      <header><MarketIcon name="stall" /><h3>{shop.agent}</h3></header>
      <div className={common.clerkStatus} data-paused={!onDuty || service === 'Paused'}>
        <span><i aria-hidden="true" />{service}</span>
        {(mandate.rules.length > 0 || Boolean(shop.authority?.items.length)) &&
          <button type="button" className={common.small} disabled={busy || !canTrade}
            onClick={() => void act({ type: 'mandate', id: crypto.randomUUID(), mandate: { ...mandate, paused: !mandate.paused } })}>
            {mandate.paused ? 'Resume trading mandate' : 'Pause trading mandate'}
          </button>}
      </div>
      <details className={common.details}>
        <summary>Price multiple stocked goods</summary>
        <GuildClerkChat act={act} busy={busy} canTrade={onDuty && canTrade && shop.saleReviewAvailable !== false} />
      </details>
      <details className={common.details}>
        <summary>Advanced clerk rules</summary>
        <Mandates mandate={mandate} act={act} busy={busy} canTrade={canTrade} onDuty={onDuty} />
      </details>
      <div className={common.freightQuote}>
        <button type="button" className={common.small} disabled={busy || !onDuty || !canTrade || mandate.paused}
          onClick={() => void act({ type: 'freight-quote', id: crypto.randomUUID() })}>Ask clerk for freight quote</button>
        <p className={common.note}>
          {mode === 'fixture' ? 'Practice freight estimate' : 'Guild budget · Base Sepolia · up to 0.01 test USDC per quote'}
        </p>
        {guild.freightQuote && <><p className={common.note}>{guild.freightQuote.estimate}</p>
          <Receipt receipt={guild.freightQuote.receipt} /></>}
      </div>
    </section>
    </div>
  </div>;
}

function ClerkGoal({ shop, act, busy, canTrade, openTreasury, onDuty }: GuildWorkspaceProps & { openTreasury: () => void; onDuty: boolean }) {
  const [instruction, setInstruction] = useState('');
  const [draft, setDraft] = useState<GuildClerkGoal>();
  const [reply, setReply] = useState('');
  const active = shop.clerkGoal;
  const goal = draft?.id !== active?.id && draft ? draft : active;
  const deadline = useExpiry(goal?.expiresAt);
  const isDraft = goal?.status === 'draft';
  const expired = deadline === 0 && isDraft;
  const single = goal?.kind === 'strategy' ? undefined : goal;
  const item = single ? guildCatalog[single.item].name : '';
  const match = shop.authority?.items.find((entry) => entry.item === single?.item && entry.coin === single.coin);
  const buy = goal?.kind === 'stock';
  const buyPermission = Boolean(shop.authority?.available && match && single && match.maxUnitPrice >= single.limit);
  const askRule = shop.mandate.rules.find((rule) => rule.side === 'ask' && rule.item === single?.item && rule.coin === single.coin);
  const sellPermission = (!shop.mandate.paused || shop.saleReviewAvailable) && (!askRule || single && single.limit >= askRule.price);
  const permission = goal?.kind === 'strategy' ? shop.authority?.available && goal.scope.some(({ item, coin }) =>
    shop.authority.items.some((entry) => entry.item === item && entry.coin === coin)) : buy ? buyPermission : sellPermission;
  const canStart = onDuty && canTrade && !busy && !expired && permission;
  async function ask(message: string) {
    const text = message.trim();
    if (!text || busy) return;
    setReply('');
    const result = await act({ type: 'propose-goal', id: crypto.randomUUID(), message: text });
    if (result?.guildGoal) {
      setDraft(result.guildGoal);
      setInstruction((current) => current.trim() === text ? '' : current);
    } else if (result?.message) { setDraft(undefined); setReply(result.message); }
  }

  return <section className={styles.workspaceCard} aria-label="Clerk goal">
    <header><MarketIcon name="target" /><h3>Clerk briefing</h3></header>
    <GuildStrategyPicker ask={ask} shop={shop} busy={busy || !canTrade} openTreasury={openTreasury}
      selected={goal?.kind === 'strategy' ? goal.strategy : undefined} />
    {reply && <p className={common.notice} role="status">{reply}</p>}
    {goal && <article className={styles.goalReview} aria-label={isDraft ? 'Review clerk goal' : 'Active clerk goal'}>
      <div className={styles.goalHeading}><strong>{goal.kind === 'strategy' ? guildStrategies[goal.strategy].label
        : buy ? 'Keep in stock' : 'Sell from stock'}</strong>
        <small>{expired ? 'Review expired' : goalStatus[goal.status]}</small></div>
      {goal.kind === 'strategy' ? <StrategyBrief goal={goal} /> : <>
      <b>{goal.quantity} × {item}</b>
      <div className={common.row}>
        <span>{buy ? 'Pay up to' : 'Ask at least'}</span><Coin coin={goal.coin} amount={goal.limit} /><span>each</span>
      </div>
      </>}
      {goal.reason && (isDraft ? !permission : goal.reason !== goal.log.at(-1)?.text) &&
        <p className={common.note}>{goal.reason}</p>}
      {!isDraft && <div className={styles.goalProgress}>
        <progress max={goal.quantity} value={Math.min(goal.quantity, goal.progress)} aria-label="Clerk goal progress" />
        <span>{goal.progress} / {goal.quantity}{goal.kind === 'strategy' && ' orders'}</span>
      </div>}
      {isDraft && !onDuty && <p className={common.note}>Hire or resume your clerk in Payroll to start.</p>}
      {isDraft && active?.status === 'running' && <p className={common.note}>Starting this goal replaces the current one. Open orders stay on the board.</p>}
      {isDraft && <div className={common.row}>
        <button type="button" className={common.primary} disabled={!canStart} onClick={() => {
          void act({ type: 'start-goal', id: goal.id }).then((result) => {
            if (result?.guildGoal && result.guildGoal.status !== 'draft') setDraft(undefined);
          });
        }}>Start goal</button>
        <button type="button" className={common.small} onClick={() => setDraft(undefined)}>Discard</button>
      </div>}
      {isDraft && buy && !buyPermission && <button type="button" className={styles.textButton} onClick={openTreasury}>
        Approve purchases of {item.toLowerCase()}
      </button>}
      {(goal.status === 'running' || goal.status === 'paused') && <button type="button" className={common.small}
        disabled={busy || !canTrade || goal.status === 'paused' && !onDuty}
        onClick={() => void act({
          type: goal.status === 'running' ? 'pause-goal' : 'resume-goal', id: crypto.randomUUID(), goalId: goal.id,
        })}>{goal.status === 'running' ? 'Pause goal' : 'Resume goal'}</button>}
      {goal.log.length > 0 && <ol className={styles.goalLog} aria-label="Recent clerk activity">
        {goal.log.slice(-4).reverse().map((event, index) => <li key={event.operationId ?? `${event.at}-${index}`}>
          <span>{event.text}</span><Receipt receipt={event.receipt} />
        </li>)}
      </ol>}
    </article>}
    <form className={common.stack} onSubmit={(event) => {
      event.preventDefault();
      void ask(instruction);
    }}>
      <label className={common.field}>Talk to your clerk
        <textarea rows={3} maxLength={320} value={instruction} placeholder="Why are you waiting? What should we restock?"
          onChange={(event) => setInstruction(event.target.value)} />
      </label>
      <div className={styles.clerkActions}>
        <button type="submit" className={common.primary} disabled={busy || !instruction.trim()}>Ask clerk</button>
        <button type="button" className={common.small} disabled={busy} onClick={() => void ask('What is your trading status?')}>Trading status</button>
        <button type="button" className={common.small} disabled={busy || !canTrade || !onDuty}
          onClick={() => void ask('Buy some stock with what we have')}>Suggest restock</button>
      </div>
    </form>
  </section>;
}

function mandateRules(mandate: GuildMandate) {
  return <ul className={common.ruleList}>{mandate.rules.map((rule, index) => (
    <li key={`${rule.item}-${rule.side}-${rule.coin}-${index}`}>
      <span>{rule.side === 'bid' ? 'Buy' : 'Sell'} up to {rule.quantity} · <Item item={rule.item} /></span>
      <Coin coin={rule.coin} amount={rule.price} />
    </li>
  ))}</ul>;
}

function Mandates({ mandate, act, busy, canTrade, onDuty }: Pick<GuildWorkspaceProps, 'act' | 'busy' | 'canTrade'>
  & { mandate: GuildMandate; onDuty: boolean }) {
  const [message, setMessage] = useState('');
  const [draft, setDraft] = useState<GuildMandate>();
  return <div className={common.advancedClerk}>
    <form className={common.stack} onSubmit={(event) => {
      event.preventDefault();
      if (message.trim()) void act({ type: 'draft', message: message.trim() }).then((result) => {
        if (result?.guildDraft) setDraft(result.guildDraft);
      });
    }}>
      <label className={common.field}>Give the clerk instructions
        <textarea rows={3} maxLength={300} required value={message} onChange={(event) => setMessage(event.target.value)}
          placeholder="Sell 3 rough hide at 4 GLASS each." />
      </label>
      <button type="submit" className={common.primary} disabled={busy || !message.trim()}>Draft mandate</button>
    </form>
    <details className={common.details}><summary>Clerk commands</summary>
      <p className={common.note}>Try “buy 10 copper ore at 2 GLASS”, “budget 20 GLASS”, or “resume”.</p>
    </details>
    {draft && <article className={common.order}>
      <h3>Review mandate</h3>
      {mandateRules(draft)}
      <div className={common.row}><span className={common.note}>Spending limits</span>
        {townCoins.map((coin) => <Coin key={coin} coin={coin} amount={draft.budget[coin]} />)}</div>
      <div className={common.row}>
        <button type="button" className={common.primary} disabled={busy || !canTrade} onClick={() => {
          void act({ type: 'mandate', id: crypto.randomUUID(), mandate: draft }).then((result) => {
            if (result && !result.settlement?.transactions?.length) setDraft(undefined);
          });
        }}>Approve mandate</button>
        <button type="button" className={common.small} onClick={() => setDraft(undefined)}>Discard</button>
      </div>
    </article>}
    {mandate.rules.length > 0 && <details className={common.details}>
      <summary>Current mandate</summary>{mandateRules(mandate)}
    </details>}
    <button type="button" className={common.primary} disabled={busy || !canTrade || !onDuty || mandate.paused || !mandate.rules.length}
      onClick={() => void act({ type: 'agent', id: crypto.randomUUID() })}>Send clerk to market</button>
  </div>;
}
