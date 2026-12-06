import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { setTimeout as delay } from 'node:timers/promises';
import { encodeFunctionData, erc20Abi, type Hex } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import type { MarketCommand, MarketOffer, MarketQuote, MarketResponse, MarketSettlement, MarketTransaction } from '../src/market/protocol';
import { OperationPending, type ProviderContext } from '../server/integrations/provider';
import { OperationStore } from '../server/integrations/store';
import { sepoliaContext, sepoliaTransaction, type SepoliaSigner } from '../server/integrations/signing/sepolia';
import { permit2, universalRouter } from '../server/market/bank-abi';
import { loadMarketDeployment } from '../server/market/bank-config';
import { MarketStore } from '../server/market/store';

const directory = resolve('.integration-lab', 'caravan-live');
const origin = process.env.MARKET_VERIFY_ORIGIN || 'http://127.0.0.1:5240';
const evidenceDirectory = resolve('.evidence', 'trading');
const ownerKey = 'CARAVAN_TEST_OWNER_KEY';
const buyerKey = 'CARAVAN_TEST_BUYER_KEY';
const walletFile = resolve('.integration-lab', 'caravan-test-wallets.env');
const gasGrant = 3_000_000_000_000_000n;
const windGrant = 50_000_000n;

function loadEnvironment() {
  try { process.loadEnvFile('.env.integrations.local'); }
  catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
}

async function initializeWallets() {
  await mkdir(resolve('.integration-lab'), { recursive: true });
  try {
    await writeFile(walletFile, `${ownerKey}=${generatePrivateKey()}\n${buyerKey}=${generatePrivateKey()}\n`,
      { flag: 'wx', mode: 0o600, flush: true });
  } catch (error) { if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error; }
  const staged = parseEnv(await readFile(walletFile, 'utf8'));
  for (const key of [ownerKey, buyerKey]) {
    if (!/^0x[0-9a-f]{64}$/i.test(staged[key] ?? '')) throw new Error(`Invalid staged test wallet in ${key}.`);
    console.log(key.replace('_KEY', '_ADDRESS'), privateKeyToAccount(staged[key] as Hex).address);
  }
}

class TestPlayer {
  #cookie = '';
  constructor(readonly signer: SepoliaSigner) {}

  async action(command: MarketCommand): Promise<MarketResponse> {
    const response = await fetch(`${origin}/api/market`, {
      method: 'POST', headers: { Origin: origin, Cookie: this.#cookie, 'Content-Type': 'application/json' },
      body: JSON.stringify({ mode: 'testnet', command }), signal: AbortSignal.timeout(72_000),
    });
    const cookie = response.headers.getSetCookie().find((value) => value.startsWith('mukaeb_market='));
    if (cookie) this.#cookie = cookie.split(';')[0];
    const body = await response.json();
    if (!response.ok) throw new Error(body.error || 'The market did not accept the live action.');
    return body as MarketResponse;
  }

  async connect() {
    const address = this.signer.account.address;
    const { challenge } = await this.action({ type: 'challenge', address });
    if (!challenge) throw new Error('The local market did not issue a challenge.');
    const signature = await this.signer.account.signMessage({ message: challenge.message });
    await this.action({ type: 'authenticate', challengeId: challenge.id, signature });
  }
}

function transactionContext(journal: OperationStore): ProviderContext {
  const id = 'caravan-live-verification';
  return { previous: () => undefined, recommend: async () => ({}),
    step: (key, run) => journal.step(id, key, run), stepState: (key) => journal.stepState(id, key),
    reconcileStep: (key, receipt) => journal.reconcileStep(id, key, receipt) };
}

async function persist<T>(store: MarketStore, key: string, execute: () => Promise<T>): Promise<T> {
  const previous = store.payload<T>(key);
  if (previous !== undefined) return previous;
  const result = await execute();
  store.savePayload(key, result);
  return result;
}

async function postEvidence(player: TestPlayer, id: string, hash: Hex) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const { settlement } = await player.action({ type: 'receipt', id, hash });
    if (settlement?.status === 'confirmed') return settlement;
    if (settlement?.status === 'failed') throw new Error(settlement.message);
    await delay(1_200);
  }
  throw new OperationPending(`Still reconciling market order ${id}. Resume against ${hash}.`);
}

