import { guildLicenseFee as licensePrice, type GuildCommand, type GuildFill, type GuildMandate, type GuildOrder, type GuildSalePlan,
  type GuildServiceReceipt, type GuildShop } from '../../src/market/guildProtocol';
import type { MarketCoin, MarketHex, MarketMode, MarketReceipt } from '../../src/market/protocol';
import { MarketError, unit, type MarketBook } from './book';
import type { GuildStock } from './guild-inventory';
import type { GuildGoalRecord } from './guild-goals';
import type { WorldHistory } from './world-history';
import { openSpecialistShops } from './guild-specialists';
import type { GuildPayrollState } from '../../src/market/guildProtocol';

export const day = 86_400_000;
export const sevenDays = 7 * day;
export const guildLicenseFee = licensePrice * unit;
export const guildNpcOwner = 'guild:glasswind';
export const guildCoins = ['WIND', 'GLASS'] as const;

export type GuildShopState = Omit<GuildShop, 'mine'> & {
  owner: string;
  stock: GuildStock;
  funds: Record<MarketCoin, number>;
  mandate: GuildMandate;
  mandateApproved?: boolean;
  mandateDay: number;
  usedBudget: Record<MarketCoin, number>;
  balanceBlock?: string;
  mandateReceipt?: { block: string; index: number };
  vaultAuthority?: GuildVaultAuthority;
  legacy?: boolean;
  registrationId?: string;
  clerkGoalId?: string;
  payroll?: GuildPayrollState;
};

export type GuildVaultAuthority = { block: string; paused: boolean; cash: Record<MarketCoin, number>;
  remaining: Record<MarketCoin, number>; deadlines: Record<MarketCoin, number> };

export type GuildOrderState = GuildOrder & {
  closed?: boolean; pending?: boolean; releaseId?: string; fundedBlock?: string; manual?: true;
  excludedBuyers?: string[];
};
export type GuildReservation = {
  id: string; orderId: string; actor: string; quantity: number; expiresAt: number;
  phase: 'reserved' | 'issued' | 'settled' | 'expired';
  actorShopId?: string;
  matchedAskId?: string;
  retryAt?: number;
  payment?: { recipient: MarketHex; hash?: MarketHex; receipt?: MarketReceipt };
};
export type GuildRegistration = {
  id: string; owner: string; shopId: string; expiresAt: number;
  phase: 'pending' | 'active' | 'refunded';
};

export type GuildJournal = {
  shops: Record<string, GuildShopState>;
  orders: Record<string, GuildOrderState>;
  reservations: Record<string, GuildReservation>;
  fills: Record<string, GuildFill>;
  worldHistory?: WorldHistory;
  registrations: Record<string, GuildRegistration>;
  bags: Record<string, GuildStock>;
  sources: Record<string, string>;
  requests: Record<string, string>;
  clerkOrders?: Record<string, { owner: string; order: Extract<GuildCommand, { type: 'list' | 'bid' | 'fill' }> | null }>;
  salePlans?: Record<string, { owner: string; shopId: string; message: string; plan?: GuildSalePlan }>;
  clerkGoals?: Record<string, GuildGoalRecord>;
  caravan?: { openedAt: number; lotId: string; sourceId: string };
  freightQuotes?: Record<string, GuildServiceReceipt>;
};

export function emptyFunds(): Record<MarketCoin, number> { return { WIND: 0, GLASS: 0 }; }
export function emptyMandate(): GuildMandate { return { rules: [], budget: emptyFunds(), paused: true }; }

export function initialGuildMandate(shop: GuildShopState) {
  return !shop.mandateApproved && shop.mandate.paused && !shop.mandate.rules.length
    && shop.mandate.budget.WIND === 0 && shop.mandate.budget.GLASS === 0;
}

export function newShop(identity: Omit<GuildShopState, 'stock' | 'funds' | 'mandate' | 'mandateDay' | 'usedBudget'>): GuildShopState {
  return { ...identity, stock: {}, funds: emptyFunds(), mandate: emptyMandate(), mandateDay: 0, usedBudget: emptyFunds() };
}

export function ownedShop(guild: GuildJournal, owner: string) {
  const shop = Object.values(guild.shops).find((entry) => entry.owner === owner && entry.status === 'active');
  if (!shop) throw new MarketError('Buy or finish registering a stall with the Guild first.');
  return shop;
}

export function requestOnce(guild: GuildJournal, owner: string, id: string, intent: unknown) {
  const key = `command:${id}`;
  const recorded = JSON.stringify({ owner, intent }, (_name, value: unknown) => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
    return Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)));
  });
  const previous = guild.requests[key];
  if (previous && previous !== recorded) throw new MarketError('That request ID is already assigned to another instruction.');
  if (previous) return false;
  guild.requests[key] = recorded;
  return true;
}

export function guildJournal(book: MarketBook, mode: MarketMode, now = Date.now()): GuildJournal {
  if (book.guild) {
    openSpecialistShops(book.guild, mode);
    return book.guild;
  }
  const guild: GuildJournal = {
    shops: {}, orders: {}, reservations: {}, fills: {}, registrations: {}, bags: {}, sources: {}, requests: {},
  };
  seedGuild(guild, mode, now);
  openSpecialistShops(guild, mode);
  book.guild = guild;
  return guild;
}

function seedGuild(guild: GuildJournal, mode: MarketMode, now: number) {
  // NPC stock is shared with the existing counters; the board projects those shelves at read time.
  guild.shops.glasswind = newShop({ id: 'glasswind', owner: guildNpcOwner, name: 'Glasswind Outfitter',
    slug: 'glasswind-outfitter', agent: 'Outfitter', pitch: null, location: 'Glasswind Outfitter', status: 'active' });
  guild.shops.windscar = newShop({ id: 'windscar', owner: 'guild:windscar', name: 'Windscar Provisioner',
    slug: 'windscar-provisioner', agent: 'Provisioner', pitch: null, location: 'Windscar Provisioner', status: 'active' });
  if (mode !== 'fixture') return;
  guild.shops.glasswind.funds.GLASS = 70 * unit;
  guild.shops.glasswind.mandate.paused = false;
  for (const [item, price] of [['copper-ore', 2], ['rough-hide', 3], ['glass-sand', 2]] as const) {
    const id = `glasswind-${item}`;
    guild.orders[id] = { id, shopId: 'glasswind', item, side: 'bid', coin: 'GLASS',
      price, quantity: 10, remaining: 10, available: 10, expiresAt: now + sevenDays };
  }
}
