import { clerkShiftMs, clerkShiftWage, type GuildPayAction, type GuildShiftAction } from '../../src/market/guildProtocol';
import type { MarketMode, MarketReceipt } from '../../src/market/protocol';
import { MarketError, player, unit, type MarketBook } from './book';
import { guildJournal, ownedShop, requestOnce, type GuildShopState } from './guild-book';

export function shiftUnavailable(shop: GuildShopState, now: number) {
  if (shop.packed) return 'Reopen your packed stall before assigning work.';
  if (shop.owner.startsWith('guild:')) return;
  if (!shop.payroll?.last || shop.payroll.last.endsAt <= now) return 'Hire the clerk for a paid shift before assigning work.';
  if (shop.payroll.paused) return 'Resume the paid clerk shift before assigning work.';
}

export function requireClerkShift(shop: GuildShopState, now: number) {
  const reason = shiftUnavailable(shop, now);
  if (reason) throw new MarketError(reason);
}

export function checkNextShift(shop: GuildShopState, action: GuildPayAction, now: number) {
  const last = shop.payroll?.last;
  if ((last?.period ?? 0) + 1 !== action.period || last && last.endsAt > now) {
    throw new MarketError('Refresh payroll. A new shift can begin when the paid shift ends.');
  }
  if (shop.payroll?.pending && shop.payroll.pending !== action.id) throw new MarketError('Reopen the existing salary payment.');
}

export function recordShift(shop: GuildShopState, action: GuildPayAction, now: number, receipt?: MarketReceipt) {
  checkNextShift(shop, action, now);
  shop.payroll = {
    totalPaid: (shop.payroll?.totalPaid ?? 0) + clerkShiftWage, paused: Boolean(shop.packed),
    last: { id: action.id, period: action.period, startedAt: now, endsAt: now + clerkShiftMs, wage: clerkShiftWage, receipt },
  };
}

export function payPracticeClerk(book: MarketBook, owner: string, action: GuildPayAction, now: number) {
  const guild = guildJournal(book, 'fixture', now);
  const shop = ownedShop(guild, owner);
  if (!requestOnce(guild, owner, action.id, action)) return 'This shift’s salary is already recorded.';
  if (shop.packed) throw new MarketError('Reopen your packed stall before hiring the clerk.');
  checkNextShift(shop, action, now);
  const purse = player(book, owner, 'fixture').coins;
  if (purse.WIND < clerkShiftWage * unit) throw new MarketError('Your purse needs 1 WIND to pay this shift.');
  purse.WIND -= clerkShiftWage * unit;
  recordShift(shop, action, now);
  return 'Salary paid. Your clerk is on duty for 24 hours.';
}

export function setShiftPaused(book: MarketBook, mode: MarketMode, owner: string, action: GuildShiftAction, now: number) {
  const guild = guildJournal(book, mode, now);
  const shop = ownedShop(guild, owner);
  const payroll = shop.payroll;
  if (!requestOnce(guild, owner, action.id, action)) return 'This shift instruction is already recorded.';
  if (shop.packed && action.type === 'resume-shift') throw new MarketError('Reopen your packed stall before resuming a shift.');
  if (!payroll?.last || payroll.last.period !== action.period || payroll.last.endsAt <= now) {
    throw new MarketError('Select a current paid shift first.');
  }
  payroll.paused = action.type === 'pause-shift';
  return payroll.paused ? 'Clerk duties paused. The paid shift keeps its end time.' : 'Your clerk is back on duty.';
}