function verifyWalletAction(transaction: MarketTransaction, deployment: ReturnType<typeof loadMarketDeployment>) {
  const contracts = [deployment.tokens.wind, deployment.tokens.glass, deployment.checkout, permit2, universalRouter];
  if (!contracts.some((address) => address.toLowerCase() === transaction.to.toLowerCase()) || transaction.value !== '0x0'
    || !/^0x(?:[0-9a-f]{2})+$/i.test(transaction.data)) {
    throw new Error('The prepared wallet action targets an unapproved contract or value.');
  }
}

async function walletSettlement(player: TestPlayer, settlement: MarketSettlement, context: ProviderContext,
  deployment: ReturnType<typeof loadMarketDeployment>) {
  if (settlement.status === 'confirmed') return settlement;
  if (settlement.hash) return postEvidence(player, settlement.id, settlement.hash);
  if (!settlement.transactions?.length) throw new Error('The market did not prepare the wallet action.');
  let hash: Hex | undefined;
  for (const [index, transaction] of settlement.transactions.entries()) {
    verifyWalletAction(transaction, deployment);
    const stillCurrent = await player.signer.publicClient.getChainId();
    if (stillCurrent !== 11155111) throw new Error('The verifier accepts Ethereum Sepolia only.');
    const result = await sepoliaTransaction(context, player.signer, `wallet:${settlement.id}:${index}`, {
      to: transaction.to, data: transaction.data, maximumGas: 1_300_000n,
    });
    hash = result.receipt.transactionHash;
  }
  return postEvidence(player, settlement.id, hash!);
}

async function seedPlayers(treasury: SepoliaSigner, owner: TestPlayer, buyer: TestPlayer,
  context: ProviderContext, deployment: ReturnType<typeof loadMarketDeployment>) {
  if (treasury.account.address !== deployment.treasury) throw new Error('The manifest does not belong to the configured test treasury.');
  if (await treasury.publicClient.getBalance({ address: treasury.account.address }) < 20_000_000_000_000_000n) {
    throw new Error('The market treasury needs sufficient test ETH before verification.');
  }
  const players = [['owner', owner], ['buyer', buyer]] as const;
  const results = [];
  for (const [name, player] of players) {
    const to = player.signer.account.address;
    const gasStep = `seed:${name}:test-eth`;
    if (await treasury.publicClient.getBalance({ address: to }) < gasGrant / 2n || context.stepState(gasStep)) {
      const code = await treasury.publicClient.getBytecode({ address: to });
      if (code && code !== '0x') throw new Error('The demo gas grant requires a plain test wallet.');
      results.push((await sepoliaTransaction(context, treasury, gasStep,
        { to, value: gasGrant, data: '0x', maximumGas: 320_000n })).evidence);
    }
    const wind = await treasury.publicClient.readContract({ address: deployment.tokens.wind, abi: erc20Abi, functionName: 'balanceOf', args: [to] });
    if (wind < 25_000_000n || context.stepState(`seed:${name}:wind`)) {
      results.push((await sepoliaTransaction(context, treasury, `seed:${name}:wind`, {
        to: deployment.tokens.wind, data: encodeFunctionData({ abi: erc20Abi, functionName: 'transfer', args: [to, windGrant] }),
      })).evidence);
    }
  }
  return results;
}

