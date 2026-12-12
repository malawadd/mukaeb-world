import { encodeDeployData, getAddress, keccak256, parseAbi, zeroAddress } from 'viem';
import { sepolia } from 'viem/chains';
import { loadMarketDeployment } from '../server/market/bank-config';
import { registrarAbi } from '../server/market/guild-chain';
import { guildPitchLimit } from '../src/market/guildPitches';
import { sepoliaContext, sepoliaTransaction } from '../server/integrations/signing/sepolia';
import { openDeploymentJournal, writeMarketJson } from './market-deploy-journal';
import { compileGuild } from './guild-deploy-code';

try { process.loadEnvFile('.env.integrations.local'); }
catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }

const args = process.argv.slice(2);
const apply = args.length === 2 && args.includes('--apply') && args.includes('--confirm-sepolia');
if (!apply && (args.length > 1 || args[0] && args[0] !== '--plan')) {
  throw new Error('Use --plan or --apply --confirm-sepolia.');
}
const output = process.env.MARKET_GUILD_DEPLOYMENT_FILE || '.integration-lab/traders-guild.json';
const market = loadMarketDeployment();
const { registrar: artifact } = await compileGuild();
const { bytecode } = artifact;
const predecessor = getAddress(process.env.MARKET_GUILD_PREDECESSOR || zeroAddress);
const inputs = { chainId: sepolia.id, treasury: market.treasury, tokens: market.tokens, checkout: market.checkout,
  predecessor, pitches: guildPitchLimit, fee: '10 GLASS', refundHours: 24, fillCap: '100 town coins', codeHash: keccak256(bytecode) };

if (!apply) {
  console.log(JSON.stringify({ mode: 'plan', ...inputs, output }, null, 2));
} else {
  const signer = await sepoliaContext(process.env.MARKET_GUILD_OPERATOR_KEY ? 'MARKET_GUILD_OPERATOR_KEY' : 'WALLET_SECRET');
  const operator = signer.account.address;
  const journal = await openDeploymentJournal(`${output}.journal.json`, { chainId: sepolia.id, owner: operator,
    inputs: JSON.stringify(inputs) });
  try {
    const data = encodeDeployData({ abi: artifact.abi, bytecode, args: [operator, market.treasury, market.tokens.wind, market.tokens.glass, predecessor] });
    if (!journal.context.stepState('guild:registrar')) {
      const estimate = await signer.walletClient.prepareTransactionRequest({ data, type: 'eip1559' });
      console.log(`Estimated deployment gas ${estimate.gas} at a maximum of ${estimate.maxFeePerGas} wei per gas.`);
    }
    const { receipt, evidence } = await sepoliaTransaction(journal.context, signer, 'guild:registrar', { data, maximumGas: 24_000_000n });
    await journal.persist();
    if (!receipt.contractAddress) throw new Error('Sepolia did not return a Guild registrar address.');
    const registrar = getAddress(receipt.contractAddress);
    const abi = [...registrarAbi, ...parseAbi(['function treasury() view returns (address)', 'function LICENSE_FEE() view returns (uint128)'])];
    const [verifyOperator, treasury, glass, wind, fee, pitches, previous] = await Promise.all([
      signer.publicClient.readContract({ address: registrar, abi, functionName: 'operator' }),
      signer.publicClient.readContract({ address: registrar, abi, functionName: 'treasury' }),
      signer.publicClient.readContract({ address: registrar, abi, functionName: 'glass' }),
      signer.publicClient.readContract({ address: registrar, abi, functionName: 'wind' }),
      signer.publicClient.readContract({ address: registrar, abi, functionName: 'LICENSE_FEE' }),
      signer.publicClient.readContract({ address: registrar, abi, functionName: 'PITCH_COUNT' }),
      signer.publicClient.readContract({ address: registrar, abi, functionName: 'predecessor' }),
    ]);
    if (verifyOperator !== operator || treasury !== market.treasury || glass !== market.tokens.glass ||
      wind !== market.tokens.wind || fee !== 10_000_000n || pitches !== guildPitchLimit || previous !== predecessor) throw new Error('Guild deployment verification failed.');
    await writeMarketJson(output, { ...inputs, registrar, operator, receipt: evidence });
    console.log(JSON.stringify({ registrar, operator, receipt: evidence.url, output }, null, 2));
  } finally { await journal.close(); }
}
