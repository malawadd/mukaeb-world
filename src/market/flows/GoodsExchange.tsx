import { useEffect, useRef, useState } from 'react';
import { guildCatalog, type GuildItem, type GuildSnapshot } from '../guildProtocol';
import { GuildItemArt } from '../guild/GuildItemArt';
import { guildItems, type MarkWaypoint } from '../guild/guildUi';
import { MarketIcon } from '../marketHudIcons';
import type { MarketSession } from '../useMarketSession';
import type { MarketCoin } from '../protocol';
import { MovementBook, MovementTape } from './MovementBook';
import { PriceHistory } from './PriceHistory';
import { SupplyRoutes } from './SupplyRoutes';
import { changeSince, openBook, primaryCoin, timeLabel, type Pair, type Period, type TradeFilter } from './marketData';
import styles from './movements.module.css';

const views = [
  ['tape', 'ledger', 'Recent trades'], ['book', 'stall', 'Open orders'], ['routes', 'rack', 'Supply routes'],
] as const;
type View = typeof views[number][0];

function WareStrip({ guild, pair, choose }: { guild: GuildSnapshot; pair: Pair; choose: (item: GuildItem) => void }) {
  return <nav className={styles.wares} aria-label="Market goods">
    {guildItems.map((id) => {
      const coin = pair.item === id ? pair.coin : primaryCoin(guild, id);
      const lot = guild.volume.find((row) => row.item === id && row.coin === coin);
      const price = lot?.lastPrice;
      const delta = changeSince(price, lot?.previousPrice);
      const ask = price === undefined ? openBook(guild.orders, { item: id, coin }, guild.asOf ?? Date.now()).ask.price : undefined;
      return <button type="button" key={id} aria-pressed={id === pair.item} onClick={() => choose(id)}
        aria-label={guildCatalog[id].name}>
        <GuildItemArt item={id} className={styles.art} />
        <span><strong>{guildCatalog[id].name}</strong>
          <small>{price === undefined ? ask ? `Ask ${ask} ${coin}` : 'No sales' : `${price} ${coin}`}
            {delta && <b data-fall={price! < lot!.previousPrice!}> {delta}</b>}</small>
        </span>
      </button>;
    })}
  </nav>;
}

function GuildDesk({ guild, follow, testnet }: { guild: GuildSnapshot; follow: MarkWaypoint; testnet: boolean }) {
  const [view, setView] = useState<View>('tape');
  const [filter, setFilter] = useState<TradeFilter>('all');
  const [period, setPeriod] = useState<Period>('latest');
  const [pair, setPair] = useState<Pair>(() => {
    const first = guild.fills[0] ?? guild.orders.find(row => row.available > 0);
    return first ? { item: first.item, coin: first.coin } : { item: 'copper-ore', coin: 'GLASS' };
  });
  const { item, coin } = pair;
  function select(item: GuildItem, coin = primaryCoin(guild, item)) {
    setPair({ item, coin });
    setFilter('pair');
  }
  const lot = guild.volume.find((row) => row.item === item && row.coin === coin);
  const orders = openBook(guild.orders, pair, guild.asOf ?? Date.now());
  const route = guild.world?.routes.find((entry) => entry.item === item);
  return <>
    <WareStrip guild={guild} pair={pair} choose={select} />
    <nav className={styles.tabs} aria-label="Movement records">
      {views.map(([id, icon, title]) => <button key={id} type="button" aria-pressed={view === id}
        onClick={() => setView(id)}><MarketIcon name={icon} />{title}</button>)}
    </nav>
    {view === 'routes' ? <SupplyRoutes guild={guild} route={route} follow={follow} choose={select} />
      : <div className={styles.layout}>
        <section className={styles.detail} aria-label="Price history">
          <div className={styles.headRow}><h3>{guildCatalog[item].name}</h3>
            <div className={styles.switcher} role="group" aria-label="Movement currency">
              {(['GLASS', 'WIND'] as MarketCoin[]).map(value => <button type="button" key={value}
                aria-pressed={coin === value} onClick={() => select(item, value)}>{value}</button>)}
            </div>
          </div>
          <PriceHistory key={item + coin} pair={pair} lot={lot} period={period} orders={orders}
            now={guild.asOf ?? Date.now()} setPeriod={setPeriod} />
          {testnet && <p className={styles.network}>Sepolia shows confirmed on-chain purchases. Switch to Practice in Market settings to follow the towns’ autonomous trade.</p>}
          {route?.coin === coin && <button className={styles.note} onClick={() => setView('routes')}>
            <MarketIcon name="rack" />
            <span><strong>{route.source} · Shelf price {route.price} {coin}</strong>{route.reason}</span>
            <span aria-hidden="true">→</span>
          </button>}
        </section>
        {view === 'book'
          ? <MovementBook key={item + coin} book={orders} shops={guild.shops} follow={follow} />
          : <MovementTape guild={guild} filter={filter} change={setFilter} pair={pair} choose={select} />}
      </div>}
  </>;
}

export function GoodsExchange({ session, close, follow }: { session: MarketSession; close: () => void; follow: MarkWaypoint }) {
  const panel = useRef<HTMLDialogElement>(null);
  const guild = session.state?.guild;
  const [time, setTime] = useState(Date.now);
  useEffect(() => {
    const dialog = panel.current;
    dialog?.showModal();
    const clock = window.setInterval(() => setTime(Date.now()), 2_500);
    return () => { window.clearInterval(clock); if (dialog?.open) dialog.close(); };
  }, []);
  const stale = guild?.asOf && time - guild.asOf > 25_000;
  return <dialog ref={panel} className={styles.panel} aria-labelledby="movements-heading"
    onCancel={(event) => { event.preventDefault(); close(); }}>
    <header className={styles.heading}>
      <span className={styles.crest}><MarketIcon name="movement" /></span>
      <div><small>Traders Guild · {session.mode === 'fixture' ? 'Practice' : 'Sepolia'}</small>
        <h2 id="movements-heading">Market movements</h2></div>
      {guild?.asOf && <span className={styles.clock} data-stale={Boolean(stale)} role="status">
        {stale ? 'Last update' : 'Updated'} {timeLabel(guild.asOf, time)}
        {stale && <button type="button" onClick={() => void session.action({ type: 'snapshot' })}>Refresh</button>}
      </span>}
      <button type="button" className={styles.close} aria-label="Close market movements" onClick={close}><MarketIcon name="close" /></button>
    </header>
    {!guild ? <p className={styles.empty}>{session.error || 'Waiting for the Guild ledger…'}</p>
      : <GuildDesk guild={guild} follow={follow} testnet={session.mode === 'testnet'} />}
  </dialog>;
}
