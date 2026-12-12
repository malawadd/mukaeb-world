import { decodeFunctionData, erc20Abi, isAddressEqual, parseAbi, parseEventLogs, type Address, type Hex, type TransactionReceipt } from 'viem';
import { matchesMarketWalletCall } from '../../src/market/walletExecution';
import type { MarketTransaction } from '../../src/market/protocol';
import { ProviderFailure } from '../integrations/provider';
import type { MarketReadClient } from './bank-chain';
import { vaultAbi } from './guild-chain';

type TransferAction = 'fund' | 'withdraw';
type TreasuryAction = TransferAction | 'mandate' | 'hire-clerk';
const vaultEvents = parseAbi(['event Funded(address indexed token,uint256 amount)', 'event Withdrawn(address indexed token,uint256 amount)']);

function proveTransfer(receipt: TransactionReceipt, owner: Address, expected: MarketTransaction, action: TransferAction) {
  const call = decodeFunctionData({ abi: vaultAbi, data: expected.data });
  if (call.functionName !== action) throw new ProviderFailure('The Guild ticket does not authorize this vault transfer.', 'denied');
  const [token, amount] = call.args;
  const vault = expected.to;
  const deltas = parseEventLogs({ abi: vaultEvents, logs: receipt.logs.filter(({ address }) => isAddressEqual(address, vault)) });
  const delta = deltas[0];
  if (deltas.length !== 1 || delta.eventName !== (action === 'fund' ? 'Funded' : 'Withdrawn')
    || !isAddressEqual(delta.args.token, token) || delta.args.amount !== amount) {
    throw new ProviderFailure('The vault receipt does not show the exact Guild treasury action.', 'denied');
  }
  const [payer, payee] = action === 'fund' ? [owner, vault] : [vault, owner];
  const transfers = parseEventLogs({ abi: erc20Abi, eventName: 'Transfer',
    logs: receipt.logs.filter(({ address }) => isAddressEqual(address, token)) });
  const exact = transfers.filter(({ args }) => isAddressEqual(args.from, payer) && isAddressEqual(args.to, payee) && args.value === amount);
  if (exact.length !== 1) throw new ProviderFailure('The currency receipt does not show the exact Guild treasury transfer.', 'denied');
}

function proveMandate(receipt: TransactionReceipt, expected: MarketTransaction) {
  const call = decodeFunctionData({ abi: vaultAbi, data: expected.data });
  if (call.functionName !== 'configureShop') throw new ProviderFailure('This Guild ticket does not approve a clerk mandate.', 'denied');
  const [policies, paused] = call.args;
  const logs = parseEventLogs({ abi: vaultAbi, logs: receipt.logs.filter(({ address }) => isAddressEqual(address, expected.to)) });
  const policyEvents = logs.filter((event) => event.eventName === 'MandateChanged');
  const itemEvents = logs.filter((event) => event.eventName === 'ItemLimitChanged');
  const pauseEvents = logs.filter((event) => event.eventName === 'PauseChanged');
  const itemCount = policies.reduce((count, policy) => count + policy.items.length, 0);
  if (pauseEvents.length !== 1 || pauseEvents[0].args.paused !== paused || policyEvents.length !== policies.length || itemEvents.length !== itemCount) {
    throw new ProviderFailure('The receipt did not set the exact Guild spending policy.', 'denied');
  }
  for (const { token, limit, deadline, items, priceCaps } of policies) {
    const changes = policyEvents.filter(({ args }) => isAddressEqual(args.token, token) && args.limit === limit && args.deadline === deadline);
    if (changes.length !== 1 || items.some((item, index) => itemEvents.filter(({ args }) =>
      isAddressEqual(args.token, token) && args.item === item && args.priceCap === priceCaps[index]).length !== 1)) {
      throw new ProviderFailure('The receipt did not set the exact Guild item and currency limits.', 'denied');
    }
  }
}

function proveWage(receipt: TransactionReceipt, owner: Address, expected: MarketTransaction) {
  const call = decodeFunctionData({ abi: erc20Abi, data: expected.data });
  if (call.functionName !== 'transfer') throw new ProviderFailure('The salary ticket needs a currency transfer.', 'denied');
  const [recipient, amount] = call.args;
  const transfers = parseEventLogs({ abi: erc20Abi, eventName: 'Transfer',
    logs: receipt.logs.filter(({ address }) => isAddressEqual(address, expected.to)) });
  if (transfers.length !== 1 || !isAddressEqual(transfers[0].args.from, owner) ||
    !isAddressEqual(transfers[0].args.to, recipient) || transfers[0].args.value !== amount) {
    throw new ProviderFailure('The receipt does not show the exact salary paid to the registered clerk.', 'denied');
  }
}

export async function guildTreasuryReceiptFrom(client: MarketReadClient, hash: Hex, owner: Address, expected: MarketTransaction,
  action: TreasuryAction) {
  if (!/^0x[0-9a-f]{64}$/i.test(hash)) throw new ProviderFailure('Enter a Sepolia transaction hash.', 'denied');
  const [receiptResult, transactionResult] = await Promise.allSettled([client.getTransactionReceipt({ hash }), client.getTransaction({ hash })]);
  if (transactionResult.status !== 'fulfilled') return null;
  const transaction = transactionResult.value;
  if (transaction.hash.toLowerCase() !== hash.toLowerCase() || !matchesMarketWalletCall(transaction, owner, expected, true)) {
    throw new ProviderFailure('This transaction does not match your exact Guild treasury ticket.', 'denied');
  }
  if (receiptResult.status !== 'fulfilled') return null;
  const receipt = receiptResult.value;
  if (!transaction.blockHash || transaction.blockHash !== receipt.blockHash || transaction.blockNumber !== receipt.blockNumber) return null;
  if (receipt.transactionHash.toLowerCase() !== hash.toLowerCase()) {
    throw new ProviderFailure('This receipt belongs to a different Guild treasury transaction.', 'denied');
  }
  if (receipt.status !== 'success') {
    if (action === 'hire-clerk') return { receipt, transaction, url: `https://sepolia.etherscan.io/tx/${hash}` };
    throw new ProviderFailure('The wallet transaction reverted on Sepolia.', 'failed');
  }
  if (action === 'mandate') proveMandate(receipt, expected);
  else if (action === 'hire-clerk') proveWage(receipt, owner, expected);
  else proveTransfer(receipt, owner, expected, action);
  return { receipt, transaction, url: `https://sepolia.etherscan.io/tx/${hash}` };
}
