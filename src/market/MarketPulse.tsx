import { useEffect, useState } from 'react';
import { GuildItemArt } from './guild/GuildItemArt';
import { shopWaypoint, type MarkWaypoint } from './guild/guildUi';
import { guildCatalog, type GuildSnapshot } from './guildProtocol';
import { MarketIcon } from './marketHudIcons';
import styles from './marketHud.module.css';

type Props = { guild: GuildSnapshot; mark: MarkWaypoint; history: () => void };

export function MarketPulse({ guild, mark, history }: Props) {
  const [turn, setTurn] = useState(0);
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (held) return;
    const timer = window.setInterval(() => setTurn((index) => index + 1), 8_000);
    return () => window.clearInterval(timer);
  }, [held]);

  const own = guild.own;
  const now = Date.now();
  const sales = guild.fills.filter((entry) => now - entry.at < 24_000);
  const mine = own && sales.find((entry) => [entry.buyerShopId, entry.sellerShopId, entry.shopId].includes(own.id));
  const fill = mine ?? sales[0];
  const orders = guild.orders.filter((entry) => entry.available > 0 && (!entry.expiresAt || entry.expiresAt > now) && entry.shopId !== own?.id);
  const order = orders.find((entry) => entry.id.startsWith('caravan-')) ?? orders[turn % orders.length];
  const shop = order && guild.shops.find((entry) => entry.id === order.shopId);
  const target = !fill && shop ? shopWaypoint(shop) : undefined;
  const event = fill ?? order;
  if (!event || (!fill && !target)) return null;
  const sold = mine && (mine.sellerShopId ? mine.sellerShopId === own?.id : mine.side === 'ask');
  const label = mine ? (sold ? 'Your shop sold' : 'Your shop bought') : fill ? `${fill.buyerName ?? 'Caravanner'} bought`
    : `${shop?.name} · ${order.side === 'bid' ? 'Buying' : 'Selling'}`;
  const item = guildCatalog[event.item].name;
  return <button type="button" className={styles.pulse} data-trade={Boolean(fill)}
    onMouseEnter={() => setHeld(true)} onMouseLeave={() => setHeld(false)}
    onFocus={() => setHeld(true)} onBlur={() => setHeld(false)}
    aria-label={target ? `${label} ${item}, mark on map` : `${label} ${item}, see market movements`}
    onClick={() => target ? mark(target) : history()}>
    <GuildItemArt item={event.item} className={styles.pulseArt} />
    <span><small>{label}</small>
      <strong>{item} ×{fill ? fill.quantity : order.available}</strong>
      <span>{event.price} {event.coin} each</span></span>
    <MarketIcon name={fill ? 'movement' : 'target'} />
  </button>;
}
