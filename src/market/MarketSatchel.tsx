import { useState } from 'react';
import { Item } from './guild/guildUi';
import { itemName, MarketCoinMark, MarketItemArt, Settlement, trimAddress } from './marketControls';
import { MarketIcon } from './marketHudIcons';
import type { MarketItem, MarketSnapshot } from './protocol';
import type { MarketSession } from './useMarketSession';
import styles from './market.module.css';

const items: MarketItem[] = ['storm-filter', 'salt-crate'];

export function SheetClose({ close, label = 'Close' }: { close: () => void; label?: string }) {
  return <button className={styles.close} type="button" aria-label={label} onClick={close}>
    <MarketIcon name="close" />
  </button>;
}

export function MarketSatchel({ session, close }: { session: MarketSession; close: () => void }) {
  const [tab, setTab] = useState<'goods' | 'records'>('goods');
  const { state, mode } = session;
  return <section className={`${styles.panel} ${styles.satchel}`} aria-labelledby="market-satchel">
    <header><div><p className={styles.kicker}>Caravan kit</p><h2 id="market-satchel">Satchel</h2></div>
      <SheetClose close={close} label="Close satchel" /></header>
    <div className={styles.tabs} role="group" aria-label="Satchel section">
      <button type="button" aria-pressed={tab === 'goods'} onClick={() => setTab('goods')}>Goods</button>
      <button type="button" aria-pressed={tab === 'records'} onClick={() => setTab('records')}>Ledger</button>
    </div>
    {tab === 'goods' ? <div className={styles.inventory}>
      {items.map((item) => {
        const quantity = (state?.bag[item] ?? 0) + (state?.guild?.inventory[item] ?? 0);
        return <div key={item} className={styles.inventoryItem} data-empty={!quantity}>
          <MarketItemArt item={item} /><strong>{itemName(item)}</strong><span>×{quantity}</span>
        </div>;
      })}
      {(['copper-ore', 'rough-hide', 'glass-sand'] as const).map((item) => {
        const quantity = state?.guild?.inventory[item] ?? 0;
        return quantity > 0 && <div key={item} className={styles.inventoryItem}>
          <Item item={item} /><span>×{quantity}</span>
        </div>;
      })}
    </div> : <div aria-label="Market ledger" role="region">
      <p className={styles.muted}>{mode === 'fixture' ? 'Practice records' : 'Sepolia · Hedera testnet'}</p>
      {state?.operations.length ? state.operations.map((operation) =>
        <Settlement key={operation.id} operation={operation} session={session} />)
        : <p className={styles.muted}>No trade records yet.</p>}
    </div>}
  </section>;
}

type SettingsSession = Pick<MarketSession, 'mode' | 'state' | 'busy' | 'changeMode' | 'connect' | 'disconnect' | 'testnetAvailable'>;

export function MarketSettings({ session, close, firstPerson, toggleFirstPerson }: {
  session: SettingsSession; close: () => void; firstPerson: boolean; toggleFirstPerson: () => void;
}) {
  const { mode, state, busy, testnetAvailable } = session;
  const wallet = state?.wallet;
  return <section className={`${styles.panel} ${styles.settings}`} aria-labelledby="market-settings">
    <header><div><p className={styles.kicker}>Caravan Exchange</p><h2 id="market-settings">Market settings</h2></div>
      <SheetClose close={close} label="Close settings" /></header>
    <button type="button" role="switch" aria-checked={firstPerson} className={styles.cameraToggle} onClick={toggleFirstPerson}>
      First-person conversations <span aria-hidden="true">{firstPerson ? 'On' : 'Off'}</span>
    </button>
    <div className={styles.tabs} role="group" aria-label="Market mode">
      <button type="button" aria-pressed={mode === 'fixture'} disabled={busy} onClick={() => session.changeMode('fixture')}>Practice</button>
      <button type="button" aria-pressed={mode === 'testnet'} disabled={busy || !testnetAvailable} onClick={() => session.changeMode('testnet')}>Testnet</button>
    </div>
    {mode === 'fixture' ? <p className={styles.muted}>{testnetAvailable ? 'Trade with practice coins without a wallet.'
      : state?.live.reason ?? 'Testnet is unavailable in this session.'}</p>
      : <>
        <p className={styles.muted}>Testnet trades use Sepolia. The procurement worker uses Hedera testnet.</p>
        <button type="button" className={styles.primary} disabled={busy}
          onClick={() => void (wallet ? session.disconnect() : session.connect())}>
          {wallet ? `Disconnect ${trimAddress(wallet)}` : 'Connect wallet'}
        </button>
        {state?.live.reason && <p className={styles.muted}>{state.live.reason}</p>}
      </>}
    <div className={styles.settingsCoins}>
      {(['WIND', 'GLASS'] as const).map((coin) => <span key={coin}>
        <MarketCoinMark coin={coin} /> {state?.balances[coin] ?? '—'} {coin}
      </span>)}
    </div>
  </section>;
}

function rackLine(state: MarketSnapshot | null) {
  if (state?.delivered) return 'The caravan is cleared for the east road.';
  if (state?.bag['storm-filter']) return 'That’s the filter. We can fit it now.';
  return 'The caravan needs a storm filter.';
}

export function FreightRack({ session, speak }: { session: MarketSession; speak: (line: string) => void }) {
  const [reply, setReply] = useState('');
  const { state, busy } = session;
  return <div className={styles.freight}>
    <div className={styles.freightArt}><MarketItemArt item="storm-filter" /></div>
    <div><p className={styles.freightLine}>{reply || rackLine(state)}</p>
      {Boolean(state?.bag['storm-filter']) && !state?.delivered && <button className={styles.primary} type="button" disabled={busy} onClick={() => {
        void session.action({ type: 'deliver' }).then((result) => {
          if (result?.message) { setReply(result.message); speak(result.message); }
        });
      }}>Hand over storm filter</button>}
    </div>
  </div>;
}
