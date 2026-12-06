import type { Address, Hex } from 'viem';

export type TownCurrency = 'wind' | 'glass';
export type TownPool = 'standard' | 'guarded';

export type WalletTransaction = {
  to: Address;
  data: Hex;
  value: '0x0';
  label: string;
};

export type BankQuote = {
  pool: TownPool;
  from: TownCurrency;
  to: TownCurrency;
  amountIn: string;
  amountOut: string;
  minOut: string;
  expiresAt: number;
  feeBps: number;
  wallet: Address;
  chainId: 11155111;
  poolId: Hex;
  transactions: WalletTransaction[];
};

export type CheckoutInput = {
  orderId: string;
  buyer: Address;
  seller: Address;
  currency: TownCurrency;
  amount: string;
  expiresAt: number;
};

export type PoolKey = {
  currency0: Address;
  currency1: Address;
  fee: number;
  tickSpacing: number;
  hooks: Address;
};

export type TownDeployment = {
  chainId: 11155111;
  tokens: Record<TownCurrency, Address>;
  checkout: Address;
  checkoutIssuer: Address;
  treasury: Address;
  pools: Partial<Record<TownPool, { key: PoolKey; id: Hex }>>;
  receipts?: Record<string, Hex>;
};
