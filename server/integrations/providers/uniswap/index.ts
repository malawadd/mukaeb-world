import { encodeFunctionData, erc20Abi, formatUnits, parseEventLogs } from 'viem';
import type { Operation, OperationResult } from '../../../../src/integrations/contracts';
import { ProviderFailure, type Provider, type ProviderContext } from '../../provider';
import { hasSigningSecret, sepoliaContext, sepoliaReadContext, sepoliaTransaction } from '../../signing/sepolia';
import { amountForOffer, readMarket, readMarketConfig, router, routerAbi, weth, wethAbi } from './market';

function quoteData(previous: Operation | undefined) {
  if (previous?.station !== 'uniswap' || previous.mode !== 'testnet' || previous.action !== 'quote' || previous.status !== 'ready') {
    throw new ProviderFailure('Get a fresh Sepolia quote before swapping.');
  }
  const data = previous.data;
  if (!data || data.eligible !== true || typeof data.expiresAt !== 'number' || typeof data.minOut !== 'string'
    || typeof data.amountIn !== 'string' || typeof data.decimals !== 'number' || typeof data.outputToken !== 'string'
    || typeof data.tokenIn !== 'string' || typeof data.tokenOut !== 'string' || typeof data.fee !== 'number'
    || typeof data.minimum !== 'number') {
    throw new ProviderFailure('The quote does not cover the mosaic minimum.', 'denied');
  }
  return { expiresAt: data.expiresAt, minOut: BigInt(data.minOut), amountIn: BigInt(data.amountIn),
    decimals: data.decimals, outputToken: data.outputToken, offer: previous.input.offer,
    tokenIn: data.tokenIn, tokenOut: data.tokenOut, fee: data.fee, minimum: data.minimum };
}

function requireFresh(expiresAt: number, now = Date.now()) {
  if (expiresAt <= now) throw new ProviderFailure('The quote expired. Refresh it before trading.', 'denied');
}

async function settle(quoteId: string, context: ProviderContext): Promise<OperationResult> {
  const quote = quoteData(context.previous(quoteId));
  const { tokenIn, tokenOut, fee, perTile } = readMarketConfig();
  if (tokenIn !== quote.tokenIn || tokenOut !== quote.tokenOut || fee !== quote.fee
    || amountForOffer(perTile, quote.offer) !== quote.amountIn) {
    throw new ProviderFailure('The test market changed. Request a new quote.');
  }
  const signer = await sepoliaContext();
  const { account, publicClient } = signer;
  const { amountIn, minOut, expiresAt } = quote;

  if (!context.stepState('swap')) {
    if (!context.stepState('wrap') && !context.stepState('approve')) requireFresh(expiresAt);
    const balance = await publicClient.readContract({ address: tokenIn, abi: erc20Abi, functionName: 'balanceOf', args: [account.address] });
    if (context.stepState('wrap') || balance < amountIn) {
      if (tokenIn !== weth) throw new ProviderFailure('The test wallet needs more of the configured input token.');
      const deficit = balance < amountIn ? amountIn - balance : 0n;
      await sepoliaTransaction(context, signer, 'wrap', {
        to: weth, value: deficit, data: encodeFunctionData({ abi: wethAbi, functionName: 'deposit' }),
      });
    }
    const approval = await publicClient.readContract({ address: tokenIn, abi: erc20Abi, functionName: 'allowance', args: [account.address, router] });
    if (context.stepState('approve') || approval < amountIn) {
      await sepoliaTransaction(context, signer, 'approve', {
        to: tokenIn, data: encodeFunctionData({ abi: erc20Abi, functionName: 'approve', args: [router, amountIn] }),
      });
    }
    requireFresh(expiresAt);
  }
  const swap = encodeFunctionData({ abi: routerAbi, functionName: 'exactInputSingle', args: [{ tokenIn, tokenOut, fee,
    recipient: account.address, amountIn, amountOutMinimum: minOut, sqrtPriceLimitX96: 0n }] });
  const { receipt, evidence } = await sepoliaTransaction(context, signer, 'swap', {
    to: router, data: encodeFunctionData({ abi: routerAbi, functionName: 'multicall', args: [BigInt(Math.floor(expiresAt / 1000)), [swap]] }),
  });
  const transfer = parseEventLogs({ abi: erc20Abi, eventName: 'Transfer', logs: receipt.logs })
    .filter((log) => log.address.toLowerCase() === tokenOut.toLowerCase() && log.args.to.toLowerCase() === account.address.toLowerCase())
    .reduce((sum, log) => sum + log.args.value, 0n);
  if (transfer < minOut) throw new ProviderFailure('The transaction confirmed without the expected token receipt.', 'failed');

  return { status: 'confirmed', message: `The testnet swap settled. The broker has enough tiles for the mosaic.`,
    data: { output: formatUnits(transfer, quote.decimals), outputToken: quote.outputToken, minimum: quote.minimum },
    receipts: [context.stepState('wrap')?.receipt, context.stepState('approve')?.receipt, evidence].filter((entry) => entry !== undefined) };
}

export const uniswapProvider: Provider = {
  status() {
    try { readMarketConfig(); } catch { return { network: 'Ethereum Sepolia', testnet: false, reason: 'Configure the Sepolia test market.' }; }
    const reason = hasSigningSecret() ? undefined : 'Live quotes are available. Swaps require a funded Sepolia signer.';
    return { network: 'Ethereum Sepolia', testnet: true, reason };
  },
  async run(request, context) {
    if (request.station !== 'uniswap') throw new ProviderFailure('This station does not belong to Uniswap.', 'failed');
    if (request.action === 'swap') return settle(request.input.quoteId, context);
    if (request.action === 'quote') {
      const { publicClient } = await sepoliaReadContext();
      const data = await readMarket(publicClient, request.input.offer);
      return { status: 'ready', message: data.eligible ? 'This quote covers the mosaic order.' : 'This offer does not cover two tiles at minimum.',
        data, receipts: [{ kind: 'simulation', reference: data.pool, url: `https://sepolia.etherscan.io/address/${data.pool}` }] };
    }
    throw new ProviderFailure('This swap action is unsupported.', 'failed');
  },
};
