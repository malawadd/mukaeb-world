import { useId, useState } from 'react';
import { guildLicenseFee, type GuildSnapshot } from '../guildProtocol';
import type { MarketMode, MarketSettlement } from '../protocol';
import { guildPitchWaypoint } from './guildLayout';
import { guildOpenWards, guildWardName, guildWardOf, guildWardPitches } from '../guildPitches';
import { Coin, Pin, Receipt, ShopIdentity, type GuildAction, type MarkWaypoint } from './guildUi';
import styles from './guild.module.css';
import { GuildPacking } from './GuildPacking';

type Props = {
  guild: GuildSnapshot; busy: boolean; mode: MarketMode; wallet: string | null;
  act: GuildAction; mark: MarkWaypoint; connect: () => void; preferredPitch?: number; settlement?: MarketSettlement;
};

export function GuildRegistrar({ guild, busy, mode, wallet, act, mark, connect, preferredPitch, settlement }: Props) {
  const [name, setName] = useState('');
  const [chosen, setChosen] = useState(preferredPitch);
  const [ward, setWard] = useState(preferredPitch ? guildWardOf(preferredPitch) : 1);
  const field = useId();
  const { own } = guild;
  const taken = new Map(guild.shops.map((shop) => [shop.pitch, shop.status]));
  const wards = guildOpenWards(guild.shops);
  const activeWard = wards.includes(ward) ? ward : wards[0];
  const liveLimit = guild.licensePitchLimit ?? Infinity;
  const pitch = chosen && guildWardOf(chosen) === activeWard && !taken.has(chosen) && chosen <= liveLimit ? chosen : undefined;
  const migration = own?.id === 'legacy-stall';
  const available = mode === 'fixture' || Boolean(wallet && guild.live);
  const pitches = <div className={styles.stack}>
    <label className={styles.field}>Market ward<select value={activeWard} onChange={(event) => {
      setWard(Number(event.target.value)); setChosen(undefined);
    }}>{wards.map((number) => <option key={number} value={number}>{guildWardName(number)} · Ward {number}</option>)}</select></label>
    <fieldset className={styles.pitches}>
    <legend>Choose a pitch</legend>
    {guildWardPitches(activeWard).map((number) => <button className={styles.pitch} type="button" key={number}
      aria-pressed={pitch === number} disabled={taken.has(number) || number > liveLimit} onClick={() => setChosen(number)}>
      <b>{number}</b><span>{taken.get(number) === 'pending' ? 'Reserved' : taken.has(number) ? 'Taken' : number > liveLimit ? 'Unissued' : 'Vacant'}</span>
    </button>)}
    </fieldset>
    {guildWardPitches(activeWard)[0] > liveLimit && <small>Expanded Sepolia wards await registrar deployment.</small>}
  </div>;

  if (own) return <div className={styles.stack}>
    <div className={styles.emblem} data-state={own.status}>
      <div><span>{own.status === 'pending' ? migration ? 'Migration pending' : 'Registration pending' : 'Licensed stall'}</span><strong>{own.name}</strong></div>
      <b>{own.pitch ? `Pitch ${own.pitch}` : 'Caravan Stall'}</b>
    </div>
    <ShopIdentity shop={own} />
    {own.status === 'active' && own.pitch !== null && <GuildPacking shop={own} act={act} busy={busy} canTrade={available} />}
    {own.status === 'pending' ? <>
      <p className={styles.note}>{migration ? 'The Guild is moving your existing stall without a new license fee.'
        : 'Your pitch is reserved while the Guild verifies its shop and clerk names.'}</p>
      {settlement?.message && <p className={styles.note}>{settlement.message}</p>}
      {!migration && own.refundableAt && <p className={styles.note}>Escrow can be reclaimed after {new Date(own.refundableAt).toLocaleString()}.</p>}
      <div className={styles.row}>
        <button className={styles.primary} type="button" disabled={busy || !available || !own.licenseId}
          onClick={() => own.licenseId && void act({ type: 'registration', id: own.licenseId })}>
          {migration ? 'Resume migration' : 'Resume registration'}
        </button>
        {!migration && Boolean(own.refundableAt && own.refundableAt <= Date.now()) &&
          <button className={styles.small} type="button" disabled={busy || !available || !own.licenseId}
            onClick={() => own.licenseId && void act({ type: 'refund', id: own.licenseId })}>Reclaim license fee</button>}
        {settlement?.receipts?.map((receipt) => <Receipt key={receipt.reference} receipt={receipt} />)}
      </div>
    </> : migration && own.pitch === null ? <>
      <p className={styles.note}>Your Caravan Stall license is on file. Choose a Guild Court pitch to move in.</p>
      {pitches}
      <button className={styles.primary} type="button" disabled={busy || !available || !pitch}
        onClick={() => pitch && void act({ type: 'migrate', id: crypto.randomUUID(), pitch })}>Move my stall</button>
    </> : <Pin waypoint={own.pitch ? guildPitchWaypoint(own.pitch, own.name) : undefined} mark={mark}>Mark my stall</Pin>}
  </div>;

  return <form className={styles.stack} onSubmit={(event) => {
    event.preventDefault();
    if (pitch && name.trim()) void act({ type: 'license', id: crypto.randomUUID(), name: name.trim(), pitch });
  }}>
    <div className={styles.emblem}>
      <div><span>One-time license</span><strong>Open a shop</strong></div>
      <Coin coin="GLASS" amount={guildLicenseFee} />
    </div>
    {pitches}
    <label className={styles.field} htmlFor={field}>Shop name
      <input id={field} placeholder="Copper Dune" value={name} onChange={(event) => setName(event.target.value)}
        required minLength={3} maxLength={32} />
    </label>
    {mode === 'testnet' && <p className={styles.note}>The 10 GLASS fee stays in escrow until both ENS names verify.</p>}
    {mode === 'testnet' && !wallet
      ? <button type="button" className={styles.primary} disabled={busy} onClick={connect}>Connect wallet</button>
      : <button className={styles.primary} disabled={busy || !available || !pitch || name.trim().length < 3}
        type="submit">Buy license · {guildLicenseFee} GLASS</button>}
  </form>;
}
