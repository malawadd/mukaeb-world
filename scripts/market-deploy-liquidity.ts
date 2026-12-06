import { encodeAbiParameters, encodeFunctionData, erc20Abi, parseAbi, parseAbiParameters, parseEventLogs, type Address, type Hex,
  type TransactionReceipt } from 'viem';
import {
  packActions, permit2, permitAbi, poolEvents, poolIdentifier, poolManager, poolTuple, positionManager,
} from '../server/market/bank-abi';
import type { PoolKey } from '../server/market/bank-types';
import type { MarketReadClient } from '../server/market/bank-chain';
import type { ProviderContext } from '../server/integrations/provider';

export const reserveCap = 100_000_000n;
export const liquidityBudget = 500_000_000n;
export const initialPrice = 2n ** 96n;
const bounds = [-887220, 887220] as const;
type Send = (name: string, data: Hex, to?: Address) => Promise<TransactionReceipt>;

export function assertLiquidity(receipt: TransactionReceipt, key: PoolKey) {
  const expected = poolIdentifier(key);
  const events = receipt.logs.filter(({ address }) => address.toLowerCase() === poolManager.toLowerCase());
  const initialized = parseEventLogs({ abi: poolEvents, eventName: 'Initialize', logs: events, strict: true })
    .some(({ args }) => args.id === expected && args.sqrtPriceX96 === initialPrice);
  const funded = parseEventLogs({ abi: poolEvents, eventName: 'ModifyLiquidity', logs: events, strict: true })
    .some(({ args }) => args.id === expected && args.liquidityDelta === liquidityBudget
      && args.tickLower === bounds[0] && args.tickUpper === bounds[1]);
  if (!initialized || !funded) throw new Error('Initial liquidity receipt does not match this bank pool.');
  return { key, id: expected };
}

export async function seedStandard(send: Send, key: PoolKey, owner: Address, client: MarketReadClient, context: ProviderContext) {
  const abi = parseAbi([
    `function initializePool(${poolTuple} key, uint160 sqrtPriceX96) returns (int24)`,
    'function modifyLiquidities(bytes unlockData, uint256 deadline) payable',
    'function multicall(bytes[] data) payable returns (bytes[] results)',
  ]);
  const window = Math.floor(Date.now() / 900_000);
  const deadline = (window + 4) * 900;
  if (!context.stepState('standard:seed')) {
    for (const [i, coin] of [key.currency0, key.currency1].entries()) {
      await send(`standard:token-approval:${i}`, encodeFunctionData({ abi: erc20Abi, functionName: 'approve',
        args: [permit2, liquidityBudget] }), coin);
      const [amount, expiry] = await client.readContract({
        address: permit2, abi: permitAbi, functionName: 'allowance', args: [owner, coin, positionManager],
      });
      if (amount >= liquidityBudget && expiry > Math.floor(Date.now() / 1_000) + 180) continue;
      const id = `standard:permit:${i}`;
      const step = context.stepState(id)?.receipt ? `${id}:${window}` : id;
      await send(step, encodeFunctionData({ abi: permitAbi, functionName: 'approve',
        args: [coin, positionManager, liquidityBudget, deadline] }), permit2);
    }
  }
  const mint = encodeAbiParameters(parseAbiParameters(
    `${poolTuple} pool, int24 lower, int24 upper, uint256 liquidity, uint128 amount0Max, uint128 amount1Max, address owner, bytes hookData`,
  ), [key, ...bounds, liquidityBudget, liquidityBudget, liquidityBudget, owner, '0x']);
  const settle = encodeAbiParameters(parseAbiParameters('address currency0, address currency1'), [key.currency0, key.currency1]);
  const data = encodeAbiParameters(packActions, ['0x020d', [mint, settle]]);
  const transactions = [
    encodeFunctionData({ abi, functionName: 'initializePool', args: [key, initialPrice] }),
    encodeFunctionData({ abi, functionName: 'modifyLiquidities', args: [data, BigInt(deadline)] }),
  ];
  return assertLiquidity(await send('standard:seed', encodeFunctionData({ abi, functionName: 'multicall',
    args: [transactions] }), positionManager), key);
}

export async function seedGuarded(send: Send, key: PoolKey, treasury: Address) {
  for (const [i, coin] of [key.currency0, key.currency1].entries()) {
    await send(`guarded:fund:${i}`, encodeFunctionData({ abi: erc20Abi, functionName: 'transfer',
      args: [treasury, liquidityBudget] }), coin);
  }
  const data = encodeFunctionData({
    abi: parseAbi(['function launch(address hook, uint128 liquidity, uint128 max0, uint128 max1)']),
    functionName: 'launch', args: [key.hooks, liquidityBudget, liquidityBudget, liquidityBudget],
  });
  return assertLiquidity(await send('guarded:seed', data, treasury), key);
}
