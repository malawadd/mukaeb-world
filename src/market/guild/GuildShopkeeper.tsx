import { useState } from 'react';
import type { GuildMandate, GuildOwnedShop, GuildSnapshot } from '../guildProtocol';
import type { MarketCoin, MarketMode } from '../protocol';
import { Coin, CoinPicker, Item, Receipt, guildItems, townCoins, type GuildAction } from './guildUi';
import styles from './guild.module.css';

type ShopkeeperProps = {
  guild: GuildSnapshot; shop: GuildOwnedShop; act: GuildAction; busy: boolean; mode: MarketMode; canTrade: boolean;
};
type View = 'Clerk' | 'Vault' | 'Stock';
const views: readonly View[] = ['Clerk', 'Vault', 'Stock'];

export function GuildShopkeeper(props: ShopkeeperProps) {
  const [view, setView] = useState<View>('Clerk');
  return <>
    <div className={styles.tabs} role="group" aria-label="Shop management">
      {views.map((value) => <button key={value} type="button" className={styles.tab}
        aria-pressed={value === view} onClick={() => setView(value)}>{value}</button>)}
    </div>
    {view === 'Clerk' ? <Clerk {...props} /> : view === 'Vault' ? <Vault {...props} /> : <Stock {...props} />}
  </>;
}

function mandateRules(mandate: GuildMandate) {
  return <ul className={styles.ruleList}>{mandate.rules.map((rule, index) => <li key={`${rule.item}-${rule.side}-${rule.coin}-${index}`}>
    <span>{rule.side === 'bid' ? 'Buy' : 'Sell'} up to {rule.quantity} · <Item item={rule.item} /></span>
    <Coin coin={rule.coin} amount={rule.price} />
  </li>)}</ul>;
}

function Clerk({ guild, shop, act, busy, mode, canTrade }: ShopkeeperProps) {
  const [message, setMessage] = useState('');
  const [draft, setDraft] = useState<GuildMandate>();
  const { mandate } = shop;
  const activeOrders = guild.orders.filter((order) => order.shopId === shop.id);
  return <div className={styles.stack}>
    <div className={styles.emblem} data-state={mandate.paused ? 'pending' : 'active'}>
      <div><span>{mandate.paused ? 'Paused' : 'On duty'}</span><strong>{shop.agent}</strong></div>
      <button type="button" className={styles.small} disabled={busy || !canTrade || !mandate.rules.length}
        onClick={() => void act({ type: 'mandate', id: crypto.randomUUID(), mandate: { ...mandate, paused: !mandate.paused } })}>
        {mandate.paused ? 'Resume' : 'Pause'}
      </button>
    </div>
    <form className={styles.stack} onSubmit={(event) => {
      event.preventDefault();
      if (message.trim()) void act({ type: 'draft', message: message.trim() }).then((result) => {
        if (result?.guildDraft) setDraft(result.guildDraft);
      });
    }}>
      <label className={styles.field}>Give the clerk instructions
        <textarea rows={3} maxLength={300} required value={message} onChange={(event) => setMessage(event.target.value)}
          placeholder="Sell 3 rough hide at 4 GLASS each." />
      </label>
      <button type="submit" className={styles.primary} disabled={busy || !message.trim()}>Draft mandate</button>
    </form>
    <details className={styles.details}><summary>Clerk commands</summary>
      <p className={styles.note}>Try “buy 10 copper ore at 2 GLASS”, “budget 20 GLASS”, or “resume”.</p>
    </details>
    {draft && <article className={styles.order}>
      <h3>Review mandate</h3>
      {mandateRules(draft)}
      <div className={styles.row}><span className={styles.note}>Spending limits</span>
        {townCoins.map((coin) => <Coin key={coin} coin={coin} amount={draft.budget[coin]} />)}</div>
      <div className={styles.row}>
        <button type="button" className={styles.primary} disabled={busy || !canTrade} onClick={() => {
          void act({ type: 'mandate', id: crypto.randomUUID(), mandate: draft }).then((result) => {
            if (result && !result.settlement?.transactions?.length) setDraft(undefined);
          });
        }}>Approve mandate</button>
        <button type="button" className={styles.small} onClick={() => setDraft(undefined)}>Discard</button>
      </div>
    </article>}
    {mandate.rules.length > 0 && <details className={styles.details}>
      <summary>Current mandate</summary>{mandateRules(mandate)}
    </details>}
    <button type="button" className={styles.primary} disabled={busy || !canTrade || mandate.paused || !mandate.rules.length}
      onClick={() => void act({ type: 'agent', id: crypto.randomUUID() })}>Send clerk to market</button>
    {activeOrders.length > 0 && <details className={styles.details}>
      <summary>My open orders · {activeOrders.length}</summary>
      <ul className={styles.ruleList}>{activeOrders.map((order) => <li key={order.id}>
        <span>{order.side === 'bid' ? 'Buy' : 'Sell'} {order.remaining} · <Item item={order.item} /></span>
        <button type="button" className={styles.small} disabled={busy || !canTrade}
          onClick={() => void act({ type: 'cancel', id: crypto.randomUUID(), orderId: order.id })}>Cancel</button>
      </li>)}</ul>
    </details>}
    <div className={styles.freightQuote}>
      <button type="button" className={styles.small} disabled={busy || mandate.paused}
        onClick={() => void act({ type: 'freight-quote', id: crypto.randomUUID() })}>Ask clerk for freight quote</button>
      <p className={styles.note}>
        {mode === 'fixture' ? 'Practice freight estimate' : 'Guild budget · Base Sepolia · up to 0.01 test USDC per quote'}
      </p>
      {guild.freightQuote && <><p className={styles.note}>{guild.freightQuote.estimate}</p>
        <Receipt receipt={guild.freightQuote.receipt} /></>}
    </div>
  </div>;
}

