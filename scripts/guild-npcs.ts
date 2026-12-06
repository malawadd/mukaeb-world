import { resolve } from 'node:path';
import { encodeDeployData, encodeFunctionData, getAddress, keccak256, parseAbi, type Address, type Hex } from 'viem';
import { OperationStore } from '../server/integrations/store';
import { sepoliaContext, sepoliaTransaction } from '../server/integrations/signing/sepolia';
import { guildJournal, guildNpcOwner } from '../server/market/guild-book';
import { guildAgent, guildChain, townUnits, vaultAbi, vaultPolicy } from '../server/market/guild-chain';
import { publishGuildNames } from '../server/market/guild-ens';
import { guildReceipt } from '../server/market/guild-operations';
import { GuildOrdersLive } from '../server/market/guild-orders-live';
import { MarketStore } from '../server/market/store';
import { compileGuild } from './guild-deploy-code';
import { openDeploymentJournal, writeMarketJson } from './market-deploy-journal';

if (process.argv.slice(2).join(' ') !== '--apply --confirm-sepolia') throw new Error('Use --apply --confirm-sepolia.');
process.loadEnvFile('.env.integrations.local');
const chain = await guildChain();
const operator = await sepoliaContext(process.env.MARKET_GUILD_OPERATOR_KEY ? 'MARKET_GUILD_OPERATOR_KEY' : 'WALLET_SECRET');
const owner = operator.account.address;
if (chain.operator !== owner) throw new Error('Use the configured Guild operator.');
const { vault: artifact } = await compileGuild();
const names = ['glasswind', 'windscar'] as const;
const { tokens } = chain.market;
const inputs = JSON.stringify({ registrar: chain.registrar, codeHash: keccak256(artifact.bytecode), names,
  ensParent: chain.parent, identities: names.map((id) => guildAgent(id).address), tokens });
const journal = await openDeploymentJournal('.integration-lab/traders-guild-npcs.json', { chainId: chain.chain.id, owner, inputs });
const location = resolve(process.env.MARKET_DATA_DIRECTORY || '.integration-lab/caravan-live');
const store = new MarketStore(resolve(location, 'market.sqlite'), 'caravan-exchange');
const operations = new OperationStore(resolve(location, 'market-worker.sqlite'));
const orders = new GuildOrdersLive(store, operations);
const info: Record<string, unknown> = {};
const abi = [...vaultAbi, ...parseAbi(['function activate()', 'function registrar() view returns (address)'])];
const rules = (['copper-ore', 'rough-hide', 'glass-sand'] as const).map((item) =>
  ({ item, side: 'bid' as const, price: item === 'rough-hide' ? 3 : 2, coin: 'GLASS' as const, quantity: 10 }));

try {
  async function send(step: string, data: Hex, to?: Address, value?: bigint) {
    const result = await sepoliaTransaction(journal.context, operator, step, { data, to, value, maximumGas: to ? 2_500_000n : 22_000_000n });
    await journal.persist();
    console.log(step, result.evidence.url);
    return result.receipt;
  }
  for (const id of names) {
    const clerk = guildAgent(id).address;
    const data = encodeDeployData({ ...artifact, args: [owner, clerk, owner, tokens.wind, tokens.glass] });
    const created = await send(`${id}:vault`, data);
    if (!created.contractAddress) throw new Error('Missing NPC vault address.');
    const vault = getAddress(created.contractAddress);
    await send(`${id}:activate`, encodeFunctionData({ abi, functionName: 'activate' }), vault);
    const prefix = `${id}:`;
    const scope = journal.context;
    const identity = await publishGuildNames({ ...scope, step: (key, run) => scope.step(prefix + key, run),
      stepState: (key) => scope.stepState(prefix + key), reconcileStep: (key, receipt) => scope.reconcileStep(prefix + key, receipt) },
    { parent: chain.parent, id, slug: id === 'glasswind' ? 'glasswind-outfitter' : 'windscar-provisioner', vault, signer: clerk });
    await journal.persist();
    store.change('testnet', (book) => {
      const shop = guildJournal(book, 'testnet').shops[id];
      Object.assign(shop, { ens: identity.ens, clerkEns: identity.clerkEns, vault, signer: clerk,
        receipts: [guildReceipt(created.transactionHash), ...(identity.receipt ? [identity.receipt] : [])] });
    });
    info[id] = { vault, clerk, ens: identity.ens, clerkEns: identity.clerkEns, receipt: identity.receipt };
    await writeMarketJson('.evidence/traders-guild/live-npcs.json', info);
  }
  const vault = store.change('testnet', (book) => guildJournal(book, 'testnet').shops.glasswind.vault!);
  const funded = await send('glasswind:seed', encodeFunctionData({
    abi: parseAbi(['function transfer(address to,uint256 amount) returns (bool)']),
    functionName: 'transfer', args: [vault, townUnits(70)],
  }), tokens.glass);
  await send('glasswind:gas', '0x', guildAgent('glasswind').address, 1_000_000_000_000_000n);
  const block = await chain.publicClient.getBlock({ blockNumber: funded.blockNumber });
  const policy = vaultPolicy(tokens.glass, 'GLASS', townUnits(70), block.timestamp + 90n * 86_400n, rules);
  await send('glasswind:mandate', encodeFunctionData({ abi, functionName: 'configureShop', args: [[policy], false] }), vault);
  store.change('testnet', (book) => {
    guildJournal(book, 'testnet').shops.glasswind.mandate = { budget: { GLASS: 70, WIND: 0 }, rules, paused: false };
  });
  const bids = [];
  for (const [index, rule] of rules.entries()) {
    const result = await orders.bid(guildNpcOwner, { ...rule, type: 'bid', id: `a8c22144-0cae-4be9-8692-00000000000${index}` });
    bids.push(result);
  }
  await writeMarketJson('.evidence/traders-guild/live-npcs.json', { ...info, bids });
  console.log(JSON.stringify({ ...info, bids }, null, 2));
} finally { await journal.close(); }
