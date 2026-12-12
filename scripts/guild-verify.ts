import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { getAddress, type Hex } from 'viem';
import type { GuildCommand, GuildMandate } from '../src/market/guildProtocol';
import type { MarketCommand, MarketResponse, MarketSettlement } from '../src/market/protocol';
import { OperationPending } from '../server/integrations/provider';
import { sepoliaContext, sepoliaTransaction, type SepoliaSigner } from '../server/integrations/signing/sepolia';
import { OperationStore } from '../server/integrations/store';
import { guildAgent, guildChain } from '../server/market/guild-chain';
import { MarketRuntime } from '../server/market/runtime';
import { MarketStore } from '../server/market/store';
import { openDeploymentJournal, writeMarketJson } from './market-deploy-journal';

const args = new Set(process.argv.slice(2));
const options = ['--confirm-sepolia', '--license-only', '--freight-quote', '--clerk', '--craft', '--legacy', '--pay-shift'];
if (!args.has('--confirm-sepolia') || [...args].some((arg) => !options.includes(arg))) {
  throw new Error('Use --confirm-sepolia with optional --license-only, --freight-quote, --clerk, --craft, --legacy, or --pay-shift.');
}
for (const env of ['.env.integrations.local', '.integration-lab/caravan-test-wallets.env', '.integration-lab/guild-freight.env']) {
  try { process.loadEnvFile(env); } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
}

const location = resolve(process.env.MARKET_TESTNET_DATA_DIRECTORY || process.env.MARKET_DATA_DIRECTORY || '.integration-lab/caravan-live');
const origin = process.env.GUILD_VERIFY_ORIGIN || 'http://127.0.0.1:5220';
const chain = await guildChain();
const [owner, buyer, operator] = await Promise.all([
  sepoliaContext('CARAVAN_TEST_BUYER_KEY'), sepoliaContext('CARAVAN_TEST_OWNER_KEY'),
  sepoliaContext(process.env.MARKET_GUILD_OPERATOR_KEY ? 'MARKET_GUILD_OPERATOR_KEY' : 'WALLET_SECRET'),
]);
assert.equal(chain.operator, operator.account.address);
assert(new Set([owner.account.address, buyer.account.address, operator.account.address]).size === 3);
const store = new MarketStore(resolve(location, 'market.sqlite'), 'caravan-exchange');
const operations = new OperationStore(resolve(location, 'market-worker.sqlite'));
const runtime = new MarketRuntime(store, operations, { testnet: true, origin });
const id = (number: number) => `9c2b2a12-0dc9-42d8-94ab-${number.toString().padStart(12, '0')}`;
const licenseId = id(1);
const journal = await openDeploymentJournal('.integration-lab/traders-guild-live-verification-copper-dune.json', {
  chainId: chain.chain.id, owner: owner.account.address,
  inputs: JSON.stringify({ buyer: buyer.account.address, registrar: chain.registrar, pitch: 6, licenseId, location }),
});
const output = '.evidence/traders-guild/live-sepolia.json';
const previous = JSON.parse(await readFile(output, 'utf8').catch((error) => {
  if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  return '{}';
})) as Record<string, MarketSettlement | string | null>;
const evidence: Record<string, MarketSettlement | string | null> = {
  ...(previous.registrar === chain.registrar ? previous : {}), registrar: chain.registrar,
};

async function makePlayer(wallet: SepoliaSigner) {
  const { session } = store.session(undefined, false);
  async function act(command: MarketCommand) { return runtime.handle(session, 'testnet', command); }
  const { challenge } = await act({ type: 'challenge', address: wallet.account.address });
  assert(challenge);
  await act({ type: 'authenticate', challengeId: challenge.id,
    signature: await wallet.account.signMessage({ message: challenge.message }) });
  return { act, guild: (action: GuildCommand) => act({ type: 'guild', action }), wallet };
}
type Player = Awaited<ReturnType<typeof makePlayer>>;

