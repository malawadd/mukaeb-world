import { guildCatalog, type GuildSnapshot } from '../guildProtocol';
import styles from '../marketHud.module.css';

const notices = [
  'Selling cargo? Bring a sample to the board.',
  'Caravans eastbound, check your filter before you leave.',
];

export function GuildCry({ call, guild }: { call: number; guild?: GuildSnapshot }) {
  const orders = guild?.orders.filter((order) => order.available > 0 && (!order.expiresAt || order.expiresAt > Date.now())) ?? [];
  const order = orders[call % orders.length];
  const shop = guild?.shops.find(({ id }) => id === order?.shopId);
  const line = order && shop
    ? `${shop.name} ${order.side === 'bid' ? 'needs' : 'has'} ${order.available} × ${guildCatalog[order.item].name.toLowerCase()} at ${order.price} ${order.coin} apiece.`
    : notices[call % notices.length];
  return <aside aria-label="Tavi the Crier" className={styles.guildCry}>
    <strong>Tavi the Crier</strong>
    <span>{line}</span>
  </aside>;
}
