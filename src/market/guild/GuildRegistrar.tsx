import { useId, useState } from 'react';
import { guildLicenseFee, type GuildSnapshot } from '../guildProtocol';
import type { MarketMode, MarketSettlement } from '../protocol';
import { guildPitchWaypoint, guildPitches } from './guildLayout';
import { Coin, Pin, Receipt, ShopIdentity, type GuildAction, type MarkWaypoint } from './guildUi';
import styles from './guild.module.css';

type Props = {
  guild: GuildSnapshot; busy: boolean; mode: MarketMode; wallet: string | null;
  act: GuildAction; mark: MarkWaypoint; connect: () => void; preferredPitch?: number; settlement?: MarketSettlement;
};

export function GuildRegistrar({ guild, busy, mode, wallet, act, mark, connect, preferredPitch, settlement }: Props) {
  const [name, setName] = useState('');
  const [chosen, setChosen] = useState(preferredPitch);
  const field = useId();
  const { own } = guild;
  const taken = new Map(guild.shops.map((shop) => [shop.pitch, shop.status]));
  const pitch = chosen && !taken.has(chosen) ? chosen : undefined;
  const migration = own?.id === 'legacy-stall';
  const available = mode === 'fixture' || Boolean(wallet && guild.live);
  const pitches = <fieldset className={styles.pitches}>
    <legend>Choose a pitch</legend>
    {guildPitches.map(({ pitch: number }) => <button className={styles.pitch} type="button" key={number}
      aria-pressed={pitch === number} disabled={taken.has(number ?? null)} onClick={() => setChosen(number)}>
      <b>{number}</b><span>{taken.get(number ?? null) === 'pending' ? 'Reserved' : taken.has(number ?? null) ? 'Taken' : 'Vacant'}</span>
    </button>)}
  </fieldset>;

  if (own) return <div className={styles.stack}>
    <div className={styles.emblem} data-state={own.status}>
      <div><span>{own.status === 'pending' ? migration ? 'Migration pending' : 'Registration pending' : 'Licensed stall'}</span><strong>{own.name}</strong></div>
      <b>{own.pitch ? `Pitch ${own.pitch}` : 'Caravan Stall'}</b>
    </div>
    <ShopIdentity shop={own} />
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
