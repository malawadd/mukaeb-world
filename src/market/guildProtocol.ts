import type { MarketCoin, MarketHex, MarketReceipt } from './protocol';

export const guildCatalog = {
  'copper-ore': { name: 'Copper ore', source: 'Freight Rack', symbol: '◆' },
  'rough-hide': { name: 'Rough hide', source: 'Freight Rack', symbol: '◇' },
  'glass-sand': { name: 'Glass sand', source: 'Freight Rack', symbol: '✧' },
  'salt-crate': { name: 'Salt crate', source: 'Windscar Provisioner', symbol: '▧' },
  'storm-filter': { name: 'Storm filter', source: 'Glasswind Outfitter', symbol: '◈' },
} as const;
export const guildLicenseFee = 10;
export const guildPitchCount = 6;
export const guildFillCap = 100;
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
  ens?: string; clerkEns?: string; vault?: MarketHex; signer?: MarketHex; receipts?: MarketReceipt[];
};
export type GuildOwnedShop = GuildShop & {
  stock: GuildStock; available: Record<MarketCoin, number>; reserved: Record<MarketCoin, number>;
  funded: Record<MarketCoin, number>; authority: GuildSpendingAuthority;
  mandate: GuildMandate; saleReviewAvailable?: boolean; licenseId?: string; refundableAt?: number;
  clerkGoal?: GuildClerkGoal;
};
export type GuildOrder = GuildRule & {
  id: string; shopId: string; remaining: number; available: number; expiresAt: number;
};
export type GuildFill = {
  id: string; orderId: string; shopId: string; side: GuildSide; item: GuildItem;
  coin: MarketCoin; price: number; quantity: number; at: number; receipt?: MarketReceipt;
};
export type GuildVolume = {
  item: GuildItem; coin: MarketCoin; units24h: number; units7d: number;
  value24h: number; value7d: number;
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
  at: number; kind: 'started' | 'paused' | 'resumed' | 'waiting' | 'bid' | 'listing' | 'sold' | 'complete' | 'expired';
  text: string; operationId?: string; receipt?: MarketReceipt;
};
export type GuildClerkGoal = {
  id: string; kind: 'stock' | 'sell'; item: GuildItem; coin: MarketCoin; quantity: number; limit: number;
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
  live: boolean; reason?: string; freightQuote?: GuildServiceReceipt;
};

export type GuildCommand =
  | GuildGoalCommand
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
  | { type: 'fill'; id: string; orderId: string; quantity: number; fromShop?: boolean }
  | { type: 'cancel'; id: string; orderId: string };
