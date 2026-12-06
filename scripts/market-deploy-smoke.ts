import { createPublicClient, createWalletClient, encodeFunctionData, erc20Abi, http, parseAbi, type Address, type Hex } from 'viem';
import { mnemonicToAccount } from 'viem/accounts';
import { sepolia } from 'viem/chains';
import { bankBalances, bankReadiness, bankTransactions, checkoutOffer, quoteBank, verifyBank, verifyCheckout } from '../server/market/bank';
import { reserveAbi, stateView, stateViewAbi } from '../server/market/bank-abi';
import { loadMarketDeployment } from '../server/market/bank-config';
import type { CheckoutInput, WalletTransaction } from '../server/market/bank-types';

const rpc = new URL(process.env.SEPOLIA_RPC_URL || 'http://127.0.0.1:8742');
if (rpc.hostname !== '127.0.0.1' || rpc.protocol !== 'http:' || !process.env.MARKET_DEPLOYMENT_FILE?.startsWith('.evidence/')) {
  throw new Error('Point the smoke test at a loopback Anvil fork and a manifest under .evidence/.');
}
const publicClient = createPublicClient({ chain: sepolia, transport: http(rpc.href) });
const version = await publicClient.request({ method: 'web3_clientVersion' });
if (!version.toLowerCase().includes('anvil') || await publicClient.getChainId() !== sepolia.id) {
  throw new Error('The smoke test requires a local Ethereum Sepolia Anvil fork.');
}
const testMnemonic = 'test test test test test test test test test test test junk';
process.env.SEPOLIA_RPC_URL = rpc.href;
process.env.MARKET_OFFER_KEY = testMnemonic;
const owner = mnemonicToAccount(testMnemonic);
const player = mnemonicToAccount(testMnemonic, { addressIndex: 1 });
const seller = mnemonicToAccount(testMnemonic, { addressIndex: 2 });
const deploy = loadMarketDeployment();
if (deploy.treasury !== owner.address || deploy.checkoutIssuer !== owner.address || !deploy.pools.guarded || !deploy.pools.standard) {
  throw new Error('Deploy fork-local contracts with Anvil’s default account before the smoke test.');
}

async function send(account: typeof player, to: Address, data: Hex) {
  const wallet = createWalletClient({ account, chain: sepolia, transport: http(rpc.href) });
  const hash = await wallet.sendTransaction({ to, data });
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  if (receipt.status !== 'success') throw new Error('Fork transaction reverted.');
  return hash;
}

async function perform(transactions: WalletTransaction[]) {
  let hash: Hex | undefined;
  for (const step of transactions) hash = await send(player, step.to, step.data);
  if (!hash) throw new Error('The wallet has no transactions.');
  return hash;
}

async function expectDenied(action: () => unknown, label: string) {
  try { await action(); } catch { return; }
  throw new Error(`Expected refusal for ${label}.`);
}

const ready = await bankReadiness();
if (!ready.live || ready.pools?.length !== 2) throw new Error('Both bank counters must be ready.');
const receipts = {};
for (const pool of ['standard', 'guarded'] as const) {
  const outward = await quoteBank(pool, 'wind', '12000000', player.address);
  const transactions = await bankTransactions(outward, player.address);
  const paid = await verifyBank(outward, await perform(transactions));
  Object.assign(receipts, { [`${pool}:wind-to-glass`]: paid.hash });
  const inward = await quoteBank(pool, 'glass', '1000000', player.address);
  const exchanged = await verifyBank(inward, await perform(inward.transactions));
  Object.assign(receipts, { [`${pool}:glass-to-wind`]: exchanged.hash });
  await expectDenied(() => bankTransactions({ ...inward, expiresAt: 1 }, player.address), 'expired bank quote');
  await expectDenied(() => bankTransactions(inward, seller.address), 'wrong bank wallet');
}

const input: CheckoutInput = { orderId: 'fork-filter-sale', buyer: player.address, seller: seller.address,
  currency: 'glass', amount: '5000000', expiresAt: Date.now() + 120_000 };
const payment = await checkoutOffer(input);
const sale = await verifyCheckout(input, await perform(payment.transactions));
await expectDenied(() => verifyCheckout({ ...input, seller: owner.address }, sale.hash), 'wrong seller');
const before = await publicClient.readContract({ address: deploy.tokens.glass, abi: erc20Abi, functionName: 'balanceOf', args: [seller.address] });
if (before !== 5_000_000n) throw new Error('Checkout failed to pay the seller exactly.');
Object.assign(receipts, { checkout: sale.hash });

const guarded = deploy.pools.guarded;
const hook = guarded.key.hooks;
const net = await publicClient.readContract({ address: hook, abi: reserveAbi, functionName: 'netOutflow' });
const controls = parseAbi(['function setCap(uint128 cap)', 'function setPaused(bool paused)']);
await send(owner, hook, encodeFunctionData({ abi: controls, functionName: 'setCap', args: [net] }));
await expectDenied(() => quoteBank('guarded', 'wind', '1000000', player.address), 'exhausted reserves');
await send(owner, hook, encodeFunctionData({ abi: controls, functionName: 'setPaused', args: [true] }));
await expectDenied(() => quoteBank('guarded', 'glass', '1000000', player.address), 'paused bank');
const treasury = await publicClient.readContract({ address: hook, abi: reserveAbi, functionName: 'treasury' });
const admin = parseAbi(['function position() view returns (uint128)', 'function remove(uint128 liquidity, uint128 min0, uint128 min1)']);
const position = await publicClient.readContract({ address: treasury, abi: admin, functionName: 'position' });
Object.assign(receipts, { treasuryRecovery: await send(owner, treasury, encodeFunctionData({
  abi: admin, functionName: 'remove', args: [position, 0n, 0n],
})) });
const remaining = await publicClient.readContract({ address: stateView, abi: stateViewAbi, functionName: 'getLiquidity', args: [guarded.id] });
if (remaining !== 0n) throw new Error('The treasury could not recover its guarded position.');
console.log(JSON.stringify({ mode: 'local Sepolia fork', receipts, balances: await bankBalances(player.address) }, null, 2));
