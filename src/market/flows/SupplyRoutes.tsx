import { useState } from 'react';
import { districtHash, districtNames } from '../../free-roam/districts/model';
import { GuildItemArt } from '../guild/GuildItemArt';
import { shopWaypoint, type MarkWaypoint } from '../guild/guildUi';
import { guildCatalog, type GuildItem, type GuildSnapshot } from '../guildProtocol';
import { MarketIcon } from '../marketHudIcons';
import type { WorldRoute } from '../worldEconomy';
import { changeSince, timeLabel } from './marketData';
import common from './movements.module.css';
import styles from './routes.module.css';

type Props = { guild: GuildSnapshot; route?: WorldRoute; follow: MarkWaypoint; choose: (item: GuildItem) => void };

function Shipment({ route, now }: { route: WorldRoute; now: number }) {
  const { shipment } = route;
  const progress = shipment && Math.max(0, Math.min(1, (now - shipment.departedAt) / Math.max(1, shipment.arrivesAt - shipment.departedAt)));
  const eta = shipment && Math.ceil((shipment.arrivesAt - now) / 1000);
  return <section className={styles.journey} aria-label="Shipment route">
    <div className={styles.drawing}>
      <MarketIcon name="guild" />
      <div className={styles.road}>
        {shipment && <div className={styles.cart} style={{ left: `${progress! * 100}%` }}>
          <MarketIcon name="rack" />
        </div>}
      </div>
      <MarketIcon name="stall" />
    </div>
    <div className={styles.labels}><strong>{route.source}</strong><small>via {route.via}</small><strong>{route.destination}</strong></div>
    <div className={styles.shipment}>
      {shipment && eta !== undefined ? <><b>{shipment.quantity} on the road</b>
        <span>{shipment.expedited && 'Expedited · '}{eta <= 0 ? 'Unloading' : `Due in ${eta}s`}</span></>
        : <><b>{route.ready} ready at source</b><span>Awaiting dispatch</span></>}
    </div>
  </section>;
}

export function SupplyRoutes({ guild, route, follow, choose }: Props) {
  const [all, setAll] = useState(true);
  const [shown, setShown] = useState(12);
  const world = guild.world;
  if (!world || !route) return <div className={common.empty}>
    <h3>Supply routes run in Practice</h3>
    <p>Return to Market settings and select Practice to visit producers and follow their cargo. Sepolia shows settled wallet and vault trades.</p>
  </div>;
  const shop = guild.shops.find(shop => shop.id === route.shopId);
  const waypoint = shop && shopWaypoint(shop);
  const events = world.events.filter(event => all || event.item === route.item);
  const delta = changeSince(route.price, route.previousPrice);
  return <div className={common.layout}>
    <section className={common.detail} aria-label="Source and destination">
      <div className={common.headRow}><h3>{guildCatalog[route.item].name}</h3>
        <small className={styles.weather}><MarketIcon name="sun" />{world.weather}</small></div>
      <Shipment route={route} now={world.now} />
      <div className={styles.stats}>
        <span><strong>{route.ready}</strong> Ready</span>
        <span><strong>{route.stock}</strong> On shelf</span>
        <span><strong>{route.delivered}</strong> Delivered</span>
        <span><strong>{route.consumed}</strong> Used</span>
      </div>
      <div className={styles.origin}><strong>{districtNames[route.district]}</strong>
        <p>{route.production} {route.use}</p></div>
      <div className={styles.origin}><strong>On sale · {route.price} {route.coin}
        {route.price !== route.previousPrice && ` (${delta})`}</strong>
        <p>{route.reason}</p></div>
      <div className={styles.actions}>
        <a href={`${districtHash(route.district)}?freight=1&item=${route.item}`}><MarketIcon name="map" /> Visit source</a>
        {waypoint && <button type="button" onClick={() => follow(waypoint)} aria-label={`Mark ${shop!.name} on map`}>
          <MarketIcon name="target" />Mark counter</button>}
      </div>
    </section>
    <section className={common.records} aria-label="World cargo">
      <div className={common.feedHead}><h4>Freight log</h4>
        <div className={common.switcher}>
          <button type="button" aria-pressed={all} onClick={() => setAll(true)}>All routes</button>
          <button type="button" aria-pressed={!all} onClick={() => setAll(false)}>This route</button>
        </div>
      </div>
      {events.length === 0 && <p className={common.empty}>Waiting for the next production or freight report.</p>}
      {events.slice(0, shown).map(event => <button key={event.id} className={styles.event}
        type="button" onClick={() => choose(event.item)} data-selected={route.item === event.item}>
        <GuildItemArt item={event.item} className={styles.cargo} />
        <span>
          <strong>{guildCatalog[event.item].name} · {event.kind}</strong>
          <span>{event.text}</span>
        </span>
        <time title={new Date(event.at).toLocaleString()} dateTime={new Date(event.at).toISOString()}>
          {timeLabel(event.at, world.now)}
        </time>
      </button>)}
      {events.length > shown && <button type="button" className={common.more}
        onClick={() => setShown(shown + 12)}>Earlier reports</button>}
    </section>
  </div>;
}
