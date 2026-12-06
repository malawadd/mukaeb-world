import { encodeAbiParameters, encodeFunctionData, erc20Abi, parseEventLogs, type Address, type Hex } from 'viem';
import { sepoliaReadContext } from '../integrations/signing/sepolia';
import { ProviderFailure } from '../integrations/provider';
import {
  checkoutAbi, coinLimitParams, marketChainId, packActions, permit2, permitAbi, poolEvents, poolManager,
  quoter, quoterAbi, reserveAbi, routerAbi, stateView, stateViewAbi, swapParam, universalRouter,
} from './bank-abi';
import { exactTownAmount, receiptFrom, tokenApproval, walletAddress, walletCall, type MarketReadClient } from './bank-chain';
import { loadMarketDeployment } from './bank-config';
import type { BankQuote, PoolKey, TownCurrency, TownPool, WalletTransaction } from './bank-types';
export { checkoutOffer, checkoutStatus, verifyCheckout } from './bank-checkout';

const quoteLifetimeMs = 120_000;

function poolFor(kind: TownPool) {
  const market = loadMarketDeployment();
  const pool = market.pools[kind];
  if (!pool) throw new ProviderFailure('This bank counter is awaiting its verified deployment.');
  return { market, pool };
}

function swapCall(key: PoolKey, tokenIn: Address, tokenOut: Address, quote: Pick<BankQuote, 'amountIn' | 'minOut' | 'expiresAt'>) {
  const amountIn = BigInt(quote.amountIn), amountOutMinimum = BigInt(quote.minOut);
  const single = encodeAbiParameters(swapParam, [{ poolKey: key, zeroForOne: tokenIn === key.currency0, amountIn,
    amountOutMinimum, minHopPriceX36: 0n, hookData: '0x' }]);
  const actions = encodeAbiParameters(packActions, ['0x060c0f', [
    single, encodeAbiParameters(coinLimitParams, [tokenIn, amountIn]),
    encodeAbiParameters(coinLimitParams, [tokenOut, amountOutMinimum]),
  ]]);
  const deadline = BigInt(Math.floor(quote.expiresAt / 1_000));
  return walletCall(universalRouter, encodeFunctionData({ abi: routerAbi, functionName: 'execute',
    args: ['0x10', [actions], deadline] }), 'Exchange town currency');
}

async function permits(client: MarketReadClient, wallet: Address, token: Address, amount: bigint, expiresAt: number) {
  const [allowance, [approved, expiration]] = await Promise.all([
    client.readContract({ address: token, abi: erc20Abi, functionName: 'allowance', args: [wallet, permit2] }),
    client.readContract({ address: permit2, abi: permitAbi, functionName: 'allowance', args: [wallet, token, universalRouter] }),
  ]);
  const transactions: WalletTransaction[] = [];
  const deadline = Math.floor(expiresAt / 1_000);
  if (allowance < amount) transactions.push(tokenApproval(token, permit2, amount, 'Approve exact bank input'));
  if (approved < amount || expiration < deadline) {
    transactions.push(walletCall(permit2, encodeFunctionData({ abi: permitAbi, functionName: 'approve',
      args: [token, universalRouter, amount, deadline] }), 'Authorize the bank until quote expiry'));
  }
  return transactions;
}

export async function bankReadiness() {
  try {
    const market = loadMarketDeployment();
    const { publicClient } = await sepoliaReadContext();
    const [issuer, wind, glass] = await Promise.all([
      publicClient.readContract({ address: market.checkout, abi: checkoutAbi, functionName: 'issuer' }),
      publicClient.readContract({ address: market.checkout, abi: checkoutAbi, functionName: 'wind' }),
      publicClient.readContract({ address: market.checkout, abi: checkoutAbi, functionName: 'glass' }),
    ]);
    if (issuer !== market.checkoutIssuer || wind !== market.tokens.wind || glass !== market.tokens.glass) {
      throw new ProviderFailure('The deployed checkout does not match the market manifest.');
    }
    const pools = (Object.keys(market.pools) as TownPool[]);
    return { live: pools.length > 0, pools, tokens: market.tokens, checkout: market.checkout,
      chainId: marketChainId, treasury: market.treasury };
  } catch { return { live: false, reason: 'Deploy and verify the Caravan Exchange contracts on Ethereum Sepolia.' }; }
}

export async function bankBalances(account: Address, minimumBlock = 0n) {
  const market = loadMarketDeployment();
  const { publicClient } = await sepoliaReadContext();
  const wallet = walletAddress(account);
  const head = await publicClient.getBlockNumber({ cacheTime: 0 });
  const blockNumber = head > minimumBlock ? head : minimumBlock;
  const [wind, glass, gas] = await Promise.all([
    publicClient.readContract({ address: market.tokens.wind, abi: erc20Abi, functionName: 'balanceOf', args: [wallet], blockNumber }),
    publicClient.readContract({ address: market.tokens.glass, abi: erc20Abi, functionName: 'balanceOf', args: [wallet], blockNumber }),
    publicClient.getBalance({ address: wallet, blockNumber }),
  ]);
  return { wind: wind.toString(), glass: glass.toString(), gas: gas.toString(), block: Number(blockNumber) };
}

