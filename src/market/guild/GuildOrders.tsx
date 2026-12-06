import { useState } from 'react';
import { guildFillCap, type GuildOrder, type GuildShop, type GuildSide, type GuildSnapshot } from '../guildProtocol';
import { marketDefinition } from '../protocol';
import { acquisitionWaypoint, Coin, Item, Pin, shopWaypoint, type GuildAction, type MarkWaypoint } from './guildUi';
import styles from './guild.module.css';

type OrdersProps = { guild: GuildSnapshot; act: GuildAction; busy: boolean; canTrade: boolean; mark: MarkWaypoint; shop?: GuildShop };

export function GuildOrders({ guild, act, busy, canTrade, mark, shop }: OrdersProps) {
  const [side, setSide] = useState<GuildSide>('ask');
  const [selected, setSelected] = useState<string>();
  const entries = guild.orders.filter((order) => order.side === side && (!shop || order.shopId === shop.id));
  return <>
    <div className={styles.tabs} role="group" aria-label="Order direction">
      <button className={styles.tab} type="button" aria-pressed={side === 'ask'}
        onClick={() => setSide('ask')}>For sale</button>
      <button className={styles.tab} type="button" aria-pressed={side === 'bid'}
        onClick={() => setSide('bid')}>Funded demand</button>
    </div>
    {!entries.length && <p className={styles.empty}>{side === 'ask' ? 'No goods on the counter.' : 'No funded buy orders.'}</p>}
    <div className={styles.stack}>{entries.map((order) => {
      const seller = guild.shops.find(({ id }) => id === order.shopId);
      const expanded = selected === order.id;
      const counter = order.id.startsWith('counter-');
      const location = order.id === 'counter-stall' ? { ...marketDefinition.positions.stall, label: 'Caravan Stall' }
        : seller && shopWaypoint(seller);
      return <article className={styles.order} key={order.id}>
        <div className={styles.orderTitle}><Item item={order.item} /><Coin coin={order.coin} amount={order.price} /></div>
        {seller && <p className={styles.note}>{seller.name} · {seller.agent} · {seller.location}</p>}
        <div className={styles.row}>
          <span className={styles.quantity}>{order.remaining} left{order.available !== order.remaining &&
            <small> · {order.available} available</small>}</span>
          {!counter && !seller?.mine && canTrade && <button type="button" className={styles.small} aria-expanded={expanded}
            onClick={() => setSelected(expanded ? undefined : order.id)} disabled={busy || !order.available}>
            {side === 'ask' ? 'Buy goods' : 'Deliver goods'}
          </button>}
        </div>
        {expanded && canTrade && <FillOrder key={order.id} order={order} guild={guild} busy={busy} act={act} />}
        {!shop && <div className={styles.row}>
          {location && <Pin waypoint={location} mark={mark}>{counter ? 'Visit counter' : 'Mark shop'}</Pin>}
          {side === 'bid' && <Pin waypoint={acquisitionWaypoint(order.item)} mark={mark}>Mark source</Pin>}
        </div>}
      </article>;
    })}</div>
  </>;
}

function FillOrder({ order, guild, act, busy }: {
  order: GuildOrder; guild: GuildSnapshot; act: GuildAction; busy: boolean;
}) {
  const [amount, setAmount] = useState(1);
  const [fromShop, setFromShop] = useState(false);
  const isBid = order.side === 'bid';
  const available = (fromShop ? guild.own?.stock[order.item] : guild.inventory[order.item]) ?? 0;
  const max = Math.min(order.available, Math.floor(guildFillCap / order.price), isBid ? available : Infinity);
  return <form className={styles.fill} onSubmit={(event) => {
    event.preventDefault();
    if (amount >= 1 && amount <= max && Number.isInteger(amount)) {
      void act({ type: 'fill', id: crypto.randomUUID(), orderId: order.id, quantity: amount, fromShop });
    }
  }}>
    {isBid && guild.own?.status === 'active' && <label className={styles.checkbox}>
      <input type="checkbox" checked={fromShop} onChange={(event) => setFromShop(event.target.checked)} />Use my shop stock
    </label>}
    {isBid && <small className={styles.note}>{available} in {fromShop ? 'shop stock' : 'your satchel'}</small>}
    <div className={styles.fillControls}>
      <label className={styles.field}>Units<input type="number" min={1} max={Math.max(max, 1)} step={1}
        value={amount} onChange={(event) => setAmount(Number(event.target.value))} required /></label>
      <div><small>Total</small><Coin coin={order.coin} amount={amount * order.price} /></div>
      <button className={styles.primary} type="submit" disabled={busy || amount < 1 || amount > max}>
        {isBid ? 'Sell' : 'Purchase'}
      </button>
    </div>
  </form>;
}
