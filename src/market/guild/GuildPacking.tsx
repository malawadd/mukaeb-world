import type { GuildOwnedShop } from '../guildProtocol';
import type { GuildAction } from './guildUi';
import styles from './guild.module.css';

type Props = { shop: GuildOwnedShop; act: GuildAction; busy: boolean; canTrade: boolean };

export function GuildPacking({ shop, act, busy, canTrade }: Props) {
  if (shop.status !== 'active' || !shop.pitch) return null;
  return <div className={styles.stack}>
    <p className={styles.note}>{shop.packed
      ? `Your stall is packed. Pitch ${shop.pitch}, its stock and its treasury are reserved for you.`
      : 'Pack your stall between trading days. Your license keeps this pitch, your goods and your clerk.'}</p>
    <button className={styles.small} type="button" disabled={busy || !canTrade}
      onClick={() => void act({ type: shop.packed ? 'reopen-stall' : 'pack-stall', id: crypto.randomUUID() })}>
      {shop.packed ? 'Reopen stall' : 'Pack stall'}
    </button>
  </div>;
}
