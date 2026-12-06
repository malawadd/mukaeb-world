import { encodeFunctionData, erc20Abi, formatEther, formatUnits } from 'viem';
import { loadMarketDeployment } from '../server/market/bank-config';
import { sepoliaContext, sepoliaTransaction, type SepoliaSigner } from '../server/integrations/signing/sepolia';
import { openDeploymentJournal } from './market-deploy-journal';

export async function fundGuildTestWallets(wallets: SepoliaSigner[], apply: boolean) {
  const funder = await sepoliaContext(process.env.MARKET_DEPLOYER_KEY ? 'MARKET_DEPLOYER_KEY' : 'WALLET_SECRET');
  const glass = loadMarketDeployment().tokens.glass;
  const address = funder.account.address;
  const targets = wallets.map((wallet) => wallet.account.address);
  if (targets.includes(address) || new Set(targets).size !== targets.length) throw new Error('Use distinct Guild test wallets.');
  const journal = apply ? await openDeploymentJournal('.integration-lab/traders-guild-funding.json', {
    chainId: 11155111, owner: address, inputs: JSON.stringify({ targets, glass, amount: '25', minimumEth: '0.002' }),
  }) : null;
  try {
    for (const [index, target] of targets.entries()) {
      const [before, eth] = await Promise.all([funder.publicClient.readContract({ address: glass,
        abi: erc20Abi, functionName: 'balanceOf', args: [target] }), funder.publicClient.getBalance({ address: target })]);
      console.log(`Guild test wallet ${target} has ${formatUnits(before, 6)} test GLASS and ${formatEther(eth)} Sepolia ETH.`);
      if (!journal) continue;
      if (before < 20_000_000n || journal.context.stepState(`test-wallet:${index}:glass`)) {
        const { evidence } = await sepoliaTransaction(journal.context, funder, `test-wallet:${index}:glass`, {
          to: glass, data: encodeFunctionData({ abi: erc20Abi, functionName: 'transfer', args: [target, 25_000_000n] }),
        });
        await journal.persist();
        console.log(evidence.url);
      }
      if (eth < 2_000_000_000_000_000n || journal.context.stepState(`test-wallet:${index}:eth`)) {
        const { evidence } = await sepoliaTransaction(journal.context, funder, `test-wallet:${index}:eth`,
          { to: target, value: 2_000_000_000_000_000n, data: '0x' });
        await journal.persist();
        console.log(evidence.url);
      }
    }
  } finally { await journal?.close(); }
}

if (process.argv[1]?.endsWith('guild-test-funds.ts')) {
  process.loadEnvFile('.env.integrations.local');
  process.loadEnvFile('.integration-lab/caravan-test-wallets.env');
  const apply = process.argv.slice(2).join(' ') === '--apply --confirm-sepolia';
  const wallets = await Promise.all(['CARAVAN_TEST_OWNER_KEY', 'CARAVAN_TEST_BUYER_KEY'].map(sepoliaContext));
  await fundGuildTestWallets(wallets, apply);
}
