import type { GuildCommand } from '../../src/market/guildProtocol';
import type { MarketMode } from '../../src/market/protocol';
import { MarketError, reserved, type MarketBook } from './book';
import { guildJournal, ownedShop, requestOnce } from './guild-book';
import { orderOpen, reservesBalance } from './guild-orders';

export function packGuildStall(book: MarketBook, mode: MarketMode, owner: string,
  action: Extract<GuildCommand, { type: 'pack-stall' | 'reopen-stall' }>, now: number) {
  const guild = guildJournal(book, mode, now);
  const shop = ownedShop(guild, owner);
  if (!shop.pitch) throw new MarketError('Move into a licensed pitch first.');
  const packing = action.type === 'pack-stall';
  if (requestOnce(guild, owner, action.id, action) && Boolean(shop.packed) !== packing) {
    if (packing) {
      const pending = Object.values(guild.orders).some((order) => order.shopId === shop.id &&
        (orderOpen(order, now) || reservesBalance(order, mode, now) || order.pending && !order.closed));
      const filling = Object.values(guild.reservations).some((fill) =>
        (fill.actorShopId === shop.id || guild.orders[fill.orderId]?.shopId === shop.id) &&
        (fill.phase === 'issued' || fill.phase === 'reserved' && fill.expiresAt > now));
      if (pending || filling || shop.legacy && reserved(book, 'stall', now)) {
        throw new MarketError('Close open orders and settle reserved trades before packing your stall.');
      }
      const goal = shop.clerkGoalId ? guild.clerkGoals?.[shop.clerkGoalId] : undefined;
      if (goal?.pending || goal?.goal?.status === 'running') throw new MarketError('Pause the clerk goal and settle its work before packing.');
      if ((shop.payroll?.last?.endsAt ?? 0) > now && !shop.payroll?.paused) {
        throw new MarketError('Pause the paid shift or wait for it to end before packing.');
      }
    }
    shop.packed = packing;
  }
  return shop.packed ? 'Stall packed. Your pitch, stock and treasury are held for you.' : 'Your stall is open at its original pitch.';
}
