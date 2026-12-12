import { useState } from 'react';
import { guildCatalog, type GuildShop, type GuildSnapshot } from '../guildProtocol';
import { GuildItemArt } from '../guild/GuildItemArt';
import { Receipt, shopWaypoint, type MarkWaypoint } from '../guild/guildUi';
import { MarketIcon } from '../marketHudIcons';
import { recentSales, timeLabel, type Book, type Pair, type TradeFilter } from './marketData';
import styles from './movements.module.css';

export function MovementBook({ book, shops, follow }: { book: Book; shops: GuildShop[]; follow: MarkWaypoint }) {
  const [length, setLength] = useState(8);
  const byId = new Map(shops.map((shop) => [shop.id, shop]));
  const columns = [book.ask.rows, book.bid.rows];
  return <section className={styles.records} aria-label="Market order book">
    <div className={styles.book}>{columns.map((entries, index) => <section key={index}>
      <h4>{index ? 'Funded bids' : 'For sale'}</h4>
      {!entries.length && <p className={styles.empty}>{index ? 'No funded buyers.' : 'No available sellers.'}</p>}
      {entries.slice(0, length).map((order) => {
        const shop = byId.get(order.shopId);
        const pin = shop && shopWaypoint(shop);
        return <div className={styles.order} key={order.id}>
          <div><strong>{shop?.name ?? 'Caravan stall'}</strong>
            <small>{order.available} units · {order.price} {order.coin} each</small>
            {shop && <small>{shop.agent} · {shop.location}</small>}</div>
          {pin && <button type="button" aria-label={`Mark ${shop!.name} on map`} title="Mark shop on map"
            onClick={() => follow(pin)}><MarketIcon name="target" /></button>}
        </div>;
      })}
    </section>)}</div>
    {columns.some((rows) => rows.length > length) &&
      <button className={styles.more} type="button" onClick={() => setLength(length + 10)}>More orders</button>}
  </section>;
}

type TapeProps = {
  guild: GuildSnapshot; filter: TradeFilter; change: (filter: TradeFilter) => void;
  pair: Pair; choose: (item: Pair['item'], coin: Pair['coin']) => void;
};

export function MovementTape({ guild, filter, change, pair, choose }: TapeProps) {
  const [length, setLength] = useState(12);
  const now = guild.asOf ?? Date.now();
  const fills = recentSales(guild, pair, filter, now);
  return <section className={styles.records} aria-label="Settled trades">
    <div className={styles.feedHead}>
      <h4>Last 7 days</h4>
      <select value={filter} aria-label="Trade filters" onChange={event => {
        setLength(12);
        change(event.target.value as TradeFilter);
      }}>
        <option value="all">All goods · All coins</option>
        <option value="pair">{guildCatalog[pair.item].name} · {pair.coin}</option>
        <option value="GLASS">All goods · GLASS</option>
        <option value="WIND">All goods · WIND</option>
        {guild.own && <option value="mine">My shop</option>}
      </select>
    </div>
    {!fills.length && <div className={styles.empty}>
      {filter === 'all' ? <p>No settled trades in the last seven days. {guild.live
        ? 'Switch to Practice to follow autonomous town deliveries.' : 'Pending bids appear in Open orders.'}</p>
        : <><p>No settled trades for this filter in the last seven days.</p>
          <button className={styles.more} type="button" onClick={() => change('all')}>View all goods</button></>}
    </div>}
    {fills.slice(0, length).map((fill) => {
      const own = guild.own && [fill.buyerShopId, fill.sellerShopId, fill.shopId].includes(guild.own.id);
      return <article className={styles.sale} key={fill.id}>
        <button type="button" aria-label={`Inspect ${guildCatalog[fill.item].name} in ${fill.coin}`}
          onClick={() => choose(fill.item, fill.coin)}>
          <GuildItemArt item={fill.item} className={styles.saleArt} />
          <strong>{guildCatalog[fill.item].name} ×{fill.quantity}</strong>
          <span data-coin={fill.coin}>{fill.price} {fill.coin} <small>each</small></span>
        </button>
        <div className={styles.parties}>{fill.buyerName ?? 'Visiting trader'} bought from {fill.sellerName ?? 'Guild stall'}</div>
        <footer>
          <span data-own={Boolean(own)}>{own ? 'My shop' : fill.source === 'world' ? 'World trade' : 'Market trade'}</span>
          <time title={new Date(fill.at).toLocaleString()} dateTime={new Date(fill.at).toISOString()}>{timeLabel(fill.at, now)}</time>
          <Receipt receipt={fill.receipt} />
        </footer>
      </article>;
    })}
    {fills.length > length && <button className={styles.more} type="button" onClick={() => setLength(length + 12)}>Earlier trades</button>}
  </section>;
}
