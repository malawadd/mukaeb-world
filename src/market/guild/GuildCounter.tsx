import { useEffect, useState } from 'react';
import { recoverMarketHash } from '../client';
import { useExpiry } from '../marketControls';
import type { MarketSettlement } from '../protocol';
import type { MarketSession } from '../useMarketSession';
import { GuildClerkWelcome } from './GuildClerkWelcome';
import { guildDeskClerks, isGuildDesk } from './guildDeskClerks';
import { guildPlaces, guildWorkBays, type GuildStation } from './guildLayout';
import { GuildOrders } from './GuildOrders';
import { GuildDirectory, GuildLedger } from './GuildRecords';
import { GuildRegistrar } from './GuildRegistrar';
import { GuildShopkeeper } from './GuildShopkeeper';
import { Item, Pin, Receipt, ShopIdentity, type GuildAction, type MarkWaypoint } from './guildUi';
import styles from './guild.module.css';

const registrarWaypoint = { ...guildWorkBays['guild-registrar'].publicPoint, label: 'Guild Registrar' };

export function GuildCounter({ station, session, onWaypoint, speak }: {
  station: GuildStation; session: MarketSession; onWaypoint: MarkWaypoint; speak?: (line: string) => void;
}) {
  const [notice, setNotice] = useState('');
  const state = session.state;
  const guild = state?.guild;
  const clerk = isGuildDesk(station) ? <GuildClerkWelcome station={station} /> : null;
  useEffect(() => {
    if (isGuildDesk(station)) speak?.(guildDeskClerks[station].welcome);
  }, [speak, station]);
  const ownRegistration = guild?.own?.status === 'pending' ? guild.own.licenseId : undefined;
  const pending = state?.operations.filter((operation) => operation.kind === 'guild'
    && (operation.status === 'pending' || operation.status === 'ready')
    && (station !== 'guild-registrar' || operation.id !== ownRegistration)) ?? [];
  function announce(message?: string) {
    setNotice(message ?? '');
    if (message) speak?.(message);
  }
  const act: GuildAction = async (action) => {
    const response = await session.action({ type: 'guild', action });
    const settlement = response?.settlement;
    if (settlement?.status === 'ready' && settlement.transactions?.length
      && (settlement.hash || recoverMarketHash(settlement.id) || !settlement.expiresAt || settlement.expiresAt > Date.now())) {
      const settled = await session.settle(settlement);
      announce(settled?.message ?? settled?.settlement?.message ?? settlement.message);
      return settled ?? response;
    }
    announce(response?.message ?? settlement?.message);
    return response;
  };

  if (!guild) return <div className={styles.stack}>{clerk}<p className={styles.note}>The Guild is checking its books.</p>
    <button type="button" className={styles.small} disabled={session.busy}
      onClick={() => void session.action({ type: 'snapshot' })}>Refresh Guild</button></div>;

  const mark: MarkWaypoint = (waypoint) => {
    onWaypoint(waypoint);
    setNotice(`${waypoint.label} marked on your map.`);
  };
  const { busy, mode } = session;
  const canTrade = mode === 'fixture' || Boolean(state.wallet && guild.live);
  const pitch = guildPlaces.find((place) => place.id === station)?.pitch;
  const shop = pitch ? guild.shops.find((entry) => entry.pitch === pitch) : undefined;
  const registrar = <GuildRegistrar guild={guild} busy={busy} mode={mode} wallet={state.wallet}
    act={act} mark={mark} connect={() => void session.connect()} preferredPitch={pitch}
    settlement={state.operations.find((operation) => operation.id === ownRegistration)} />;

  return <div className={styles.guild}>
    <div className={styles.session}>
      <span>{mode === 'fixture' ? 'Practice ledger' : 'Sepolia ledger'}</span>
      {mode === 'testnet' && !state.wallet && station !== 'guild-registrar' &&
        <button type="button" className={styles.small} onClick={() => void session.connect()} disabled={busy}>Connect wallet</button>}
    </div>
    {clerk}
    {mode === 'testnet' && !guild.live && guild.reason && <p className={styles.notice}>{guild.reason}</p>}
    {station === 'guild-registrar' ? <>{registrar}
      {guild.own?.status === 'active' && guild.own.pitch === null &&
        <GuildShopkeeper shop={guild.own} guild={guild} act={act} busy={busy} mode={mode} canTrade={canTrade} />}
    </> : station === 'guild-directory' ? <GuildDirectory guild={guild} mark={mark} />
      : station === 'guild-board' ? <GuildOrders guild={guild} act={act} busy={busy} canTrade={canTrade} mark={mark} />
        : station === 'guild-ledger' ? <GuildLedger guild={guild} />
          : shop ? <div className={styles.stack}>
            <div className={styles.emblem} data-state={shop.status}>
              <div><span>{shop.agent}</span><strong>{shop.name}</strong></div>
              <b>{shop.status === 'pending' ? 'Pending' : 'Open'}</b>
            </div>
            <ShopIdentity shop={shop} />
            {guild.own?.id === shop.id && guild.own.status === 'active' ?
              <GuildShopkeeper shop={guild.own} guild={guild} act={act} busy={busy} mode={mode} canTrade={canTrade} />
              : shop.status === 'active' ? <GuildOrders shop={shop} guild={guild} act={act} busy={busy} canTrade={canTrade} mark={mark} />
                : shop.mine && <Pin waypoint={registrarWaypoint} mark={mark}>Resume at Registrar</Pin>}
          </div> : <div className={styles.stack}>
            <div className={styles.emblem}><div><span>Guild Court</span><strong>Vacant pitch</strong></div><b>Pitch {pitch}</b></div>
            <Pin waypoint={registrarWaypoint} mark={mark} />
            <p className={styles.note}>The Registrar handles stall licenses inside the Guild.</p>
          </div>}
    {pending.length > 0 && <details className={styles.details}>
      <summary>Pending Guild actions · {pending.length}</summary>
      <div className={styles.stack}>{pending.map((operation) => <PendingAction key={operation.id} operation={operation}
        session={session} mark={mark} registration={operation.id === ownRegistration} />)}</div>
    </details>}
    {notice && <p className={styles.notice} role="status">{notice}</p>}
  </div>;
}