async function verify(name: string, player: Player, initial: MarketResponse) {
  let settlement = initial.settlement;
  assert(settlement, `Missing settlement for ${name}`);
  const { id, transactions } = settlement;
  let hash = settlement.hash;
  if (settlement.status === 'ready' && transactions?.length) {
    for (const [index, call] of transactions.entries()) {
      const result = await sepoliaTransaction(journal.context, player.wallet, `${id}:${index}`, {
        to: call.to, data: call.data, maximumGas: 24_000_000n,
      });
      await journal.persist();
      console.log(call.label, result.evidence.url);
      hash = result.receipt.transactionHash;
    }
  }
  for (let attempt = 0; settlement.status === 'pending' || settlement.status === 'ready'; attempt++) {
    assert(hash, `No transaction evidence to resume ${name}`);
    assert(attempt < 5, `${name} is awaiting confirmation`);
    const response = await player.act({ type: 'receipt', id, hash }).catch((error) => {
      if (error instanceof OperationPending) return null;
      throw error;
    });
    settlement = response?.settlement ?? settlement;
    if (settlement.status === 'pending' || settlement.status === 'ready') await delay(5_000);
  }
  assert.equal(settlement.status, 'confirmed', settlement.message);
  evidence[name] = settlement;
  await writeMarketJson(output, evidence);
  return settlement;
}

