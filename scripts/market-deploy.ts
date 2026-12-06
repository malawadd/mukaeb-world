import { encodeFunctionData, erc20Abi, getAddress, isAddress, parseAbi, zeroAddress, type Address, type Hex } from 'viem';
import { sepoliaContext, sepoliaTransaction } from '../server/integrations/signing/sepolia';
import { marketChainId, permit2, poolManager, positionManager, quoter, stateView, stateViewAbi, universalRouter } from '../server/market/bank-abi';
import { manifestPath } from '../server/market/bank-config';
import type { PoolKey, TownDeployment } from '../server/market/bank-types';
import { compileMarket, creation, mineReserveHook } from './market-deploy-code';
import { openDeploymentJournal, writeMarketJson } from './market-deploy-journal';
import { liquidityBudget, reserveCap, seedGuarded, seedStandard } from './market-deploy-liquidity';

const supply = 10_000_000_000n;
const starterAmount = 50_000_000n;
const allowed = new Set(['--plan', '--apply', '--confirm-sepolia', '--standard-only']);
const args = process.argv.slice(2);
if (args.some((arg) => !allowed.has(arg)) || args.includes('--plan') && args.includes('--apply')) {
  throw new Error('Use --plan or --apply --confirm-sepolia, with optional --standard-only.');
}
const apply = args.includes('--apply');
const guarded = !args.includes('--standard-only');

try { process.loadEnvFile('.env.integrations.local'); }
catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }

function starterWallet() {
  const value = process.env.MARKET_STARTER_WALLET;
  if (!value) return undefined;
  if (!isAddress(value) || getAddress(value) === zeroAddress) throw new Error('MARKET_STARTER_WALLET must be a nonzero wallet address.');
  return getAddress(value);
}

const plan = {
  chainId: marketChainId,
  currencies: [{ name: 'Windscar Marks', symbol: 'WIND' }, { name: 'Glasswind Seals', symbol: 'GLASS' }],
  decimals: 6, supply: supply.toString(), eachPoolInput: liquidityBudget.toString(),
  starter: starterWallet(), starterWind: starterAmount.toString(),
  poolManager, positionManager, quoter, universalRouter, permit2,
  guarded, guardedSealsCap: reserveCap.toString(), output: manifestPath(),
};

async function main() {
  const contracts = await compileMarket();
  if (!apply) { console.log(JSON.stringify({ mode: 'plan', ...plan }, null, 2)); return; }
  if (!args.includes('--confirm-sepolia')) throw new Error('Review --plan, then explicitly apply with --confirm-sepolia.');
  const signer = await sepoliaContext(process.env.MARKET_DEPLOYER_KEY ? 'MARKET_DEPLOYER_KEY' : 'WALLET_SECRET');
  const issuer = await sepoliaContext(process.env.MARKET_OFFER_KEY ? 'MARKET_OFFER_KEY' : 'WALLET_SECRET');
  const owner = signer.account.address, checkoutIssuer = issuer.account.address, { publicClient } = signer;
  if (plan.starter === owner) throw new Error('Use a separate test wallet as MARKET_STARTER_WALLET.');
  const upstream = [poolManager, positionManager, quoter, universalRouter, permit2, stateView] as const;
  const code = await Promise.all(upstream.map((address) => publicClient.getBytecode({ address })));
  if (code.some((value) => !value || value === '0x')) throw new Error('Official Sepolia Uniswap v4 contracts are missing.');
  const output = manifestPath();
  const inputs = JSON.stringify({ ...plan, guarded: undefined, checkoutIssuer });
  const journal = await openDeploymentJournal(`${output}.journal.json`, { chainId: marketChainId, inputs, owner });
  try {
    const receipts = journal.confirmed() as Record<string, Hex>;
    async function send(name: string, data: Hex, to?: Address) {
      // Current Sepolia charges more gas for new contract code and state than older local forks.
      const bootstrap = !to || name === 'guarded:hook' || name.endsWith(':seed');
      const result = await sepoliaTransaction(journal.context, signer, name, { data, to, maximumGas: bootstrap ? 12_000_000n : 2_500_000n });
      await journal.persist();
      receipts[name] = result.receipt.transactionHash;
      console.log(`${name} ${result.evidence.url}`);
      return result.receipt;
    }
    async function deploy(name: Parameters<typeof creation>[1], label: string, values: readonly unknown[]) {
      const deployed = await send(label, creation(contracts, name, values));
      if (!deployed.contractAddress) throw new Error(`No contract address for ${label}.`);
      return getAddress(deployed.contractAddress);
    }
    const wind = await deploy('TownCurrency', 'currency:wind', ['Windscar Marks', 'WIND', supply, owner]);
    const glass = await deploy('TownCurrency', 'currency:glass', ['Glasswind Seals', 'GLASS', supply, owner]);
    const checkout = await deploy('MarketCheckout', 'checkout', [checkoutIssuer, wind, glass]);
    if (plan.starter) await send('starter:wind', encodeFunctionData({ abi: erc20Abi, functionName: 'transfer',
      args: [plan.starter, starterAmount] }), wind);
    const [currency0, currency1] = [wind, glass].sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
    const key: PoolKey = { currency0, currency1, fee: 3000, tickSpacing: 60, hooks: zeroAddress };
    const standard = await seedStandard(send, key, owner, publicClient, journal.context);
    const deployment: TownDeployment = { chainId: marketChainId, tokens: { wind, glass }, checkout,
      checkoutIssuer, treasury: owner, pools: { standard }, receipts };
    async function publish() {
      const liquidity = await Promise.all(Object.values(deployment.pools).map(({ id }) => publicClient.readContract({
        address: stateView, abi: stateViewAbi, functionName: 'getLiquidity', args: [id],
      })));
      if (liquidity.some((value) => value === 0n)) throw new Error('A deployed pool has no active liquidity.');
      await writeMarketJson(output, deployment);
    }
    // Keep a verified standard counter available while a guarded deployment is reconciled.
    if (!journal.context.stepState('guarded:seed')) await publish();
    if (guarded || journal.context.stepState('guarded:seed')) {
      const treasury = await deploy('TownBankTreasury', 'guarded:treasury', [poolManager, owner, currency0, currency1]);
      const factory = await deploy('ReserveHookFactory', 'guarded:factory', []);
      const hookArgs = [poolManager, owner, treasury, currency0, currency1, glass, reserveCap] as const;
      const hook = mineReserveHook(factory, owner, creation(contracts, 'TownReserveHook', hookArgs));
      await send('guarded:hook', encodeFunctionData({
        abi: parseAbi(['function deploy(bytes32 salt, address manager, address treasury, address currency0, address currency1, address reserve, uint128 cap) returns (address)']),
        functionName: 'deploy', args: [hook.salt, poolManager, treasury, currency0, currency1, glass, reserveCap],
      }), factory);
      const hookCode = await publicClient.getBytecode({ address: hook.address });
      if (!hookCode || hookCode === '0x') throw new Error('The CREATE2 reserve hook was not deployed at its permission-bearing address.');
      deployment.pools.guarded = await seedGuarded(send, { ...key, hooks: hook.address }, treasury);
    }
    await publish();
    console.log(`Verified deployment manifest: ${output}`);
  } finally { await journal.close(); }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Market deployment failed.');
  process.exitCode = 1;
});
