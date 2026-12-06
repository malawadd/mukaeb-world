import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { MarketWaypoint } from './guild/guildLayout';
import { MarketMap } from './MarketMap';
import { MarketIcon } from './marketHudIcons';
import { guildDestinations, guildDirections, guildMapDestination, marketDestinations, type MapDestination } from './marketMapDestinations';
import { mapSizes, marketMapPoint, type MapPlayer } from './marketMapDrawing';
import { findMarketRoute } from './marketRoute';
import styles from './marketMap.module.css';

const pins = [guildMapDestination, ...marketDestinations];

type Props = {
  samplePlayer: () => MapPlayer;
  waypoint: MarketWaypoint | null;
  close: () => void;
  follow: (waypoint: MarketWaypoint | null) => void;
};

export function MarketMapPanel({ samplePlayer, waypoint, close, follow }: Props) {
  const panel = useRef<HTMLDialogElement>(null);
  const [selected, select] = useState<MarketWaypoint | null>(waypoint);
  const [player] = useState(samplePlayer);
  const route = useMemo(() => selected ? findMarketRoute(player, selected) : null, [player, selected]);

  useEffect(() => {
    const dialog = panel.current;
    dialog?.showModal();
    return () => { if (dialog?.open) dialog.close(); };
  }, []);

  const isSelected = (destination: MarketWaypoint) =>
    selected?.label === destination.label && selected.x === destination.x && selected.z === destination.z;
  function destinationButton(destination: MapDestination) {
    return <button type="button" key={destination.label} className={styles.destination} aria-pressed={isSelected(destination)}
      onClick={() => select(destination)}>
      <MarketIcon name={destination.icon} />
      <span>{destination.label}</span>
    </button>;
  }

  return <dialog ref={panel} className={styles.panel} aria-labelledby="market-map-title"
    onCancel={(event) => { event.preventDefault(); close(); }}>
    <header className={styles.header}>
      <div className={styles.title}>
        <span><MarketIcon name="map" /></span>
        <div><p>Caravan Exchange</p><h2 id="market-map-title">Market map</h2></div>
      </div>
      <button type="button" className={styles.close} aria-label="Close market map" onClick={close}>
        <MarketIcon name="close" />
      </button>
    </header>
    <div className={styles.layout}>
      <div className={styles.chartSection}>
        <div className={styles.chart}>
          <MarketMap variant="chart" samplePlayer={samplePlayer} waypoint={selected} route={route} />
          <span className={styles.north} aria-hidden="true"><MarketIcon name="arrow" />N</span>
          {pins.map((destination) => {
            const { x, y } = marketMapPoint(destination, 'chart');
            const position = { left: `${x / mapSizes.chart.width * 100}%`, top: `${y / mapSizes.chart.height * 100}%` } satisfies CSSProperties;
            return <button key={destination.label} type="button" className={styles.pin} style={position}
              title={destination.label} aria-label={`Select ${destination.label} on map`}
              aria-pressed={isSelected(destination)} onClick={() => select(destination)}><MarketIcon name={destination.icon} /></button>;
          })}
        </div>
        <div className={styles.legend} aria-label="Map key">
          <span><i data-key="player" />You</span><span><i data-key="route" />Walking route</span>
          <span><i data-key="road" />Guild avenue</span>
        </div>
      </div>
      <nav className={styles.destinations} aria-label="Market destinations">
        {destinationButton(guildMapDestination)}
        {marketDestinations.map(destinationButton)}
        <details className={styles.guildList}>
          <summary>Guild desks and pitches</summary>
          {guildDestinations.map(destinationButton)}
        </details>
      </nav>
    </div>
    <footer className={styles.footer}>
      <div className={styles.selection} aria-live="polite">
        <strong>{selected?.label ?? 'Choose a destination'}</strong>
        {selected && <small>{route ? route.distance < 1.05 ? 'You’re here'
          : selected.label === guildMapDestination.label ? guildDirections : 'Walking route ready' : 'No walking route found'}</small>}
      </div>
      <div className={styles.actions}>
        {waypoint && <button type="button" className={styles.secondary} onClick={() => follow(null)}>Clear route</button>}
        <button type="button" className={styles.follow} disabled={!route} onClick={() => follow(selected)}>Follow route</button>
      </div>
    </footer>
  </dialog>;
}
