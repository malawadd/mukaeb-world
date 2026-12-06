import { useEffect, useState } from 'react';
import type { MukaebAppearance } from '../character/appearance';
import { LabWorldControls } from '../integration-lab/LabWorldControls';
import { usePlazaScene } from '../integration-lab/useLabScene';
import { useControls } from '../playground/controls';
import play from '../playground/playground.module.css';
import { Facts, Settlement, trimAddress } from './marketControls';
import { marketArt } from './marketArt';
import { createMarketWorld, marketPlace, stepMarket } from './marketWorld';
import { MerchantCounter } from './MerchantCounter';
import { TownBank } from './TownBank';
import { useMarketSession, type MarketSession } from './useMarketSession';
import styles from './market.module.css';

const marketModel = { create: createMarketWorld, step: stepMarket, art: marketArt, attributes: 'market' } as const;

function objective(state: MarketSession['state']) {
  if (state?.delivered) return { title: 'Caravan cleared', text: 'The east road is open. Your stall is ready for a new trade.' };
  if (state?.bag['storm-filter']) return { title: 'Delivery ready', text: 'Take the storm filter to the freight keeper.' };
  if (state?.stock['storm-filter']) return { title: 'Fresh stock in Glasswind', text: 'Ask the outfitter for a filter. The shop takes Glasswind Seals.' };
  return { title: 'Freight held at the court', text: 'The caravan needs a storm filter. Talk to the Glasswind outfitter.' };
}

function WalletStatus({ session, onJournal }: { session: MarketSession; onJournal: () => void }) {
  const { mode, state, busy } = session;
  const wallet = state?.wallet;
  return <div className={styles.wallet}>
    <div className={styles.coins} aria-label="Purse">
      <span><i className={styles.wind} aria-hidden="true" /><b>{state?.balances.WIND ?? '—'}</b> WIND</span>
      <span><i className={styles.glass} aria-hidden="true" /><b>{state?.balances.GLASS ?? '—'}</b> GLASS</span>
    </div>
    <div className={styles.buttons}>
      <div className={styles.mode} role="group" aria-label="Market mode">
        <button type="button" aria-pressed={mode === 'fixture'} disabled={busy} onClick={() => session.changeMode('fixture')}>Fixture</button>
        <button type="button" aria-pressed={mode === 'testnet'} disabled={busy} onClick={() => session.changeMode('testnet')}>Testnet</button>
      </div>
      {mode === 'testnet' && <button type="button" disabled={busy}
        onClick={() => void (wallet ? session.disconnect() : session.connect())}>{wallet ? `Disconnect ${trimAddress(wallet)}` : 'Connect wallet'}</button>}
      <button type="button" onClick={onJournal}>Ledger</button>
    </div>
  </div>;
}

function FreightRack({ session, speak }: { session: MarketSession; speak: (line: string) => void }) {
  const [reply, setReply] = useState('');
  const { state, busy } = session;
  const stock = state?.stock['storm-filter'] ?? 0;
  const held = state?.bag['storm-filter'] ?? 0;
  return <>
    <p className={styles.narrative}>“One storm filter and I can clear the caravan. The replacement comes through Glasswind.”</p>
    <Facts items={[['Departure', state?.delivered ? 'Cleared' : 'Held'], ['Glasswind stock', stock], ['Filters in your bag', held]]} />
    <button className={styles.primary} type="button" disabled={!held || busy || !!state?.delivered} onClick={() => {
      void session.action({ type: 'deliver' }).then((result) => {
        if (result?.message) { setReply(result.message); speak(result.message); }
      });
    }}>Hand over storm filter</button>
    {reply && <p className={styles.notice} role="status">{reply}</p>}
  </>;
}

function Ledger({ session, close }: { session: MarketSession; close: () => void }) {
  const { state, mode } = session;
  return <section className={`${styles.panel} ${styles.ledger}`} aria-label="Market ledger">
    <header><div><p className={styles.eyebrow}>Records</p><h2>Market ledger</h2></div>
      <button type="button" onClick={close}>Close ledger</button></header>
    <p className={styles.hint}>{mode === 'fixture' ? 'Fixture balances and receipts for practice.'
      : 'Town currency uses Ethereum Sepolia. The procurement worker uses Hedera testnet.'}</p>
    {mode === 'testnet' && state?.live.reason && <p className={styles.hint}>{state.live.reason}</p>}
    <Facts items={[['Storm filters', state?.bag['storm-filter'] ?? 0], ['Salt crates', state?.bag['salt-crate'] ?? 0]]} />
    {state?.operations.map((operation) => <Settlement key={operation.id} operation={operation} session={session} />)}
  </section>;
}