async function main() {
  if (!/^http:\/\/127\.0\.0\.1:\d{4,5}$/.test(origin)) throw new Error('Use a loopback Lab origin.');
  const args = process.argv.slice(2);
  if (args.length === 1 && args[0] === '--init-wallets') return initializeWallets();
  if (args.length !== 2 || !args.includes('--apply') || !args.includes('--confirm-sepolia')) {
    console.log('Plan: fund two dedicated Sepolia test wallets, settle standard and guarded swaps, buy and deliver a filter, sell its delivery reward.');
    console.log('Run this proof explicitly with --apply --confirm-sepolia after testnet setup.');
    return;
  }
  loadEnvironment();
  const staged = parseEnv(await readFile(walletFile, 'utf8'));
  for (const key of [ownerKey, buyerKey]) {
    if (!/^0x[0-9a-f]{64}$/i.test(staged[key] ?? '')) throw new Error(`Stage a dedicated test wallet in ${key}.`);
    process.env[key] = staged[key];
  }
  const deployment = loadMarketDeployment();
  if (!deployment.pools.standard || !deployment.pools.guarded) throw new Error('Verify both bank deployments first.');
  const [ownerSigner, buyerSigner, treasury] = await Promise.all([
    sepoliaContext(ownerKey), sepoliaContext(buyerKey),
    sepoliaContext(process.env.MARKET_DEPLOYER_KEY ? 'MARKET_DEPLOYER_KEY' : 'WALLET_SECRET'),
  ]);
  const owner = new TestPlayer(ownerSigner), buyer = new TestPlayer(buyerSigner);
  if (new Set([treasury.account.address, ownerSigner.account.address, buyerSigner.account.address]).size !== 3) {
    throw new Error('Use distinct test wallets for treasury, stall owner, and shopper.');
  }
  const ledger = new MarketStore(resolve(directory, 'verify-progress.sqlite'), 'verify');
  const journal = new OperationStore(resolve(directory, 'verify-transactions.sqlite'));
  const context = transactionContext(journal);
  try {
    const grants = await persist(ledger, 'grants', () => seedPlayers(treasury, owner, buyer, context, deployment));
    await owner.connect();
    await buyer.connect();
    const restockId = await persist(ledger, 'restockId', async () => (await readFile(resolve(directory, 'hedera-demo-id'), 'utf8')
      .catch((error) => { if (error.code !== 'ENOENT') throw error; return randomUUID(); })).trim());
    let restock = (await owner.action({ type: 'restock', id: restockId })).settlement;
    for (let attempt = 0; restock?.status === 'pending' && attempt < 5; attempt++) {
      await delay(2_000);
      restock = (await owner.action({ type: 'restock', id: restockId })).settlement;
    }
    if (restock?.status !== 'confirmed' || restock.decision?.source !== 'codex') throw new Error('The market still needs a confirmed model-selected restock.');
    const exchange = (player: TestPlayer, pool: 'standard' | 'guarded') => persist(ledger, pool, async () => {
      const created = await persist<MarketQuote>(ledger, `quote:${pool}`, async () => {
        const { quote } = await player.action({ type: 'quote', pool, from: 'WIND', amount: 12 });
        if (!quote) throw new Error('The teller did not produce a quote.');
        return quote;
      });
      const response = await player.action({ type: 'exchange', quoteId: created.id });
      if (!response.settlement) throw new Error('The wallet exchange was not prepared.');
      return walletSettlement(player, response.settlement, context, deployment);
    });
    const standard = await exchange(owner, 'standard');
    const guarded = await exchange(buyer, 'guarded');
    const buy = (player: TestPlayer, station: 'glasswind' | 'stall') => persist(ledger, `sale:${station}`, async () => {
      const offer = await persist<MarketOffer>(ledger, `offer:${station}`, async () => {
        const result = await player.action({ type: 'offer', station });
        if (!result.offer) throw new Error('The merchant did not issue an offer.');
        return result.offer;
      });
      const response = await player.action({ type: 'buy', offerId: offer.id });
      if (!response.settlement) throw new Error('The shop payment was not prepared.');
      return walletSettlement(player, response.settlement, context, deployment);
    });
    const outfitter = await buy(owner, 'glasswind');
    const delivery = await persist(ledger, 'delivery', async () => (await owner.action({ type: 'deliver' })).state.delivered);
    if (!delivery) throw new Error('The filter did not reach the freight keeper.');
    await persist(ledger, 'listing', async () => {
      await owner.action({ type: 'claim-stall' });
      await owner.action({ type: 'list-item', item: 'salt-crate', price: 3 });
      await owner.action({ type: 'assign-clerk' });
      return true;
    });
    const stall = await buy(buyer, 'stall');
    const evidence = { chain: 'Ethereum Sepolia + Hedera testnet', grants, restock, standard, guarded, outfitter, delivery, stall };
    await mkdir(evidenceDirectory, { recursive: true });
    await writeFile(resolve(evidenceDirectory, 'live-market.json'), JSON.stringify(evidence, null, 2) + '\n');
    console.log(JSON.stringify(evidence, null, 2));
  } finally { ledger.close(); journal.close(); }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Market verification failed.');
  process.exitCode = 1;
});
