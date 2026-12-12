import { useState } from 'react';
import { guildCatalog, type GuildSnapshot } from '../guildProtocol';
import type { MarketCoin } from '../protocol';
import { Coin, Item, Pin, Receipt, ShopIdentity, shopWaypoint, townCoins, type MarkWaypoint } from './guildUi';
import styles from './guild.module.css';

export function GuildDirectory({ guild, mark }: { guild: GuildSnapshot; mark: MarkWaypoint }) {
  const [query, setQuery] = useState('');
  const [shown, setShown] = useState(12);
  const shops = guild.shops.filter((shop) => {
    const key = [shop.name, shop.agent, shop.location, shop.ens, shop.clerkEns].join(' ').toLowerCase();
    return key.includes(query.trim().toLowerCase());
  });
  return <div className={styles.stack}>
    <label className={styles.field}>Find a shop<input type="search" value={query} placeholder="Shop, clerk, or district"
      onChange={(event) => { setQuery(event.target.value); setShown(12); }} /></label>
    {!shops.length && <p className={styles.empty}>No shops found.</p>}
    {shops.slice(0, shown).map((shop) => {
      const orders = guild.orders.filter((order) => order.shopId === shop.id);
      const sell = orders.filter((order) => order.side === 'ask').map((order) => `${guildCatalog[order.item].name} × ${order.available}`);
      const buy = orders.filter((order) => order.side === 'bid').map((order) => `${guildCatalog[order.item].name} × ${order.remaining}`);
      return <article className={styles.order} key={shop.id}>
        <div className={styles.orderTitle}><strong>{shop.name}</strong><span className={styles.tag}>
          {shop.packed ? 'Packed away' : shop.mine ? 'Your shop' : shop.status === 'pending' ? 'Pending' : shop.pitch ? `Pitch ${shop.pitch}` : shop.location}
        </span></div>
        <p className={styles.note}>{shop.agent} · {shop.location}</p>
        {sell.length > 0 && <p className={styles.detailLine}><b>Sells</b> {sell.join(' · ')}</p>}
        {buy.length > 0 && <p className={styles.detailLine}><b>Buys</b> {buy.join(' · ')}</p>}
        <ShopIdentity shop={shop} />
        {!shop.packed && <Pin waypoint={shopWaypoint(shop)} mark={mark} />}
      </article>;
    })}
    {shops.length > shown && <button type="button" className={styles.small} onClick={() => setShown(shown + 12)}>
      More shops · {shops.length - shown} remaining</button>}
  </div>;
}

export function GuildLedger({ guild }: { guild: GuildSnapshot }) {
  const [coin, setCoin] = useState<MarketCoin>('GLASS');
  const fills = guild.fills.filter((fill) => fill.coin === coin).slice(0, 12);
  const volumes = guild.volume.filter((volume) => volume.coin === coin);
  return <div className={styles.stack}>
    <div className={styles.tabs} role="group" aria-label="Ledger currency">
      {townCoins.map((value) => <button type="button" key={value} className={styles.tab} aria-pressed={coin === value}
        onClick={() => setCoin(value)}>{value}</button>)}
    </div>
    {volumes.length > 0 && <table className={styles.volume}>
      <caption>Confirmed trade volume · {coin}</caption>
      <thead><tr><th scope="col">Item</th><th scope="col">24 hours</th><th scope="col">7 days</th></tr></thead>
      <tbody>{volumes.map((volume) => <tr key={volume.item}>
        <th scope="row">{guildCatalog[volume.item].name}</th>
        <td>{volume.units24h} units<small>{volume.value24h} {coin}</small></td>
        <td>{volume.units7d} units<small>{volume.value7d} {coin}</small></td>
      </tr>)}</tbody>
    </table>}
    <h3>Latest fills</h3>
    {!fills.length && <p className={styles.empty}>No confirmed {coin} trades.</p>}
    {fills.map((fill) => {
      const shop = guild.shops.find((entry) => entry.id === fill.shopId);
      return <article className={styles.order} key={fill.id}>
        <div className={styles.orderTitle}><Item item={fill.item} /><Coin coin={fill.coin} amount={fill.price * fill.quantity} /></div>
        <p className={styles.note}>{fill.quantity} × {fill.price} · {shop?.name ?? 'Guild'} {fill.side === 'bid' ? 'bought' : 'sold'}</p>
        <div className={styles.row}><time className={styles.note} dateTime={new Date(fill.at).toISOString()}>
          {new Date(fill.at).toLocaleString()}</time><Receipt receipt={fill.receipt} /></div>
      </article>;
    })}
    {guild.freightQuote && <article className={styles.order}>
      <h3>Freight quote</h3><p className={styles.note}>{guild.freightQuote.estimate}</p>
      <div className={styles.row}><span>{guild.freightQuote.total}</span><Receipt receipt={guild.freightQuote.receipt} /></div>
    </article>}
  </div>;
}
