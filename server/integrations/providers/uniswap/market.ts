import { erc20Abi, formatUnits, getAddress, isAddress, parseAbi, zeroAddress } from 'viem';
import { ProviderFailure } from '../../provider';
import type { sepoliaReadContext } from '../../signing/sepolia';

export const factory = '0x0227628f3F023bb0B980b67D528571c95c6DaC1c';
export const quoter = '0xEd1f6473345F45b75F8179591dd5bA1888cf2FB3';
export const router = '0x3bFA4769FB09eefC5a80d6E87c3B9C650f7Ae48E';
export const weth = getAddress('0xfff9976782d46cc05630d1f6ebab18b2324d6b14');
export const usdc = getAddress('0x1c7d4b196cb0c7b01d743fbc6116a902379c7238');
const allowedFees = [100, 500, 3000, 10000];
const quoteLifetimeMs = 120_000;
const tradeCap = 5_000_000_000_000_000n;
const mosaicMinimum = 2;

export const routerAbi = parseAbi([
  'function exactInputSingle((address tokenIn, address tokenOut, uint24 fee, address recipient, uint256 amountIn, uint256 amountOutMinimum, uint160 sqrtPriceLimitX96) params) payable returns (uint256 amountOut)',
  'function multicall(uint256 deadline, bytes[] data) payable returns (bytes[] results)',
]);
export const wethAbi = parseAbi(['function deposit() payable']);
const factoryAbi = parseAbi(['function getPool(address tokenA, address tokenB, uint24 fee) view returns (address pool)']);
const quoterAbi = parseAbi(['function quoteExactInputSingle((address tokenIn, address tokenOut, uint256 amountIn, uint24 fee, uint160 sqrtPriceLimitX96) params) returns (uint256 amountOut, uint160 sqrtPriceX96After, uint32 initializedTicksCrossed, uint256 gasEstimate)']);

type ReadClient = Awaited<ReturnType<typeof sepoliaReadContext>>['publicClient'];

export function readMarketConfig(env = process.env) {
  const tokenIn = env.UNISWAP_TOKEN_IN ?? weth;
  const tokenOut = env.UNISWAP_TOKEN_OUT ?? usdc;
  const fee = Number(env.UNISWAP_POOL_FEE ?? 3000);
  const perTile = env.UNISWAP_INPUT_PER_TILE ?? '20000000000000';
  if (!isAddress(tokenIn) || !isAddress(tokenOut) || !allowedFees.includes(fee) || !/^\d{1,16}$/.test(perTile)) {
    throw new ProviderFailure('Configure valid Sepolia token addresses, a supported fee tier, and integer input units.');
  }
  if (tokenIn.toLowerCase() === tokenOut.toLowerCase() || tokenIn === zeroAddress || tokenOut === zeroAddress || BigInt(perTile) <= 0n) {
    throw new ProviderFailure('The market requires two distinct nonzero tokens and a positive input per tile.');
  }
  return { tokenIn: getAddress(tokenIn), tokenOut: getAddress(tokenOut), fee, perTile: BigInt(perTile) };
}

export function amountForOffer(perTile: bigint, offer: number) {
  if (!Number.isSafeInteger(offer) || offer < 1 || offer > 20 || perTile <= 0n) {
    throw new ProviderFailure('Offer between one and twenty tiles.');
  }
  const amount = perTile * BigInt(offer);
  if (amount > tradeCap) throw new ProviderFailure('This quote would exceed the lab’s per-swap input cap.');
  return amount;
}

export async function readMarket(client: ReadClient, offer: number) {
  const { tokenIn, tokenOut, fee, perTile } = readMarketConfig();
  const amountIn = amountForOffer(perTile, offer);
  const pool = await client.readContract({ address: factory, abi: factoryAbi, functionName: 'getPool', args: [tokenIn, tokenOut, fee] });
  if (pool === zeroAddress) throw new ProviderFailure('The configured Uniswap pool does not exist on Sepolia.');
  const [quote, decimals, inputToken, outputToken] = await Promise.all([
    client.simulateContract({ address: quoter, abi: quoterAbi, functionName: 'quoteExactInputSingle',
      args: [{ tokenIn, tokenOut, fee, amountIn, sqrtPriceLimitX96: 0n }] }),
    client.readContract({ address: tokenOut, abi: erc20Abi, functionName: 'decimals' }),
    client.readContract({ address: tokenIn, abi: erc20Abi, functionName: 'symbol' }),
    client.readContract({ address: tokenOut, abi: erc20Abi, functionName: 'symbol' }),
  ]);
  const outputUnits = quote.result[0];
  const minOut = outputUnits * 995n / 1000n;
  const output = Number(formatUnits(outputUnits, decimals));
  const minimum = Number(formatUnits(minOut, decimals));
  const eligible = minimum >= mosaicMinimum;
  return { pool, minimum, output, offer, inputToken, outputToken, tokenIn, tokenOut, fee, decimals, eligible,
    minOut: minOut.toString(), amountIn: amountIn.toString(), expiresAt: Date.now() + quoteLifetimeMs };
}
