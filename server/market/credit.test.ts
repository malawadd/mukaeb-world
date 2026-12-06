import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MarketHex } from '../../src/market/protocol';
import { OperationPending, ProviderFailure } from '../integrations/provider';
import { OperationStore } from '../integrations/store';
import { snapshot } from './book';
import { MarketCredit } from './credit';
import { creditFeePlan, type CreditTransaction } from './credit-chain';
import { parseMarket } from './requests';
import { MarketRuntime } from './runtime';
import { MarketStore } from './store';

const origin = 'http://127.0.0.1:5220';
const day = 86_400_000;
const wallet = (index: number): MarketHex => `0x${String(index).padStart(40, '0')}`;
const fixtureOwner = 'fixture:player';
const tx = (to: MarketHex): CreditTransaction => ({
  from: wallet(300), to, token: wallet(555), hash: `0x${'2'.repeat(64)}`, serialized: '0x02abcd',
});

function mockNetwork() {
  return {
    quote: vi.fn(async () => ({ available: true })),
    prepare: vi.fn(async (to: MarketHex) => tx(to)),
    confirm: vi.fn(async (prepared: CreditTransaction) =>
      ({ reference: prepared.hash, url: `https://sepolia.etherscan.io/tx/${prepared.hash}`, blockNumber: 144n })),
  };
}

describe('Caravan Mint Sepolia fees', () => {
  const limit = 2_500_000_000_000_000n;
  const fees = { maxFeePerGas: 2_355_235n, maxPriorityFeePerGas: 2n };

  it('uses the estimated gas for an empty WIND wallet and keeps gas for balance changes', () => {
    expect(creditFeePlan({ ...fees, gas: 141_837n }, limit)).toEqual({ ...fees, gas: 161_837n });
    expect(creditFeePlan({ ...fees, gas: 43_152n }, limit)).toEqual({ ...fees, gas: 63_152n });
  });

  it('adjusts padding to the total budget and the available balance', () => {
    const quote = { ...fees, gas: 75_000n, maxFeePerGas: 30_000_000_000n };
    expect(creditFeePlan(quote, limit).gas).toBe(83_333n);
    expect(creditFeePlan(quote, 2_400_000_000_000_000n).gas).toBe(80_000n);
  });

  it('distinguishes the gas-unit limit, a fee spike and low signer funds', () => {
    expect(() => creditFeePlan({ ...fees, gas: 251_000n }, limit)).toThrow('gas-unit limit');
    expect(() => creditFeePlan({ ...fees, gas: 141_837n, maxFeePerGas: 30_000_000_000n }, limit)).toThrow('test ETH budget');
    expect(() => creditFeePlan({ ...fees, gas: 141_837n }, 1n)).toThrow('needs more Sepolia ETH');
  });
});

