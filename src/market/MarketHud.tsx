import { useEffect, useState } from 'react';
import type { Direction, GameControls } from '../playground/controls';
import type { LabView } from '../integration-lab/useLabScene';
import { MarketMap } from './MarketMap';
import { MarketPulse } from './MarketPulse';
import { shopWaypoint } from './guild/guildUi';
import { guildMapDestination } from './marketMapDestinations';
import { MarketIcon, marketStationIcon, type HudIcon } from './marketHudIcons';
import { marketObjective } from './marketObjective';
import type { MarketPlace } from './marketWorld';
import type { MarketRoute } from './marketRoute';
import type { MarketSession } from './useMarketSession';
import type { MarketWaypoint } from './guild/guildLayout';
import styles from './marketHud.module.css';

type HudProps = {
  session: MarketSession;
  onBack: () => void;
  view: LabView;
  onView: (view: LabView) => void;
  samplePlayer: () => { x: number; z: number; yaw: number };
  onJournal: () => void;
  onFlows?: () => void;
  onSettings: () => void;
  onMap: () => void;
  open: boolean;
  conversationView: boolean;
  waypoint: MarketWaypoint | null;
  route: MarketRoute | null | undefined;
  onWaypoint: (waypoint: MarketWaypoint | null) => void;
};

export function MarketHud({ session, onBack, view, onView, samplePlayer, onJournal, onFlows, onSettings, onMap, open,
  conversationView, waypoint, route, onWaypoint }: HudProps) {
  const objective = marketObjective(session.state);
  const arrived = Boolean(waypoint && route && route.distance < 1.05);
  const routeStatus = arrived ? 'You’re here' : route ? 'Follow the marked route'
    : route === undefined ? 'Plotting route…' : 'No route from here';
  const bag = session.state?.bag;
  const freight = session.state?.guild?.inventory;
  const count = (bag?.['storm-filter'] ?? 0) + (bag?.['salt-crate'] ?? 0)
    + Object.values(freight ?? {}).reduce((total, quantity) => total + quantity, 0);
  const wallet = session.state?.wallet;
  const guild = session.state?.guild;
  const home = guild?.own?.status === 'active' && !guild.own.packed ? shopWaypoint(guild.own) : undefined;
  return <>
    <header className={styles.header}>
      <div className={styles.location}>
        <button type="button" className={styles.iconButton} onClick={onBack} aria-label="Title menu" title="Title menu">
          <MarketIcon name="back" />
        </button>
        <div>
          <p><MarketIcon name="sun" /> Windscar Basin</p>
          <h1>Caravan Exchange</h1>
        </div>
      </div>
      <div className={styles.tools}>
        <div className={styles.purse} aria-label="Purse" aria-live="polite" aria-atomic="true">
          {(['WIND', 'GLASS'] as const).map((coin) => <span key={coin} data-coin={coin}
            title={coin === 'WIND' ? 'Windscar Marks' : 'Glasswind Seals'}>
            <MarketIcon name="coin" />
            <b>{session.state?.balances[coin] ?? '—'}</b>{' '}<small>{coin}</small>
          </span>)}
        </div>
        {onFlows && <button type="button" className={styles.flowButton} onClick={onFlows}
          aria-label="Market movements" aria-haspopup="dialog" title="Market movements · G">
          <MarketIcon name="movement" /><span>Market</span></button>}
        <button type="button" className={styles.iconButton} onClick={onJournal} aria-label="Satchel" title="Satchel · B">
          <MarketIcon name="bag" />{count > 0 && <span className={styles.count}>{count}</span>}
        </button>
        <button type="button" className={styles.iconButton} onClick={onSettings} aria-label="Market settings" title="Market settings">
          <MarketIcon name="settings" />
          {wallet && <i className={styles.connected} />}
        </button>
      </div>
    </header>
    <div className={styles.objective} data-complete={waypoint ? arrived : Boolean(objective.complete)} aria-live="polite">
      <div className={styles.questGlyph}><MarketIcon name={waypoint ? 'target' : objective.complete ? 'rack' : 'target'} /></div>
      <div><strong>{waypoint?.label ?? objective.title}</strong>
        <small>{waypoint ? routeStatus : objective.detail}</small></div>
      {waypoint && <button type="button" className={styles.clearRoute} onClick={() => onWaypoint(null)}
        aria-label="Clear waypoint"><MarketIcon name="close" /></button>}
    </div>
    {!open && guild && onFlows && <MarketPulse guild={guild} mark={onWaypoint} history={onFlows} />}
    <div className={styles.mapAnchor} data-hidden={open}>
      {!open && <button className={styles.compassButton} type="button" onClick={onMap}
        aria-label="Open market map from compass" aria-haspopup="dialog">
        <MarketMap samplePlayer={samplePlayer} target={objective.station} waypoint={waypoint} route={route ?? null} />
      </button>}
      <div className={styles.mapActions}>
        {home && <button type="button" className={styles.guildRoute}
          onClick={() => onWaypoint(home)} aria-label="Mark my shop on map" title={home.label}>
          <MarketIcon name="stall" /><span className={styles.myShop}>My shop</span>
        </button>}
        <button type="button" className={styles.guildRoute}
          onClick={() => onWaypoint(guildMapDestination)} aria-label="Mark Traders Guild on map">
          <MarketIcon name="guild" /><span>Traders Guild</span>
        </button>
        <button type="button" className={styles.mapToggle} onClick={onMap} title="Map · M"
          aria-label="Open market map" aria-haspopup="dialog"><MarketIcon name="map" /><span>Map</span></button>
      </div>
    </div>
    <div className={styles.viewSwitch} role="group" aria-label={conversationView ? 'Exploration view after conversation' : 'Market view'}>
      {conversationView && <span aria-hidden="true">Roam</span>}
      <button type="button" aria-pressed={view === 'overhead'} onClick={() => onView('overhead')}>2.5D</button>
      <button type="button" aria-pressed={view === 'perspective'} onClick={() => onView('perspective')}>3D</button>
    </div>
  </>;
}

