import { useState } from 'react';
import { MarketIcon, type HudIcon } from '../marketHudIcons';
import { GuildClerkPanel } from './GuildClerkPanel';
import { GuildTradeDesk } from './GuildTradeDesk';
import { GuildTreasuryPanel, GuildTreasurySummary } from './GuildTreasuryPanel';
import { Coin, Item, Receipt } from './guildUi';
import type { GuildWorkspaceProps, GuildWorkspaceView } from './guildWorkspace';
import common from './guild.module.css';
import styles from './guildWorkspace.module.css';

const views: { name: GuildWorkspaceView; icon: HudIcon }[] = [
  { name: 'Sell', icon: 'stall' }, { name: 'Buy', icon: 'bag' }, { name: 'Orders', icon: 'ledger' },
  { name: 'Treasury', icon: 'bank' }, { name: 'Clerk', icon: 'target' },
];

export function GuildShopkeeper(props: GuildWorkspaceProps) {
  const [view, setView] = useState<GuildWorkspaceView>('Sell');
  const { shop, guild } = props;
  const orders = guild.orders.filter((order) => order.shopId === shop.id);
  const openTreasury = () => setView('Treasury');
  const hasApproval = Boolean(shop.authority?.available);
  return <div className={styles.workspace}>
    <div className={styles.workspaceBody}>
      <GuildTreasurySummary shop={shop} />
      <div className={styles.workspaceTabs} aria-label="Shop management" role="group">
        {views.map(({ name, icon }) => <button key={name} type="button" aria-pressed={view === name}
          onClick={() => setView(name)}>
          <MarketIcon name={icon} /><span>{name}</span>
          {name === 'Orders' && orders.length > 0 && <small aria-hidden="true">{orders.length}</small>}
        </button>)}
      </div>
      {!hasApproval && (view === 'Sell' || view === 'Buy') && <div className={styles.guide}>
        <MarketIcon name="register" />
        <p>Put your clerk to work</p>
        <button type="button" onClick={openTreasury}>Set trading limits</button>
        <button type="button" onClick={() => setView('Clerk')}>Set clerk goal</button>
      </div>}
      {hasApproval && (view === 'Sell' || view === 'Buy') && <div className={styles.guide}>
        <MarketIcon name="target" />
        <p>{shop.clerkGoal?.status === 'running' ? 'Clerk is working toward a goal' : 'Trading approved · Waiting for a goal'}</p>
        <button type="button" onClick={() => setView('Clerk')}>{shop.clerkGoal?.status === 'running' ? 'View clerk goal' : 'Set clerk goal'}</button>
      </div>}
      <div hidden={view !== 'Sell'}><GuildTradeDesk {...props} side="ask" openTreasury={openTreasury} /></div>
      <div hidden={view !== 'Buy'}><GuildTradeDesk {...props} side="bid" openTreasury={openTreasury} /></div>
      {view === 'Orders' && <ShopOrders {...props} orders={orders} />}
      {view === 'Treasury' && <GuildTreasuryPanel {...props} />}
      <div hidden={view !== 'Clerk'}><GuildClerkPanel {...props} openTreasury={openTreasury} /></div>
    </div>
  </div>;
}

function ShopOrders({ shop, guild, busy, canTrade, act, orders }: GuildWorkspaceProps & { orders: GuildWorkspaceProps['guild']['orders'] }) {
  const fills = guild.fills.filter((fill) => fill.shopId === shop.id).slice(0, 5);
  return <div className={styles.treasuryGrid}>
    <section className={styles.workspaceCard}>
      <header><MarketIcon name="ledger" /><h3>Open orders · {orders.length}</h3></header>
      {orders.length ? <ul className={styles.bookRows}>{orders.map((order) => (
        <li key={order.id}>
          <span className={styles.orderSide} data-side={order.side}>{order.side === 'ask' ? 'Sell' : 'Buy'}</span>
          <div><Item item={order.item} /><small>{order.remaining} left · <Coin coin={order.coin} amount={order.price} /> each</small></div>
          <button type="button" className={common.small} disabled={busy || !canTrade}
            aria-label={`Cancel ${order.side === 'ask' ? 'listing' : 'buy order'} for ${order.item.replaceAll('-', ' ')}`}
            onClick={() => void act({ type: 'cancel', id: crypto.randomUUID(), orderId: order.id })}>Cancel</button>
        </li>
      ))}</ul> : <p className={common.note}>Listings and funded buy orders appear here.</p>}
    </section>
    <section className={styles.workspaceCard}>
      <header><MarketIcon name="register" /><h3>Recent trades</h3></header>
      {fills.length ? <ul className={styles.bookRows}>{fills.map((fill) => (
        <li key={fill.id}>
          <span className={styles.orderSide} data-side={fill.side}>{fill.side === 'ask' ? 'Sold' : 'Bought'}</span>
          <div><Item item={fill.item} /><small>{fill.quantity} units · <Coin coin={fill.coin} amount={fill.price * fill.quantity} /></small></div>
          <Receipt receipt={fill.receipt} />
        </li>
      ))}</ul> : <p className={common.note}>Completed trades appear here after settlement.</p>}
    </section>
  </div>;
}
