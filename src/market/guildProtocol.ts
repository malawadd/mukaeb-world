import type { MarketCoin, MarketHex, MarketReceipt } from './protocol';
import type { GuildAppearance } from './guildPitches';
import type { WorldEconomySnapshot } from './worldEconomy';

export const guildCatalog = {
  'copper-ore': { name: 'Copper ore', source: 'Freight Rack', symbol: '◆' },
  'rough-hide': { name: 'Rough hide', source: 'Freight Rack', symbol: '◇' },
  'glass-sand': { name: 'Glass sand', source: 'Freight Rack', symbol: '✧' },
  'salt-crate': { name: 'Salt crate', source: 'Windscar Provisioner', symbol: '▧' },
  'storm-filter': { name: 'Storm filter', source: 'Glasswind Outfitter', symbol: '◈' },
} as const;
export const guildLicenseFee = 10;
export const guildFillCap = 100;
export const clerkShiftWage = 1;
export const clerkShiftMs = 24 * 60 * 60_000;
export type GuildPayslip = { id: string; period: number; startedAt: number; endsAt: number; wage: number; receipt?: MarketReceipt };
export type GuildPayrollState = { last?: GuildPayslip; totalPaid: number; paused: boolean; pending?: string };
export type GuildPayAction = { type: 'hire-clerk'; id: string; period: number };
export type GuildShiftAction = { type: 'pause-shift' | 'resume-shift'; id: string; period: number };
export type GuildItem = keyof typeof guildCatalog;
export type GuildStock = Partial<Record<GuildItem, number>>;
export type GuildSide = 'ask' | 'bid';
export type GuildRule = { item: GuildItem; side: GuildSide; coin: MarketCoin; price: number; quantity: number };
export type GuildPurchaseScope = { item: GuildItem; coin: MarketCoin; maxUnitPrice: number };
export type GuildMandate = { rules: GuildRule[]; budget: Record<MarketCoin, number>; paused: boolean; purchaseScope?: GuildPurchaseScope[] };
export type GuildSpendingAuthority = {
  approved: Record<MarketCoin, number>; remaining: Record<MarketCoin, number>; items: GuildPurchaseScope[];
  available: boolean; expiresAt?: number;
};

export function purchasePermissions(mandate: GuildMandate): GuildPurchaseScope[] {
  return mandate.purchaseScope ?? mandate.rules.filter(({ side }) => side === 'bid')
    .map(({ item, coin, price }) => ({ item, coin, maxUnitPrice: price }));
}

