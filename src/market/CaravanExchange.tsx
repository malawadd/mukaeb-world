import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import type { MukaebAppearance } from '../character/appearance';
import { usePlazaScene } from '../integration-lab/useLabScene';
import { useControls } from '../playground/controls';
import { MarketHud, MarketMovement } from './MarketHud';
import { MarketMapPanel } from './MarketMapPanel';
import { MarketSatchel, MarketSettings, SheetClose } from './MarketSatchel';
import { FreightRack } from './FreightRack';
import { MerchantCounter } from './MerchantCounter';
import { TownBank } from './TownBank';
import { CaravanMint } from './CaravanMint';
import { marketArt } from './marketArt';
import { MarketIcon, marketStationIcon } from './marketHudIcons';
import { createMarketWorld, marketPlace, stepMarket, type MarketWaypoint } from './marketWorld';
import { GuildCounter, GuildFreightJob } from './guild/GuildCounter';
import { GuildCry } from './guild/GuildCry';
import { guildWorkBays } from './guild/guildLayout';
import { useMarketSession } from './useMarketSession';
import { useMarketRoute } from './useMarketRoute';
import styles from './market.module.css';

const marketModel = { create: createMarketWorld, step: stepMarket, art: marketArt, attributes: 'market' } as const;
const conversationPreference = 'mukaeb-world:market-first-person';
type Sheet = 'satchel' | 'settings' | 'map' | null;

