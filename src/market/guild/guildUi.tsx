import type { ReactNode } from 'react';
import { guildCatalog, type GuildCommand, type GuildItem, type GuildShop } from '../guildProtocol';
import { MarketIcon } from '../marketHudIcons';
import { isMarketSpecialist, marketSpecialists } from '../marketSpecialists';
import { marketDefinition, type MarketCoin, type MarketReceipt, type MarketResponse } from '../protocol';
import { guildFreight, guildPitchWaypoint, type MarketWaypoint } from './guildLayout';
import styles from './guild.module.css';

export type GuildAction = (action: GuildCommand) => Promise<MarketResponse | undefined>;
export type MarkWaypoint = (waypoint: MarketWaypoint) => void;
export const guildItems = Object.keys(guildCatalog) as GuildItem[];
export const townCoins: readonly MarketCoin[] = ['GLASS', 'WIND'];

export function acquisitionWaypoint(item: GuildItem): MarketWaypoint {
  if (guildCatalog[item].source === guildFreight.label) return guildFreight;
  const district = item === 'salt-crate' ? 'windscar' : 'glasswind';
  return { ...marketDefinition.positions[district], label: guildCatalog[item].source };
}

export function shopWaypoint(shop: GuildShop): MarketWaypoint | undefined {
  if (shop.pitch) return guildPitchWaypoint(shop.pitch, shop.name);
  if (isMarketSpecialist(shop.id)) {
    const { x, z } = marketSpecialists[shop.id];
    return { x, z, label: shop.name };
  }
  if (shop.id === 'legacy-stall') return { ...marketDefinition.positions.stall, label: shop.name };
  const district = shop.id.includes('glasswind') ? 'glasswind' : shop.id.includes('windscar') ? 'windscar' : null;
  return district ? { ...marketDefinition.positions[district], label: shop.name } : undefined;
}

export function Pin({ waypoint, mark, children }: { waypoint?: MarketWaypoint; mark: MarkWaypoint; children?: ReactNode }) {
  return waypoint && <button type="button" className={styles.small} onClick={() => mark(waypoint)}>
    <MarketIcon name="target" />{children ?? 'Mark on map'}
  </button>;
}

export function Coin({ coin, amount }: { coin: MarketCoin; amount: number | string }) {
  return <span className={styles.coin} data-coin={coin}><MarketIcon name="coin" />
    <strong>{amount}</strong><small>{coin}</small></span>;
}

export function Item({ item }: { item: GuildItem }) {
  return <span className={styles.item} data-item={item}>
    <span aria-hidden="true">{guildCatalog[item].symbol}</span>{guildCatalog[item].name}
  </span>;
}

export function CoinPicker({ coin, change }: { coin: MarketCoin; change: (coin: MarketCoin) => void }) {
  return <select aria-label="Currency" value={coin} onChange={(event) => change(event.target.value as MarketCoin)}>
    {townCoins.map((value) => <option key={value}>{value}</option>)}
  </select>;
}

export function Receipt({ receipt, children }: { receipt?: MarketReceipt; children?: ReactNode }) {
  if (!receipt) return null;
  try {
    if (new URL(receipt.url).protocol !== 'https:') return null;
  } catch { return null; }
  return <a className={styles.receipt} href={receipt.url} target="_blank" rel="noreferrer">{children ?? 'Receipt'} ↗</a>;
}

export function ShopIdentity({ shop }: { shop: GuildShop }) {
  const entries = [
    ['Shop ENS', shop.ens], ['Clerk ENS', shop.clerkEns], ['Payment vault', shop.vault], ['Clerk signer', shop.signer],
  ].filter((entry): entry is [string, string] => Boolean(entry[1]));
  if (!entries.length && !shop.receipts?.length) return null;
  return <details className={styles.details}>
    <summary>Registration details</summary>
    <dl>{entries.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
    <div className={styles.row}>{shop.receipts?.map((receipt) => <Receipt key={receipt.reference} receipt={receipt} />)}</div>
  </details>;
}