function PendingAction({ operation, session, mark, registration }: {
  operation: MarketSettlement; session: MarketSession; mark: MarkWaypoint; registration: boolean;
}) {
  const seconds = useExpiry(operation.expiresAt);
  const hash = operation.hash ?? recoverMarketHash(operation.id);
  const expired = !hash && operation.expiresAt !== undefined && seconds === 0;
  const canSign = !hash && !expired && operation.status === 'ready'
    && Boolean(session.state?.guild?.live && operation.transactions?.length);
  const wallet = session.state?.wallet;
  const fallback = expired ? 'The signing window closed. The Guild checks the original payment before releasing the reservation.' : operation.message;
  return <article className={styles.order}>
    <p className={styles.note}>{fallback}</p>
    <div className={styles.row}>
      {registration ? <Pin waypoint={registrarWaypoint} mark={mark}>Resume at Registrar</Pin>
        : (hash || canSign) && wallet
          ? <button type="button" className={styles.small} disabled={session.busy} onClick={() => void session.settle(operation)}>
            {hash ? 'Check receipt' : 'Sign with wallet'}
          </button>
          : <button type="button" className={styles.small} disabled={session.busy}
            onClick={() => void session.action({ type: 'snapshot' })}>Refresh status</button>}
      {operation.receipts?.map((receipt) => <Receipt key={receipt.reference} receipt={receipt} />)}
    </div>
  </article>;
}

export function GuildFreightJob({ session }: { session: MarketSession }) {
  const guild = session.state?.guild;
  if (!guild) return null;
  return <section className={styles.freightJob} aria-label="Guild freight job">
    <h3>Guild freight job</h3>
    {guild.freightClaimed ? <p className={styles.note}>Starter cargo collected.</p> : <>
      <p className={styles.note}>Take a salvaged freight lot into the market.</p>
      <div className={styles.row}>
        <Item item="copper-ore" /><Item item="rough-hide" /><Item item="glass-sand" />
      </div>
      {session.mode === 'testnet' && !session.state?.wallet
        ? <button type="button" disabled={session.busy} className={styles.primary}
          onClick={() => void session.connect()}>Connect wallet to collect cargo</button>
        : <button type="button" disabled={session.busy} className={styles.primary}
          onClick={() => void session.action({ type: 'guild', action: { type: 'freight', id: crypto.randomUUID() } })}>Collect starter cargo</button>}
    </>}
  </section>;
}