export function CaravanExchange({ appearance, onBack }: { appearance: MukaebAppearance; onBack: () => void }) {
  const scene = usePlazaScene(appearance, marketModel);
  const session = useMarketSession();
  const [showLedger, setShowLedger] = useState(false);
  const [line, setLine] = useState<{ key: string; station: typeof scene.open; text: string }>();
  const ready = scene.status === 'ready';
  const station = marketPlace(scene.open);
  const nearby = marketPlace(scene.nearby);
  const controls = useControls(ready && !showLedger, Boolean(station));
  const work = objective(session.state);
  const stocked = !!session.state?.stock['storm-filter'];

  useEffect(() => { scene.input.current = controls; }, [controls, scene.input]);
  useEffect(() => scene.setCargo(stocked), [scene.setCargo, stocked]);
  useEffect(() => {
    if (line?.station === scene.open && scene.open) scene.setDialogue(scene.open, line.key, line.text);
    else scene.setDialogue(undefined, undefined, undefined);
  }, [line, scene.open, scene.setDialogue]);

  const speak = (text: string) => setLine({ key: crypto.randomUUID(), station: scene.open, text });
  return <main className={`${play.playground} ${styles.market}`}>
    <header className={play.bar}>
      <button type="button" className={play.ghost} onClick={onBack}>Title menu</button>
      <h1>Caravan Exchange</h1>
      <div className={play.switcher} role="group" aria-label="Market view">
        <button type="button" aria-pressed={scene.view === 'overhead'} onClick={() => scene.switchView('overhead')}>2.5D</button>
        <button type="button" aria-pressed={scene.view === 'perspective'} onClick={() => scene.switchView('perspective')}>3D</button>
      </div>
    </header>
    <section className={`${play.world} ${styles.square}`} aria-label="Caravan Exchange square"
      data-graphics={scene.status} data-dialogue={Boolean(station)} data-stocked={stocked}>
      <div className={play.canvas} ref={scene.map} aria-hidden="true" />
      <div className={styles.hud}>
        <div className={styles.work} aria-live="polite">
          <p className={styles.eyebrow}><span className={styles.beacon} aria-hidden="true" />Caravan order</p>
          <strong>{work.title}</strong><span>{work.text}</span>
        </div>
        <WalletStatus session={session} onJournal={() => setShowLedger((shown) => !shown)} />
      </div>
      {scene.status === 'loading' && !station && <div className={play.loading} role="status">Opening the market…</div>}
      {scene.status === 'unavailable' && <div className={play.loading}>
        <p role="status">This view could not start.</p>
        <button className={play.ghost} type="button" onClick={scene.retry}>Retry view</button>
      </div>}
      {!station && !showLedger && ready && <LabWorldControls controls={controls} station={nearby} ready={ready} />}
      {session.error && <div className={styles.error} role="alert">{session.error}
        {!session.state && <button type="button" onClick={() => void session.action({ type: 'snapshot' })}>Retry market</button>}
      </div>}
      {showLedger && <Ledger session={session} close={() => setShowLedger(false)} />}
      {station && <section className={styles.panel} aria-labelledby="market-counter" hidden={showLedger}>
        <header><div><p className={styles.eyebrow}>{station.district} · {session.mode === 'fixture' ? 'Fixture' : 'Testnet'}</p>
          <h2 id="market-counter">{station.service}</h2></div><button type="button" onClick={scene.close}>Close</button></header>
        <div key={session.mode} className={styles.panelBody}>
          {station.id === 'bank' ? <TownBank session={session} speak={speak} />
            : station.id === 'rack' ? <FreightRack session={session} speak={speak} />
              : <MerchantCounter key={station.id} station={station.id} session={session} speak={speak} />}
        </div>
      </section>}
    </section>
  </main>;
}