export async function quoteBank(kind: TownPool, from: TownCurrency, amount: string, account: Address): Promise<BankQuote> {
  if (from !== 'wind' && from !== 'glass') throw new ProviderFailure('Choose one of the town currencies.', 'denied');
  const wallet = walletAddress(account);
  const exactAmount = exactTownAmount(amount);
  const { market, pool } = poolFor(kind);
  const { publicClient } = await sepoliaReadContext();
  const liquidity = await publicClient.readContract({ address: stateView, abi: stateViewAbi, functionName: 'getLiquidity', args: [pool.id] });
  if (liquidity === 0n) throw new ProviderFailure('The bank has no active liquidity.');
  if (kind === 'guarded') {
    const paused = await publicClient.readContract({ address: pool.key.hooks, abi: reserveAbi, functionName: 'paused' });
    if (paused) throw new ProviderFailure('The treasury has paused this bank counter.', 'denied');
  }
  let amountOut: bigint;
  try {
    const { result } = await publicClient.simulateContract({ address: quoter, abi: quoterAbi, functionName: 'quoteExactInputSingle',
      args: [{ poolKey: pool.key, zeroForOne: pool.key.currency0 === market.tokens[from], exactAmount, hookData: '0x' }] });
    [amountOut] = result;
  } catch {
    const reason = kind === 'guarded' ? 'This quote is unavailable under the guarded bank’s current reserve and liquidity.' : 'The bank could not quote this lot.';
    throw new ProviderFailure(reason, 'denied');
  }
  const minimum = amountOut * 995n / 1_000n;
  if (minimum <= 0n || minimum >= 2n ** 128n) throw new ProviderFailure('This exchange is too small or too large.', 'denied');
  const to: TownCurrency = from === 'wind' ? 'glass' : 'wind';
  const quote = { pool: kind, from, to, wallet, chainId: marketChainId, poolId: pool.id, feeBps: 30, amountIn: amount,
    amountOut: amountOut.toString(), minOut: minimum.toString(), expiresAt: Date.now() + quoteLifetimeMs };
  const approvals = await permits(publicClient, wallet, market.tokens[from], exactAmount, quote.expiresAt);
  return { ...quote, transactions: [...approvals, swapCall(pool.key, market.tokens[from], market.tokens[to], quote)] };
}

export async function bankTransactions(quote: BankQuote, wallet: Address) {
  if (quote.expiresAt <= Date.now() || walletAddress(wallet) !== quote.wallet) {
    throw new ProviderFailure('This wallet needs a fresh exchange quote.', 'denied');
  }
  const { pool, market } = poolFor(quote.pool);
  if (pool.id !== quote.poolId || quote.chainId !== marketChainId) throw new ProviderFailure('The bank has changed. Get a fresh offer.', 'denied');
  const { publicClient } = await sepoliaReadContext();
  const tokenIn = market.tokens[quote.from], tokenOut = market.tokens[quote.to];
  const approvals = await permits(publicClient, quote.wallet, tokenIn, exactTownAmount(quote.amountIn), quote.expiresAt);
  return [...approvals, swapCall(pool.key, tokenIn, tokenOut, quote)];
}

export async function verifyBank(quote: BankQuote, hash: Hex) {
  const { pool, market } = poolFor(quote.pool);
  if (pool.id !== quote.poolId || quote.chainId !== marketChainId) throw new ProviderFailure('The wallet receipt is from a different bank.', 'denied');
  const { publicClient } = await sepoliaReadContext();
  const { receipt, transaction, url } = await receiptFrom(publicClient, hash, quote.wallet, universalRouter);
  const tokenIn = market.tokens[quote.from], tokenOut = market.tokens[quote.to];
  const expected = swapCall(pool.key, tokenIn, tokenOut, quote);
  if (transaction.input !== expected.data) throw new ProviderFailure('This transaction does not match the approved quote.', 'denied');
  const zeroForOne = tokenIn === pool.key.currency0;
  const swaps = parseEventLogs({ abi: poolEvents, eventName: 'Swap', logs: receipt.logs, strict: true })
    .filter(({ address, args }) => address.toLowerCase() === poolManager.toLowerCase() && args.sender === universalRouter && args.id === pool.id);
  if (swaps.length !== 1) throw new ProviderFailure('The receipt does not contain the expected pool swap.', 'denied');
  const { amount0, amount1 } = swaps[0].args;
  const paid = -(zeroForOne ? amount0 : amount1), output = zeroForOne ? amount1 : amount0;
  const transfers = parseEventLogs({ abi: erc20Abi, eventName: 'Transfer', logs: receipt.logs, strict: true });
  const sent = transfers.find(({ address, args }) => address.toLowerCase() === tokenIn.toLowerCase()
    && args.from === quote.wallet && args.to === poolManager && args.value === paid);
  const credit = transfers.find(({ address, args }) => address.toLowerCase() === tokenOut.toLowerCase()
    && args.from === poolManager && args.to === quote.wallet && args.value === output);
  if (!sent || !credit || paid !== BigInt(quote.amountIn) || output < BigInt(quote.minOut)) {
    throw new ProviderFailure('The receipt does not match the bank’s quoted amount and wallet delivery.', 'denied');
  }
  if (quote.pool === 'guarded' && !parseEventLogs({ abi: reserveAbi, eventName: 'ReserveUpdated', logs: receipt.logs, strict: true })
    .some(({ address, args }) => address.toLowerCase() === pool.key.hooks.toLowerCase() && args.poolId === pool.id)) {
    throw new ProviderFailure('The guarded swap receipt has no reserve accounting.', 'denied');
  }
  return { hash, output: output.toString(), url, blockNumber: receipt.blockNumber };
}