describe('Caravan Mint', () => {
  let store: MarketStore;
  let clock: number;
  let network: ReturnType<typeof mockNetwork>;
  let credit: MarketCredit;

  beforeEach(() => {
    store = new MarketStore(':memory:', 'credit-test');
    network = mockNetwork();
    clock = day * 5;
    credit = new MarketCredit(store, network, () => clock);
  });
  afterEach(() => store.close());

  it('gives 100 Practice WIND per visit and credits the same request once', async () => {
    const id = randomUUID();
    const purse = () => store.change('fixture', (book) => snapshot(book, fixtureOwner, 'fixture', null).balances);
    const first = await credit.claim('fixture', fixtureOwner, id);
    expect(first).toMatchObject({ id, kind: 'credit', status: 'confirmed' });
    expect(purse()).toEqual({ WIND: '140', GLASS: '0' });
    expect(await credit.claim('fixture', fixtureOwner, id)).toEqual(first);
    await expect(credit.claim('fixture', 'fixture:other', id)).rejects.toThrow('another market action');
    expect(purse()).toEqual({ WIND: '140', GLASS: '0' });
    await credit.claim('fixture', fixtureOwner, randomUUID());
    expect(purse()).toEqual({ WIND: '240', GLASS: '0' });
    expect(network.prepare).not.toHaveBeenCalled();
  });

  it('only accepts a request ID and requires verified Testnet wallet ownership', async () => {
    const id = randomUUID();
    expect(parseMarket({ mode: 'testnet', command: { type: 'claim-credit', id } })).toBeTruthy();
    expect(parseMarket({ mode: 'testnet', command: { type: 'claim-credit', id, wallet: wallet(4), amount: 1000 } })).toBeNull();
    expect(parseMarket({ mode: 'mainnet', command: { type: 'claim-credit', id } })).toBeNull();
    expect(parseMarket({ mode: 'testnet', command: { type: 'claim-credit', id: 'invalid' } })).toBeNull();
    const journal = new OperationStore(':memory:');
    try {
      const runtime = new MarketRuntime(store, journal, { testnet: true, origin });
      const session = store.session(undefined, false).session;
      await expect(runtime.handle(session, 'testnet', { type: 'claim-credit', id })).rejects.toThrow('Connect and sign in');
      const practice = await runtime.handle(session, 'fixture', { type: 'claim-credit', id });
      expect(practice.state).toMatchObject({ credit: { available: true }, balances: { WIND: '140' } });
      expect(practice.settlement?.status).toBe('confirmed');
    } finally { journal.close(); }
  });

  it('persists an uncertain transfer before confirming and retries exact signed bytes across connections', async () => {
    const directory = mkdtempSync(join(tmpdir(), 'mukaeb-credit-test-'));
    const path = join(directory, 'market.sqlite');
    const previous = new MarketStore(path, 'credit-test');
    const resumed = new MarketStore(path, 'credit-test');
    const id = randomUUID();
    const pending = new MarketCredit(previous, network, () => clock);
    try {
      network.confirm.mockImplementationOnce(async (prepared) => {
        expect(resumed.change('testnet', (book) => book.operations[id]?.credit?.prepared)).toEqual(prepared);
        throw new OperationPending('Timeout during announcement');
      });
      expect(await pending.claim('testnet', wallet(1), id)).toMatchObject({ status: 'pending', hash: tx(wallet(1)).hash });
      expect(await pending.status('testnet', wallet(1))).toEqual({ available: true, pendingId: id });
      await expect(pending.claim('testnet', wallet(2), id)).rejects.toThrow('another market action');
      const recovery = new MarketCredit(resumed, network, () => clock);
      const receipt = await recovery.claim('testnet', wallet(1), randomUUID());
      expect(receipt).toMatchObject({ id, status: 'confirmed', receipts: [{ reference: tx(wallet(1)).hash }] });
      expect(resumed.change('testnet', (book) => book.balanceBlocks?.[wallet(1)])).toBe('144');
      expect(network.prepare).toHaveBeenCalledTimes(1);
      expect(network.confirm.mock.calls).toEqual([[tx(wallet(1))], [tx(wallet(1))]]);
      expect(await recovery.claim('testnet', wallet(1), id)).toEqual(receipt);
      expect(network.confirm).toHaveBeenCalledTimes(2);
    } finally {
      resumed.close();
      previous.close();
      for (const file of [path, `${path}-shm`, `${path}-wal`]) rmSync(file, { force: true });
      rmdirSync(directory);
    }
  });

  it('limits one wallet per minute across sessions and rolls over the town allowance', async () => {
    await credit.claim('testnet', wallet(1), randomUUID());
    expect(await credit.status('testnet', wallet(1))).toMatchObject({ available: true, nextClaimAt: clock + 60_000 });
    await expect(credit.claim('testnet', wallet(1), randomUUID())).rejects.toThrow('once per minute');
    clock += 60_000;
    expect(await credit.status('testnet', wallet(1))).toEqual({ available: true });
    await credit.claim('testnet', wallet(1), randomUUID());
    for (let i = 2; i <= 19; i++) await credit.claim('testnet', wallet(i), randomUUID());
    expect(await credit.status('testnet', wallet(20))).toMatchObject({ nextClaimAt: day * 6, reason: expect.stringContaining('daily') });
    await expect(credit.claim('testnet', wallet(20), randomUUID())).rejects.toThrow('daily testnet handout limit');
    expect(network.prepare).toHaveBeenCalledTimes(20);
    clock = day * 6;
    expect(await credit.claim('testnet', wallet(20), randomUUID())).toMatchObject({ status: 'confirmed' });
  });

  it('allows an immediate fresh request after an unsigned fee rejection', async () => {
    const id = randomUUID();
    network.prepare.mockRejectedValueOnce(new ProviderFailure('Fees exceed budget.'));
    expect(await credit.claim('testnet', wallet(1), id)).toMatchObject({ status: 'failed', message: 'Fees exceed budget.' });
    expect(network.confirm).not.toHaveBeenCalled();
    expect(await credit.status('testnet', wallet(1))).toEqual({ available: true });
    expect(await credit.claim('testnet', wallet(1), randomUUID())).toMatchObject({ status: 'confirmed' });
  });

  it('reconciles an earlier wallet’s saved transfer before preparing another claim', async () => {
    network.confirm.mockRejectedValueOnce(new OperationPending('Timeout'));
    await credit.claim('testnet', wallet(1), randomUUID());
    await credit.claim('testnet', wallet(2), randomUUID());
    expect(network.prepare.mock.calls).toEqual([[wallet(1)], [wallet(2)]]);
    expect(network.confirm.mock.calls).toEqual([[tx(wallet(1))], [tx(wallet(1))], [tx(wallet(2))]]);
  });
});