function Vault({ shop, act, busy, mode, canTrade }: ShopkeeperProps) {
  const [coin, setCoin] = useState<MarketCoin>('GLASS');
  const [amount, setAmount] = useState(10);
  const valid = Number.isSafeInteger(amount) && amount > 0 && amount <= 100;
  return <div className={styles.stack}>
    <div className={styles.vault}>{townCoins.map((value) => <div key={value} className={styles.order}>
      <Coin coin={value} amount={shop.available[value]} /><small>Available</small>
      <strong>{shop.reserved[value]}</strong><small>Reserved for bids</small>
    </div>)}</div>
    <div className={styles.fillControls}>
      <label className={styles.field}>Amount<input type="number" min={1} max={100} step={1} value={amount}
        onChange={(event) => setAmount(Number(event.target.value))} /></label>
      <CoinPicker coin={coin} change={setCoin} />
    </div>
    <div className={styles.row}>
      <button type="button" className={styles.primary} disabled={busy || !canTrade || !valid}
        onClick={() => void act({ type: 'fund', id: crypto.randomUUID(), coin, amount })}>Fund vault</button>
      <button type="button" className={styles.small} disabled={busy || !canTrade || !valid || amount > shop.available[coin]}
        onClick={() => void act({ type: 'withdraw', id: crypto.randomUUID(), coin, amount })}>Withdraw</button>
    </div>
    {mode === 'testnet' && <p className={styles.note}>Your wallet signs vault deposits and withdrawals.</p>}
  </div>;
}

function Stock({ guild, shop, act, busy }: ShopkeeperProps) {
  return <div className={styles.stack}>
    <div className={styles.stack}>{guildItems.map((item) => {
      const carried = guild.inventory[item] ?? 0;
      const load = Math.min(carried, 100);
      return <div key={item} className={styles.order}>
        <div className={styles.orderTitle}><Item item={item} /><strong>{shop.stock[item] ?? 0} in shop</strong></div>
        <div className={styles.row}>
          <span className={styles.note}>{carried} in satchel</span>
          {load > 0 && <button type="button" className={styles.small} disabled={busy}
            onClick={() => void act({ type: 'deposit', id: crypto.randomUUID(), item, quantity: load })}>Stock {load}</button>}
        </div>
      </div>;
    })}</div>
  </div>;
}