export function CaravanExchange({ appearance, onBack }: { appearance: MukaebAppearance; onBack: () => void }) {
  const [sheet, setSheet] = useState<Sheet>(null);
  const [waypoint, setWaypoint] = useState<MarketWaypoint | null>(null);
  const [firstPerson, setFirstPerson] = useState(() => localStorage.getItem(conversationPreference) !== 'off');
  const scene = usePlazaScene(appearance, marketModel, { firstPersonConversation: firstPerson && !sheet });
  const { update, samplePlayer } = scene;
  const showGuide = useCallback((guide: MarketWaypoint | null) => update((world) => ({ ...world, waypoint: guide })), [update]);
  const route = useMarketRoute(waypoint, samplePlayer, showGuide);
  const session = useMarketSession();
  const [line, setLine] = useState<{ key: string; station: typeof scene.open; text: string }>();
  const ready = scene.status === 'ready';
  const station = marketPlace(scene.open);
  const guild = session.state?.guild;
  const visiting = station?.kind === 'guild' && station.pitch !== undefined
    ? guild?.shops.find((shop) => shop.pitch === station.pitch) : undefined;
  const legacy = station?.id === 'guild-registrar' && guild?.own?.status === 'active' && guild.own.pitch === null ? guild.own : null;
  const shopWorkspace = Boolean(station && (station.kind !== 'guild' || visiting?.status === 'active'
    || station.id === 'guild-board' || legacy));
  const shopName = visiting?.name ?? legacy?.name;
  const nearby = marketPlace(scene.nearby);
  const controls = useControls(ready && !sheet, false);
  const stocked = Boolean(session.state?.stock['storm-filter']);

  useEffect(() => { scene.input.current = controls; }, [controls, scene.input]);
  useEffect(() => scene.setCargo(stocked), [scene.setCargo, stocked]);
  useLayoutEffect(() => scene.setShopWorkspace(shopWorkspace), [scene.setShopWorkspace, shopWorkspace]);
  useEffect(() => { localStorage.setItem(conversationPreference, firstPerson ? 'on' : 'off'); }, [firstPerson]);
  useEffect(() => {
    if (line?.station === scene.open && scene.open && !sheet) scene.setDialogue(scene.open, line.key, line.text);
    else scene.setDialogue(undefined, undefined, undefined);
    if (!scene.open && line) setLine(undefined);
  }, [line, scene.open, scene.setDialogue, sheet]);
  useEffect(() => {
    function handleShortcut(event: KeyboardEvent) {
      if (event.defaultPrevented || event.repeat || event.ctrlKey || event.altKey || event.metaKey) return;
      if (event.code === 'Escape' && (sheet || station)) {
        event.preventDefault();
        if (sheet) setSheet(null);
        else scene.close();
      }
      if (event.target instanceof HTMLElement && event.target.closest('input, textarea, select, [contenteditable]')) return;
      if (event.code === 'KeyB' && sheet !== 'map') {
        event.preventDefault();
        setSheet((current) => current === 'satchel' ? null : 'satchel');
      }
      if (event.code === 'KeyM' && !station && (!sheet || sheet === 'map')) {
        event.preventDefault();
        setSheet((current) => current === 'map' ? null : 'map');
      }
    }
    window.addEventListener('keydown', handleShortcut);
    return () => window.removeEventListener('keydown', handleShortcut);
  }, [scene.close, sheet, station]);

  const speak = useCallback((text: string) => {
    setLine({ key: crypto.randomUUID(), station: scene.open, text });
  }, [scene.open]);
  const closeSheet = () => setSheet(null);
  const followMap = (next: MarketWaypoint | null) => { setWaypoint(next); closeSheet(); };
  const error = session.error && <div className={styles.error} role="alert">
    <span>{session.error}</span>
    {!session.state && <button type="button" onClick={() => void session.action({ type: 'snapshot' })}>Retry market</button>}
  </div>;

  return <main className={styles.market}>
    <section className={styles.square} aria-label="Caravan Exchange square" data-graphics={scene.status}
      data-dialogue={Boolean(station || sheet)} data-stocked={stocked} data-market-view={scene.renderView}
      data-conversation-camera={scene.conversationView ? 'first-person' : 'roam'}>
      <div className={styles.canvas} ref={scene.map} aria-hidden="true" />
      <MarketHud session={session} onBack={onBack} view={scene.view} onView={scene.switchView}
        samplePlayer={samplePlayer} open={Boolean(station || sheet)} conversationView={scene.conversationView}
        waypoint={waypoint} route={route} onWaypoint={setWaypoint} onMap={() => setSheet('map')}
        onJournal={() => setSheet((current) => current === 'satchel' ? null : 'satchel')}
        onSettings={() => setSheet((current) => current === 'settings' ? null : 'settings')} />
      {scene.status === 'loading' && <div className={styles.loading} role="status">
        {station ? 'Looking toward the counter…' : 'Opening the market…'}
      </div>}
      {scene.status === 'unavailable' && <div className={styles.loading}>
        <span role="status">This view could not start.</span>
        <button type="button" onClick={scene.retry}>Retry view</button>
      </div>}
      <MarketMovement controls={controls} nearby={nearby} ready={ready && !station && !sheet} />
      {ready && !station && !sheet && scene.guildCall !== null &&
        <GuildCry call={scene.guildCall} guild={session.state?.guild} />}
      {sheet === 'satchel' && <MarketSatchel session={session} close={closeSheet} />}
      {sheet === 'settings' && <MarketSettings session={session} close={closeSheet} firstPerson={firstPerson}
        toggleFirstPerson={() => setFirstPerson((enabled) => !enabled)} />}
      {sheet === 'map' && <MarketMapPanel samplePlayer={samplePlayer} waypoint={waypoint} close={closeSheet} follow={followMap} />}
      {station && <section className={styles.panel} aria-labelledby="market-counter"
        data-station={station.id} data-shop-workspace={shopWorkspace || undefined}
        data-owner-workspace={Boolean(legacy || visiting?.mine && visiting.status === 'active') || undefined} hidden={Boolean(sheet)}>
        <header>
          <div className={styles.counterTitle}>
            <span className={styles.counterMark}><MarketIcon name={marketStationIcon(station.id)} /></span>
            <div><p className={styles.kicker}>{station.district}</p><h2 id="market-counter">{station.service}</h2>
              {shopName && <p className={styles.shopName}>{shopName}</p>}
            </div>
          </div>
          <SheetClose close={scene.close} />
        </header>
        <div key={session.mode} className={styles.panelBody}>
          {station.kind === 'guild' ? <GuildCounter station={station.id} session={session} onWaypoint={setWaypoint} speak={speak} />
            : station.id === 'bank' ? <TownBank session={session} speak={speak} />
              : station.id === 'rack' ? <FreightRack session={session} speak={speak}><GuildFreightJob session={session} /></FreightRack>
              : station.id === 'faucet' ? <CaravanMint session={session} speak={speak} />
                : <MerchantCounter key={station.id} station={station.id} session={session} speak={speak}
                  markGuild={() => setWaypoint({ ...guildWorkBays['guild-registrar'].publicPoint, label: 'Guild Registrar' })} />}
        </div>
        {!sheet && error}
      </section>}
      {!station || sheet ? error && <div className={styles.toast}>{error}</div> : null}
    </section>
  </main>;
}
