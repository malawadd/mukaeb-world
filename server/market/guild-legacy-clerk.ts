import { MarketError, type MarketBook } from './book';
import type { MarketMode } from '../../src/market/protocol';
import { guildJournal } from './guild-book';
import { shiftUnavailable } from './guild-payroll';
import { syncLegacyStall } from './guild-registration';

export function legacyShiftIssue(book: MarketBook, mode: MarketMode) {
  const guild = guildJournal(book, mode);
  syncLegacyStall(book, guild);
  const shop = guild.shops['legacy-stall'];
  if (!shop || !book.stall || shop.owner !== book.stall.owner) return 'Visit the Guild to register this stall.';
  if (shop.pitch || shop.packed) return 'Visit the Guild to manage this stall at its registered pitch.';
  return shiftUnavailable(shop, Date.now());
}

export function requireLegacyClerk(book: MarketBook, mode: MarketMode) {
  const issue = legacyShiftIssue(book, mode);
  if (issue) throw new MarketError(issue);
}