const directions: Direction[] = ['up', 'left', 'down', 'right'];
const prompt = {
  glasswind: 'Talk to Glasswind outfitter', windscar: 'Talk to Windscar provisioner', bank: 'Talk to the bank teller',
  stall: 'Visit the caravan stall', rack: 'Talk to the freight keeper', faucet: 'Visit the Caravan Mint',
};
const verb = { bank: 'Exchange', stall: 'Visit stall', faucet: 'Claim credit' } as const;
export function MarketMovement({ controls, nearby, ready, interaction }: {
  controls: GameControls; nearby?: MarketPlace; ready: boolean;
  interaction?: { label: string; text: string; icon: HudIcon };
}) {
  const [hint, setHint] = useState(true);
  useEffect(() => {
    if (!ready) return;
    const timeout = window.setTimeout(() => setHint(false), 7_500);
    return () => window.clearTimeout(timeout);
  }, [ready]);
  if (!ready) return null;
  const action = interaction ?? (nearby && {
    label: nearby.kind ? `Visit ${nearby.service}` : prompt[nearby.id],
    text: nearby.kind ? nearby.service : verb[nearby.id as keyof typeof verb] ?? 'Talk',
    icon: marketStationIcon(nearby.id),
  });
  return <>
    <div className={styles.dpad} role="group" aria-label="Movement controls">
      {directions.map((direction) => <button key={direction} type="button" data-direction={direction}
        aria-label={`Move ${direction}`} onPointerDown={(event) => {
          event.preventDefault();
          event.currentTarget.setPointerCapture(event.pointerId);
          controls.point(event.pointerId, direction);
        }} onPointerUp={(event) => controls.unpoint(event.pointerId)}
        onPointerCancel={(event) => controls.unpoint(event.pointerId)}
        onLostPointerCapture={(event) => controls.unpoint(event.pointerId)}>
        <MarketIcon name="arrow" />
      </button>)}
    </div>
    {hint && <div className={styles.hint} aria-label="Movement keys"><kbd>WASD</kbd><span>Move</span></div>}
    {action && <button type="button" aria-label={action.label}
      className={styles.interact} onClick={controls.interact}>
      <kbd aria-hidden="true">E</kbd><MarketIcon name={action.icon} />
      <span>{action.text}</span>
    </button>}
  </>;
}
