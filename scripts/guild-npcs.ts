import { resolve } from 'node:path';
import { encodeDeployData, encodeFunctionData, getAddress, keccak256, parseAbi, type Address, type Hex } from 'viem';
import { OperationStore } from '../server/integrations/store';
import { sepoliaContext, sepoliaTransaction } from '../server/integrations/signing/sepolia';
import { guildJournal } from '../server/market/guild-book';
import { guildAgent, guildChain, townUnits, vaultAbi, vaultPolicy } from '../server/market/guild-chain';
import { publishGuildNames } from '../server/market/guild-ens';
import { guildReceipt } from '../server/market/guild-operations';
import { GuildOrdersLive } from '../server/market/guild-orders-live';
import { MarketStore } from '../server/market/store';
import { compileGuild } from './guild-deploy-code';
import { marketSpecialists, isMarketSpecialist, type SpecialistId } from '../src/market/marketSpecialists';
import { specialistShelf } from '../server/market/guild-specialists';
import { openDeploymentJournal, writeMarketJson } from './market-deploy-journal';

const flags = process.argv.slice(2).join(' ');
const specialists = flags === '--specialists --apply --confirm-sepolia';
if (!specialists && flags !== '--apply --confirm-sepolia') throw new Error('Use [--specialists] --apply --confirm-sepolia.');
process.loadEnvFile('.env.integrations.local');
const chain = await guildChain();
const operator = await sepoliaContext(process.env.MARKET_GUILD_OPERATOR_KEY ? 'MARKET_GUILD_OPERATOR_KEY' : 'WALLET_SECRET');
const owner = operator.account.address;
if (chain.operator !== owner) throw new Error('Use the configured Guild operator.');
const { vault: artifact } = await compileGuild();
const names = specialists ? Object.keys(marketSpecialists) as SpecialistId[] : ['glasswind', 'windscar'] as const;
const { tokens } = chain.market;
const inputs = JSON.stringify({ registrar: chain.registrar, codeHash: keccak256(artifact.bytecode), names,
  ensParent: chain.parent, identities: names.map((id) => guildAgent(id).address), tokens });
const file = specialists ? 'traders-guild-specialists' : 'traders-guild-npcs';
const journal = await openDeploymentJournal(`.integration-lab/${file}.json`, { chainId: chain.chain.id, owner, inputs });
const location = resolve(process.env.MARKET_TESTNET_DATA_DIRECTORY || process.env.MARKET_DATA_DIRECTORY || '.integration-lab/caravan-live');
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
    { parent: chain.parent, id, slug: isMarketSpecialist(id) ? id : id === 'glasswind' ? 'glasswind-outfitter' : 'windscar-provisioner', vault, signer: clerk });
    await journal.persist();
    store.change('testnet', (book) => {
      const guild = guildJournal(book, 'testnet');
      const shop = guild.shops[id];
      Object.assign(shop, { ens: identity.ens, clerkEns: identity.clerkEns, vault, signer: clerk,
        receipts: [guildReceipt(created.transactionHash), ...(identity.receipt ? [identity.receipt] : [])] });
      if (isMarketSpecialist(id)) specialistShelf(guild, id);
    });
    info[id] = { vault, clerk, ens: identity.ens, clerkEns: identity.clerkEns, receipt: identity.receipt };
    await writeMarketJson(`.evidence/traders-guild/${specialists ? 'live-specialists' : 'live-npcs'}.json`, info);
  }
  const buyers = specialists ? Object.keys(marketSpecialists) as SpecialistId[] : ['glasswind'] as const;
  const bids = [];
  for (const id of buyers) {
    const spec = isMarketSpecialist(id) ? marketSpecialists[id] : null;
    const terms = spec ? [{ item: spec.item, side: 'bid' as const, price: spec.bid, coin: spec.coin, quantity: 6 }] : rules;
    const amount = terms.reduce((total, term) => total + term.price * term.quantity, 0);
    const vault = store.read('testnet', (book) => guildJournal(book, 'testnet').shops[id].vault!);
    const funded = await send(`${id}:seed`, encodeFunctionData({
      abi: parseAbi(['function transfer(address to,uint256 amount) returns (bool)']),
      functionName: 'transfer', args: [vault, townUnits(amount)],
    }), tokens.glass);
    await send(`${id}:gas`, '0x', guildAgent(id).address, 1_000_000_000_000_000n);
    const block = await chain.publicClient.getBlock({ blockNumber: funded.blockNumber });
    const policy = vaultPolicy(tokens.glass, 'GLASS', townUnits(amount), block.timestamp + 90n * 86_400n, terms);
    await send(`${id}:mandate`, encodeFunctionData({ abi, functionName: 'configureShop', args: [[policy], false] }), vault);
    store.change('testnet', (book) => {
      guildJournal(book, 'testnet').shops[id].mandate = { budget: { GLASS: amount, WIND: 0 }, rules: terms, paused: false };
    });
    for (const [index, rule] of terms.entries()) {
      const suffix = spec ? 100 + Object.keys(marketSpecialists).indexOf(id) : index;
      const orderId = `a8c22144-0cae-4be9-8692-${String(suffix).padStart(12, '0')}`;
      bids.push(await orders.bid(`guild:${id}`, { ...rule, type: 'bid', id: orderId }));
    }
  }
  await writeMarketJson(`.evidence/traders-guild/${specialists ? 'live-specialists' : 'live-npcs'}.json`, { ...info, bids });
  console.log(JSON.stringify({ ...info, bids }, null, 2));
} finally { await journal.close(); }
