import { encodeFunctionData, erc20Abi, getAddress, isAddress, type Address, type Hex } from 'viem';
import { sepoliaReadContext } from '../integrations/signing/sepolia';
import { OperationPending, ProviderFailure } from '../integrations/provider';
import type { WalletTransaction } from './bank-types';

export function walletAddress(value: Address): Address {
  if (!isAddress(value) || /^0x0{40}$/i.test(value)) throw new ProviderFailure('Connect a valid testnet wallet first.', 'denied');
  return getAddress(value);
}

export function exactTownAmount(amount: string) {
  if (!/^[1-9]\d{0,8}$/.test(amount)) throw new ProviderFailure('Enter a positive amount of up to 100 town coins.', 'denied');
  const value = BigInt(amount);
  if (value > 100_000_000n) throw new ProviderFailure('The market ticket exceeds the 100-coin limit.', 'denied');
  return value;
}

export function walletCall(to: Address, data: Hex, label: string): WalletTransaction {
  return { to, data, label, value: '0x0' };
}

export function tokenApproval(token: Address, spender: Address, amount: bigint, label: string) {
  return walletCall(token, encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [spender, amount] }), label);
}

export type MarketReadClient = Awaited<ReturnType<typeof sepoliaReadContext>>['publicClient'];

export async function receiptFrom(client: MarketReadClient, hash: Hex, from: Address, to: Address) {
  if (!/^0x[0-9a-f]{64}$/i.test(hash)) throw new ProviderFailure('Enter a Sepolia transaction hash.', 'denied');
  let receipt, transaction;
  try {
    [receipt, transaction] = await Promise.all([client.getTransactionReceipt({ hash }), client.getTransaction({ hash })]);
  } catch { throw new OperationPending('The wallet transaction is awaiting a Sepolia receipt.'); }
  if (receipt.status !== 'success') throw new ProviderFailure('The wallet transaction reverted on Sepolia.', 'failed');
  if (transaction.from.toLowerCase() !== from.toLowerCase() || transaction.to?.toLowerCase() !== to.toLowerCase()
    || transaction.blockHash !== receipt.blockHash || transaction.value !== 0n) {
    throw new ProviderFailure('This receipt belongs to a different market transaction.', 'denied');
  }
  return { receipt, transaction, url: `https://sepolia.etherscan.io/tx/${hash}` };
}