export type GuildShop = {
  id: string; name: string; slug: string; agent: string; pitch: number | null;
  location: string; mine: boolean; status: 'pending' | 'active';
  appearance?: GuildAppearance;
  packed?: boolean;
  ens?: string; clerkEns?: string; vault?: MarketHex; signer?: MarketHex; receipts?: MarketReceipt[];
};
export type GuildOwnedShop = GuildShop & {
  stock: GuildStock; available: Record<MarketCoin, number>; reserved: Record<MarketCoin, number>;
  funded: Record<MarketCoin, number>; authority: GuildSpendingAuthority;
  mandate: GuildMandate; saleReviewAvailable?: boolean; licenseId?: string; refundableAt?: number;
  clerkGoal?: GuildClerkGoal;
  payroll?: GuildPayrollState;
};
export type GuildOrder = GuildRule & {
  id: string; shopId: string; remaining: number; available: number; expiresAt: number;
};
export function clerkSupplyBlock(order: GuildOrder, seller: Pick<GuildShop, 'name' | 'vault' | 'signer'> | undefined, live: boolean) {
  if (order.id === 'counter-stall') return 'The owner must move this counter to a Guild pitch before clerks can buy here.';
  if (live && !(seller?.vault && seller.signer)) {
    return `${seller?.name ?? 'This seller'} needs a verified vault and clerk to supply your shop on Sepolia.`;
  }
}
export type GuildFill = {
  id: string; orderId: string; shopId: string; side: GuildSide; item: GuildItem;
  coin: MarketCoin; price: number; quantity: number; at: number; receipt?: MarketReceipt;
  buyerName?: string; sellerName?: string;
  matchedAskId?: string;
  buyerShopId?: string; sellerShopId?: string;
  source?: 'world' | 'market';
};
export type GuildPeriod = '15m' | '24h' | '7d';
export type GuildCandle = {
  at: number; open: number; high: number; low: number; close: number;
  units: number; value: number; trades: number;
};
export type GuildVolume = {
  item: GuildItem; coin: MarketCoin; units15m: number; units24h: number; units7d: number;
  value15m: number; value24h: number; value7d: number;
  hours?: number[]; days?: number[];
  candles?: Record<GuildPeriod, (GuildCandle | null)[]>;
  lastPrice?: number; previousPrice?: number;
  recent?: GuildFill[];
};
export type GuildServiceReceipt = {
  id: string; at: number; total: string; estimate: string; receipt?: MarketReceipt;
};
export type GuildSaleLine = {
  item: GuildItem; quantity: number; coin: MarketCoin; unitPrice: number;
  basis: { kind: 'active-ask' | 'recent-sale' | 'funded-bid'; observations: number };
};
export type GuildOrderPreview = Pick<GuildRule, 'side' | 'item' | 'coin' | 'quantity'> & {
  price: number | null; total: number | null; basis?: GuildSaleLine['basis']; reason?: string;
};
export type GuildSalePlan = {
  id: string; explanation: string; expiresAt: number; status: 'review' | 'posted';
  lines: GuildSaleLine[]; orders?: string[];
};
export type GuildClerkLog = {
  at: number; kind: 'started' | 'paused' | 'resumed' | 'waiting' | 'bid' | 'bought' | 'listing' | 'sold' | 'complete' | 'expired';
  text: string; operationId?: string; receipt?: MarketReceipt;
};
export const guildStrategies = {
  restock: { label: 'Restock everything', description: 'Keep two of each approved good. Fill empty shelves first.' },
  useful: { label: 'Buy useful goods', description: 'Favor goods with funded buyers or recent sales. Hold up to four of each.' },
  profit: { label: 'Maximize profit', description: 'Buy below a funded bid, then resell that lot above cost. Buyers can move on.' },
} as const;
export type GuildStrategy = keyof typeof guildStrategies;
export type GuildStrategyTerms = {
  kind: 'strategy'; strategy: GuildStrategy; scope: GuildPurchaseScope[]; budget: Record<MarketCoin, number>;
  preview?: string;
};
export type GuildItemTerms = { kind: 'stock' | 'sell'; item: GuildItem; coin: MarketCoin; limit: number };
export type GuildClerkGoal = (GuildItemTerms | GuildStrategyTerms) & {
  id: string; quantity: number;
  summary: string; status: 'draft' | 'running' | 'paused' | 'complete' | 'expired';
  expiresAt: number; nextRunAt?: number; reason?: string; progress: number; log: GuildClerkLog[];
};
export type GuildGoalCommand =
  | { type: 'propose-goal'; id: string; message: string }
  | { type: 'start-goal'; id: string }
  | { type: 'pause-goal' | 'resume-goal'; id: string; goalId: string };
export type GuildSnapshot = {
  shops: GuildShop[]; own: GuildOwnedShop | null; orders: GuildOrder[]; fills: GuildFill[];
  volume: GuildVolume[]; inventory: GuildStock; freightClaimed: boolean;
  asOf?: number; ownFills?: GuildFill[];
  world?: WorldEconomySnapshot;
  live: boolean; reason?: string; freightQuote?: GuildServiceReceipt;
  licensePitchLimit?: number;
};

export type GuildCommand =
  | GuildGoalCommand
  | GuildPayAction | GuildShiftAction
  | ({ type: 'appearance'; id: string } & GuildAppearance)
  | { type: 'pack-stall' | 'reopen-stall'; id: string }
  | { type: 'license'; id: string; name: string; pitch: number }
  | { type: 'migrate'; id: string; pitch: number }
  | { type: 'registration' | 'refund' | 'freight' | 'freight-quote' | 'agent'; id: string }
  | { type: 'draft'; message: string }
  | { type: 'preview-order'; side: GuildSide; item: GuildItem; coin: MarketCoin; quantity: number }
  | { type: 'propose-sale'; id: string; message: string }
  | { type: 'post-sale-plan'; id: string }
  | { type: 'deposit'; id: string; item: GuildItem; quantity: number }
  | { type: 'fund' | 'withdraw'; id: string; coin: MarketCoin; amount: number }
  | { type: 'mandate'; id: string; mandate: GuildMandate }
  | { type: 'list' | 'bid'; id: string; item: GuildItem; coin: MarketCoin; price: number; quantity: number; manual?: true }
  | { type: 'fill'; id: string; orderId: string; quantity: number; fromShop?: boolean; expectedPrice?: number }
  | { type: 'cancel'; id: string; orderId: string };
