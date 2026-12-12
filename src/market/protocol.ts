import type { GuildClerkGoal, GuildCommand, GuildMandate, GuildOrderPreview, GuildSalePlan, GuildSnapshot } from './guildProtocol';
import type { SpecialistId } from './marketSpecialists';
import type { ExpediteShipment } from './worldEconomy';

export const marketDefinition = {
  id: 'caravan-exchange',
  districts: [
    { id: 'windscar', name: 'Windscar', currency: 'WIND', storefront: 'Windscar Provisioner' },
    { id: 'glasswind', name: 'Glasswind', currency: 'GLASS', storefront: 'Glasswind Outfitter' },
  ],
  coins: {
    WIND: { name: 'Windscar Marks', symbol: 'WIND', decimals: 6 },
    GLASS: { name: 'Glasswind Seals', symbol: 'GLASS', decimals: 6 },
  },
  goods: {
    'storm-filter': { name: 'Storm filter', seller: 'glasswind', coin: 'GLASS', price: 5, startingStock: 0 },
    'salt-crate': { name: 'Salt crate', seller: 'windscar', coin: 'WIND', price: 4, startingStock: 3 },
  },
  credit: { name: 'Caravan Mint', coin: 'WIND', amount: 100 },
  positions: {
    glasswind: { x: -8.5, z: -2.4 },
    windscar: { x: 7.5, z: -.45 },
    bank: { x: 0, z: -7.8 },
    stall: { x: -8.9, z: 6.4 },
    rack: { x: 9.7, z: 7.1 },
    faucet: { x: 4.2, z: 10.3 },
  },
  jobs: { quartermaster: 'glasswind-procurement', clerk: 'stall-sales-clerk' },
} as const;

export type MarketMode = 'fixture' | 'testnet';
export type MarketStation = keyof typeof marketDefinition.positions;
export type MarketSeller = 'glasswind' | 'windscar' | 'stall';
export const marketDialogueLimits = { text: 180, history: 4 } as const;
export type MarketDialogueTurn = { speaker: 'player' | 'merchant'; text: string };
export type MarketItem = keyof typeof marketDefinition.goods;
export type MarketCoin = keyof typeof marketDefinition.coins;
export type MarketPool = 'standard' | 'guarded';
export type MarketHex = `0x${string}`;
export type MarketTransaction = { to: MarketHex; data: MarketHex; value: '0x0'; label: string };
export type MarketReceipt = { url: string; reference: string };
export type WindscarFreightStage = 'accepted' | 'packed' | 'weighed' | 'received' | 'cancelled';
export type WindscarShipment = { id: string; stage: WindscarFreightStage };
export type WindscarFreightAction =
  | { type: 'status' }
  | { type: 'accept'; after?: string }
  | { type: 'pack' | 'weigh' | 'receive' | 'cancel'; id: string };
export type WindscarFreightReceipt = { id: string; payout: 3; currency: 'WIND'; stockAdded: 1 };
export type WindscarFreightSnapshot = {
  shipment: WindscarShipment | null;
  receipt: WindscarFreightReceipt | null;
  available: number;
  stock: number;
  wind: string;
};
export type MarketSettlement = {
  id: string;
  kind: 'exchange' | 'checkout' | 'restock' | 'credit' | 'guild' | 'freight';
  status: 'ready' | 'pending' | 'confirmed' | 'held' | 'failed';
  message: string;
  expiresAt?: number;
  transactions?: MarketTransaction[];
  receipts?: MarketReceipt[];
  hash?: MarketHex;
  decision?: { choice: 'small' | 'standard' | 'hold'; source: 'codex' | 'policy'; reason: string };
  trade?: { inputTinybars: number; feeTinybars: number; outputSauceBaseUnits: string };
};
export type MarketQuote = {
  id: string; pool: MarketPool; from: MarketCoin; to: MarketCoin; amount: number;
  expected: string; minimum: string; feeBps: number; expiresAt: number;
};
export type MarketOffer = {
  id: string; item: MarketItem; coin: MarketCoin; price: number; seller: string; expiresAt: number;
};
export type MarketSnapshot = {
  mode: MarketMode;
  wallet: string | null;
  balances: Record<MarketCoin, string>;
  balanceBlock?: number;
  bag: Record<MarketItem, number>;
  stock: Record<MarketItem, number>;
  stall: { owner: string; clerk: boolean; item: MarketItem | null; price: number | null; mine: boolean } | null;
  delivered: boolean;
  live: { enabled?: boolean; bank: boolean; checkout: boolean; worker: boolean; pools: MarketPool[]; reason?: string };
  credit?: { available: boolean; nextClaimAt?: number; pendingId?: string; reason?: string };
  operations: MarketSettlement[];
  guild?: GuildSnapshot;
};
export type MarketCommand =
  | ExpediteShipment
  | { type: 'guild'; action: GuildCommand }
  | { type: 'windscar-freight'; action: WindscarFreightAction }
  | { type: 'snapshot' | 'claim-stall' | 'assign-clerk' | 'deliver' | 'disconnect' }
  | { type: 'talk'; station: MarketStation | SpecialistId; message: string; history?: MarketDialogueTurn[] }
  | { type: 'restock'; id: string }
  | { type: 'claim-credit'; id: string }
  | { type: 'quote'; pool: MarketPool; from: MarketCoin; amount: number }
  | { type: 'exchange'; quoteId: string }
  | { type: 'offer'; station: MarketSeller }
  | { type: 'buy'; offerId: string }
  | { type: 'list-item'; item: MarketItem; price: number }
  | { type: 'receipt'; id: string; hash: MarketHex }
  | { type: 'challenge'; address: MarketHex }
  | { type: 'authenticate'; challengeId: string; signature: MarketHex };
export type MarketResponse = {
  state: MarketSnapshot;
  message?: string;
  dialogueSource?: 'ai' | 'authored';
  quote?: MarketQuote;
  offer?: MarketOffer;
  settlement?: MarketSettlement;
  challenge?: { id: string; message: string };
  guildDraft?: GuildMandate;
  guildSalePlan?: GuildSalePlan;
  guildOrderPreview?: GuildOrderPreview;
  guildGoal?: GuildClerkGoal;
  windscarFreight?: WindscarFreightSnapshot;
};

export function counterPrice(state: MarketSnapshot | null, item: MarketItem) {
  return state?.guild?.world?.routes.find(route => route.item === item)?.price ?? marketDefinition.goods[item].price;
}