try {
  const merchant = await makePlayer(owner);
  const shopper = await makePlayer(buyer);
  await verify('license', merchant, await merchant.guild({ type: 'license', id: licenseId, name: 'Copper Dune', pitch: 6 }));
  const own = (await merchant.act({ type: 'snapshot' })).state.guild?.own;
  assert(own?.vault && own.clerkEns && own.ens && own.signer);
  assert.equal(await chain.publicClient.getEnsAddress({ name: own.ens }), getAddress(own.vault));
  assert.equal(await chain.publicClient.getEnsAddress({ name: own.clerkEns }), getAddress(own.signer));
  evidence.shop = own.ens;
  evidence.clerk = own.clerkEns;
  evidence.vault = own.vault;
  await writeMarketJson(output, evidence);
  if (args.has('--pay-shift') && (own.payroll?.last?.endsAt ?? 0) <= Date.now()) {
    const period = (own.payroll?.last?.period ?? 0) + 1;
    await verify('salary', merchant, await merchant.guild({ type: 'hire-clerk', period,
      id: own.payroll?.pending ?? id(10_000 + period) }));
  }
  if (!args.has('--license-only')) {
    const clerk = guildAgent(own.id);
    const clerkBalance = await chain.publicClient.getBalance({ address: clerk.address });
    if (clerkBalance < 500_000_000_000_000n || journal.context.stepState('clerk:gas')) {
      const funding = await sepoliaTransaction(journal.context, operator, 'clerk:gas', {
        to: clerk.address, data: '0x', value: 1_000_000_000_000_000n,
      });
      await journal.persist();
      evidence.clerkGas = funding.evidence.url ?? null;
    }
    await merchant.guild({ type: 'freight', id: id(2) });
    await shopper.guild({ type: 'freight', id: id(3) });
    await merchant.guild({ type: 'deposit', id: id(4), item: 'copper-ore', quantity: 5 });
    await verify('fund', merchant, await merchant.guild({ type: 'fund', id: id(5), coin: 'GLASS', amount: 10 }));
    const mandate: GuildMandate = { paused: false, budget: { WIND: 0, GLASS: 8 }, rules: [
      { item: 'copper-ore', side: 'ask', coin: 'GLASS', price: 2, quantity: 4 },
      { item: 'rough-hide', side: 'bid', coin: 'GLASS', price: 2, quantity: 4 },
    ] };
    await verify('mandate', merchant, await merchant.guild({ type: 'mandate', id: id(6), mandate }));
    await merchant.guild({ type: 'list', id: id(7), item: 'copper-ore', coin: 'GLASS', price: 2, quantity: 4 });
    await verify('sale', shopper, await shopper.guild({ type: 'fill', id: id(8), orderId: id(7), quantity: 2 }));
    const originalBid = store.change('testnet', (book) => book.operations[id(9)]?.settlement);
    const bidResult = originalBid?.status === 'confirmed' ? { ...await merchant.act({ type: 'snapshot' }), settlement: originalBid }
      : await merchant.guild({ type: 'bid', id: id(9), item: 'rough-hide', coin: 'GLASS', price: 2, quantity: 4 });
    await verify('fundedBid', merchant, bidResult);
    await verify('partialBidFill', shopper, await shopper.guild({ type: 'fill', id: id(10), orderId: id(9), quantity: 2 }));
    assert.equal(store.change('testnet', (book) => book.guild?.orders[id(9)]?.remaining), 2);
    await verify('cancelRemaining', merchant, await merchant.guild({ type: 'cancel', id: id(11), orderId: id(9) }));
    await verify('withdraw', merchant, await merchant.guild({ type: 'withdraw', id: id(12), coin: 'GLASS', amount: 4 }));
    const history = (await shopper.act({ type: 'snapshot' })).state.guild?.fills;
    assert(history?.find((fill) => fill.id === id(8) && fill.quantity === 2)?.receipt);
    assert(history?.find((fill) => fill.id === id(10) && fill.quantity === 2)?.receipt);
  }
  if (args.has('--freight-quote')) {
    const result = await merchant.guild({ type: 'freight-quote', id: id(13) });
    assert(result.state.guild?.freightQuote?.receipt);
    evidence.freightQuote = result.state.guild.freightQuote.receipt.url;
    await writeMarketJson(output, evidence);
  }
  if (args.has('--clerk')) {
    const response = await merchant.guild({ type: 'agent', id: id(20) });
    const delivered = store.change('testnet', (book) => book.guild?.clerkOrders?.[id(20)]?.order);
    const fill = response.state.guild?.fills.find((entry) => entry.id === delivered?.id && entry.shopId === 'glasswind'
      && entry.side === 'bid' && entry.item === 'copper-ore' && entry.receipt);
    assert(fill?.receipt, response.message);
    evidence.clerkDelivery = fill.receipt.url;
    await writeMarketJson(output, evidence);
  }
  if (args.has('--craft')) {
    const alreadyCrafted = store.change('testnet', (book) => [21, 22, 23].every((value) => book.guild?.fills[id(value)]));
    const before = (await shopper.act({ type: 'snapshot' })).state.stock['storm-filter'];
    for (const [index, quantity] of [2, 1, 2].entries()) {
      const orderId = `a8c22144-0cae-4be9-8692-00000000000${index}`;
      const fill = await verify(`craftMaterial${index}`, shopper,
        await shopper.guild({ type: 'fill', id: id(21 + index), orderId, quantity }));
      assert(fill.receipts?.length);
    }
    const after = (await shopper.act({ type: 'snapshot' })).state.stock['storm-filter'];
    assert(after >= before + 1 || alreadyCrafted || Boolean(evidence.craftedFilters), 'Expected a filter crafted from all three deliveries.');
    evidence.craftedFilters = String(after);
    await writeMarketJson(output, evidence);
  }
  if (args.has('--legacy')) {
    let response = await shopper.guild({ type: 'migrate', id: id(30), pitch: 5 });
    for (let attempt = 0; response.settlement?.status === 'pending' && attempt < 4; attempt++) {
      await delay(4_000);
      response = await shopper.guild({ type: 'registration', id: id(30) });
    }
    const moved = response.state.guild?.own;
    if (response.settlement?.status !== 'confirmed' || !moved?.vault || !moved.ens || !moved.clerkEns) {
      throw new Error(response.settlement?.message ?? 'The old stall is awaiting migration.');
    }
    assert.equal(moved.id, 'legacy-stall');
    assert.equal(moved.pitch, 5);
    evidence.legacy = response.settlement;
    await writeMarketJson(output, evidence);
  }
  console.log(JSON.stringify(evidence, null, 2));
} catch (error) {
  await journal.persist();
  throw error;
} finally {
  await journal.close();
  // A refresh already started by the runtime can finish on the same journal before Node closes it.
}
