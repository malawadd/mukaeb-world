import { useLayoutEffect, useRef, useState } from 'react';
import { guildCatalog, guildFillCap, type GuildOrder, type GuildShop, type GuildSide, type GuildSnapshot } from '../guildProtocol';
import { MarketIcon } from '../marketHudIcons';
import { marketDefinition } from '../protocol';
import { GuildItemArt } from './GuildItemArt';
import { acquisitionWaypoint, Coin, Item, Pin, shopWaypoint, type GuildAction, type MarkWaypoint } from './guildUi';
import common from './guild.module.css';
import desk from './guildWorkspace.module.css';
import styles from './guildStorefront.module.css';

type OrdersProps = { guild: GuildSnapshot; act: GuildAction; busy: boolean; canTrade: boolean; mark: MarkWaypoint; shop?: GuildShop };

export function GuildOrders({ guild, act, busy, canTrade, mark, shop }: OrdersProps) {
  const [side, setSide] = useState<GuildSide>('ask');
  const [selected, setSelected] = useState<string>();
  const [query, setQuery] = useState('');
  const [limit, setLimit] = useState(12);
  const shops = new Map(guild.shops.map((entry) => [entry.id, entry]));
  const matchingSide = guild.orders.filter((order) => order.side === side && (!shop || order.shopId === shop.id));
  const phrase = query.trim().toLowerCase();
  const entries = phrase ? matchingSide.filter((order) => {
    const trader = shops.get(order.shopId);
    return [guildCatalog[order.item].name, trader?.name, trader?.location, order.coin].join(' ').toLowerCase().includes(phrase);
  }) : matchingSide;
  const checkout = canTrade ? entries.find((order) => order.id === selected && order.available > 0) : undefined;
  function switchSide(next: GuildSide) { setSide(next); setLimit(12); setQuery(''); setSelected(undefined); }
  return <div className={desk.workspace}>
    <div className={desk.workspaceBody}>
      <div className={`${desk.segment} ${styles.tabs}`} role="group" aria-label="Order direction">
        <button type="button" aria-pressed={side === 'ask'} onClick={() => switchSide('ask')}>For sale</button>
        <button type="button" aria-pressed={side === 'bid'} onClick={() => switchSide('bid')}>Funded demand</button>
      </div>
      <div className={checkout ? desk.tradeDesk : desk.workspaceBody}>
        <section className={desk.catalog}>
          <h3>{side === 'ask' ? 'Goods on offer' : 'Wanted goods'}</h3>
          {(matchingSide.length > 12 || phrase) && <label className={common.field}>Find an order
            <input type="search" value={query} placeholder="Good, shop, district or currency" onChange={(event) => {
              setQuery(event.target.value); setLimit(12);
            }} /></label>}
          {!entries.length && <p className={common.empty}>{side === 'ask' ? 'No goods on the counter.' : 'No funded buy orders.'}</p>}
          <div className={styles.shelf} data-checkout={Boolean(checkout)}>{entries.slice(0, limit).map((order) => {
            const seller = shops.get(order.shopId);
            const counter = order.id.startsWith('counter-');
            const location = order.id === 'counter-stall' ? { ...marketDefinition.positions.stall, label: 'Caravan Stall' }
              : seller && shopWaypoint(seller);
            const expanded = checkout?.id === order.id;
            return <article className={styles.ware} key={order.id} data-selected={expanded}>
              <span className={styles.art}><GuildItemArt item={order.item} className={styles.image} /></span>
              <div className={styles.facts}>
                <div className={styles.title}><strong>{guildCatalog[order.item].name}</strong><Coin coin={order.coin} amount={order.price} /></div>
                {seller && !shop && <small>{seller.name} · {seller.location}</small>}
                <span className={common.quantity}>{order.remaining} left{order.available !== order.remaining &&
                  <small> · {order.available} available</small>}</span>
                <div className={common.row}>
                  {!counter && !seller?.mine && canTrade && <button type="button" className={common.small} aria-expanded={expanded}
                    onClick={() => setSelected(expanded ? undefined : order.id)} disabled={busy || !order.available}>
                    {side === 'ask' ? 'Buy goods' : 'Deliver goods'}
                  </button>}
                  {!shop && location && <Pin waypoint={location} mark={mark}>{counter ? 'Visit counter' : 'Mark shop'}</Pin>}
                  {!shop && side === 'bid' && <Pin waypoint={acquisitionWaypoint(order.item)} mark={mark}>Mark source</Pin>}
                </div>
              </div>
            </article>;
          })}</div>
          {entries.length > limit && <button type="button" className={common.small} onClick={() => setLimit(limit + 12)}>
            More orders · {entries.length - limit} remaining</button>}
        </section>
        {checkout && <FillOrder key={checkout.id} order={checkout} guild={guild} busy={busy} act={act} />}
      </div>
    </div>
  </div>;
}

function FillOrder({ order, guild, act, busy }: {
  order: GuildOrder; guild: GuildSnapshot; act: GuildAction; busy: boolean;
}) {
  const [amount, setAmount] = useState(1);
  const [agreed, review] = useState(order.price);
  const [fromShop, setFromShop] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  useLayoutEffect(() => { form.current?.scrollIntoView?.({ block: 'nearest' }); }, []);
  const isBid = order.side === 'bid';
  const available = (fromShop ? guild.own?.stock[order.item] : guild.inventory[order.item]) ?? 0;
  const max = Math.min(order.available, Math.floor(guildFillCap / order.price), isBid ? available : Infinity);
  const title = isBid ? 'Review delivery' : 'Review purchase';
  return <form ref={form} className={`${desk.orderDesk} ${styles.checkout}`} aria-label={title} onSubmit={(event) => {
    event.preventDefault();
    if (agreed !== order.price) return;
    if (amount >= 1 && amount <= max && Number.isInteger(amount)) {
      void act({ type: 'fill', id: crypto.randomUUID(), orderId: order.id, quantity: amount, fromShop, expectedPrice: order.price });
    }
  }}>
    <header><h3>{title}</h3><p><Item item={order.item} /></p></header>
    {isBid && guild.own?.status === 'active' && <label className={common.checkbox}>
      <input type="checkbox" checked={fromShop} onChange={(event) => setFromShop(event.target.checked)} />Use my shop stock
    </label>}
    {isBid && <small className={common.note}>{available} in {fromShop ? 'shop stock' : 'your satchel'}</small>}
    <label className={common.field}>Units<input type="number" min={1} max={Math.max(max, 1)} step={1}
      value={amount} onChange={(event) => setAmount(Number(event.target.value))} required /></label>
    <div className={desk.orderTotal}><span>{isBid ? 'Payout' : 'Total'}</span><Coin coin={order.coin} amount={amount * order.price} /></div>
    {agreed !== order.price && <button className={common.small} type="button" disabled={busy} onClick={() => review(order.price)}>
      Price changed from {agreed} to {order.price} {order.coin} each · Review new price
    </button>}
    <button className={common.primary} type="submit" disabled={busy || agreed !== order.price || amount < 1 || amount > max}>
      <MarketIcon name={isBid ? 'rack' : 'bag'} />{isBid ? 'Sell' : 'Purchase'}
    </button>
  </form>;
}
