import { useEffect, useId, useRef, useState } from 'react';
import { guildCatalog, type GuildItem } from '../../market/guildProtocol';
import { GuildItemArt } from '../../market/guild/GuildItemArt';
import { MarketIcon } from '../../market/marketHudIcons';
import type { WorldRoute } from '../../market/worldEconomy';
import type { RoamSnapshot } from '../sim/types';
import { districtNames } from './model';
import { currentDistrict, dispatchAccess, localRoute } from './tradeRoutes';
import { useTradeRoutes } from './useTradeRoutes';
import styles from './tradeRoutes.module.css';

type Props = { snapshot: RoamSnapshot; ready: boolean };
const query = () => new URLSearchParams(window.location.hash.split('?')[1]);
function itemFromLink() {
  const selected = query().get('item');
  return (Object.keys(guildCatalog) as GuildItem[]).find(item => item === selected);
}

function Shipment({ route, now }: { route: WorldRoute; now: number }) {
  const { shipment } = route;
  const elapsed = shipment ? Math.max(0, now - shipment.departedAt) : 0;
  const full = shipment ? Math.max(1, shipment.arrivesAt - shipment.departedAt) : 1;
  const seconds = Math.ceil(Math.max(0, full - elapsed) / 1000);
  return <div className={styles.leg}>
    <div className={styles.road}><span>{route.source}</span><b aria-hidden="true">→</b><span>{route.destination}</span></div>
    <progress max={full} value={elapsed} aria-label="Journey progress" />
    <div className={styles.load}>
      <span>via {route.via}</span>
      {shipment
        ? <strong>{shipment.quantity} aboard · {seconds ? seconds + 's' : 'arriving'}</strong>
        : <strong>{route.ready} ready</strong>}
    </div>
  </div>;
}

export function DistrictRoutes({ snapshot, ready }: Props) {
  const [arrived] = useState(() => query().get('freight') === '1');
  const [open, setOpen] = useState(arrived);
  const [picked, setPicked] = useState<GuildItem | undefined>(itemFromLink);
  const { world, now, read, error, stamping } = useTradeRoutes(open);
  const district = currentDistrict(snapshot);
  const route = world && localRoute(world.routes, district, picked);
  const id = useId();
  const button = useRef<HTMLButtonElement>(null);
  const lastDistrict = useRef(district);
  useEffect(() => {
    if (lastDistrict.current === district) return;
    lastDistrict.current = district;
    setPicked(undefined);
  }, [district]);
  useEffect(() => {
    if (!picked && route) setPicked(route.item);
  }, [picked, route]);

  function close() { setOpen(false); button.current?.focus(); }
  const access = route && dispatchAccess(snapshot, route, now);
  const item = route && guildCatalog[route.item].name;
  const last = world?.events.find(entry => entry.item === route?.item);
  const local = route?.district === district;
  const station = district === 'canyon' ? 'Amber Cistern' : district ? districtNames[district] : 'Windscar Basin';

  return <div className={styles.office} onKeyDown={event => {
    if (open && event.key === 'Escape') { event.preventDefault(); close(); }
  }}>
    <button type="button" className={styles.toggle} ref={button} aria-expanded={open} aria-controls={id}
      onClick={() => setOpen(!open)}><MarketIcon name="rack" />Trade routes</button>
    {open && <section id={id} className={styles.panel} aria-label="Practice dispatch office">
      <header>
        <div><small>Practice · {station}</small><h2>Trade routes</h2></div>
        <button type="button" onClick={close} aria-label="Close trade routes"><MarketIcon name="close" /></button>
      </header>
      {error && <div className={styles.issue} role="alert">{error}
        <button type="button" onClick={() => void read()}>Retry</button></div>}
      {!world && !error && <span role="status">Checking shipments…</span>}
      {world && route && access && <>
        <div className={styles.goods} role="group" aria-label="Follow a commodity">
          {world.routes.map(lane => <button key={lane.item} type="button" aria-pressed={route.item === lane.item}
            title={guildCatalog[lane.item].name} aria-label={guildCatalog[lane.item].name} onClick={() => setPicked(lane.item)}>
            <GuildItemArt item={lane.item} className={styles.icon} />
            {lane.shipment && <i aria-hidden="true" />}
          </button>)}
        </div>
        <div className={styles.title}>
          <h3>{item}</h3><span title={route.reason}>{route.price} {route.coin} each</span>
        </div>
        <Shipment route={route} now={now} />
        <div className={styles.about}>
          <div><MarketIcon name="sun" />{world.weather}</div>
          <p>{local ? route.production : route.use}</p>
        </div>
        <div className={styles.totals}>
          <div><small>On shelf</small><b>{route.stock}</b></div>
          <div><small>Delivered</small><b>{route.delivered}</b></div>
          <div><small>Used</small><b>{route.consumed}</b></div>
        </div>
        {last && last.kind !== 'expedited' && <p className={styles.event}>{last.text}</p>}
        <div className={styles.action} role="status">
          <span>{access.instruction}</span>
          {access.command && <button type="button" disabled={!ready || !!error || stamping}
            onClick={() => void read(access.command)}>{stamping ? 'Stamping…' : 'Expedite · halve time left'}</button>}
        </div>
      </>}
      {!snapshot.marketGate && <a className={styles.back} href="#/market">
        <MarketIcon name="stall" />{arrived ? 'Return to Caravan Exchange' : 'Visit Caravan Exchange'}<span aria-hidden="true">→</span>
      </a>}
    </section>}
  </div>;
}
