import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MarketHex } from '../../src/market/protocol';
import { OperationStore } from '../integrations/store';
import * as bank from './bank';
import { offerSale } from './book';
import { MarketRuntime } from './runtime';
import { MarketStore } from './store';

const rpc = vi.hoisted(() => {
  const wind = '0x0000000000000000000000000000000000000001';
  const glass = '0x0000000000000000000000000000000000000002';
  return {
    tokens: { wind, glass },
    publicClient: {
      getBlockNumber: vi.fn(async () => 101n),
      readContract: vi.fn(async ({ address, blockNumber }: { address: string; blockNumber?: bigint }) =>
        (blockNumber ?? 0n) >= 102n ? address === wind ? 90_000_000n : 9_327_819n : address === wind ? 100_000_000n : 0n),
      getBalance: vi.fn(async () => 100n),
    },
  };
});

vi.mock('./bank-config', () => ({ loadMarketDeployment: () => ({ tokens: rpc.tokens, pools: {} }) }));
vi.mock('../integrations/signing/sepolia', () => ({
  sepoliaReadContext: async () => ({ publicClient: rpc.publicClient }),
  sepoliaContext: async () => { throw Error('No signer in balance tests.'); },
}));

const buyer = '0x0000000000000000000000000000000000000003';
const seller = '0x0000000000000000000000000000000000000004';
const hash = `0x${'1'.repeat(64)}` as MarketHex;
const url = `https://sepolia.etherscan.io/tx/${hash}`;

describe('Market wallet balances', () => {
  let store: MarketStore;
  let journal: OperationStore;
  let market: MarketRuntime;

  beforeEach(() => {
    vi.clearAllMocks();
    rpc.publicClient.getBlockNumber.mockResolvedValue(101n);
    store = new MarketStore(':memory:', 'balances');
    journal = new OperationStore(':memory:');
    market = new MarketRuntime(store, journal, { testnet: true, origin: 'http://127.0.0.1:5230' });
  });
  afterEach(() => { vi.restoreAllMocks(); journal.close(); store.close(); });

  it('uses the swap receipt block when the RPC reports an older head', async () => {
    const id = 'swap';
    vi.spyOn(bank, 'verifyBank').mockResolvedValue({ hash, url, blockNumber: 102n, output: '9327819' });
    store.savePayload(id, {});
    store.change('testnet', (book) => {
      book.quotes[id] = { id, buyer, spent: false, pool: 'standard', from: 'WIND', to: 'GLASS',
        amount: 10, expected: '9.327819', minimum: '9', feeBps: 30, expiresAt: Date.now() + 10_000 };
      book.operations[id] = { owner: buyer, settlement: { id, kind: 'exchange', status: 'pending', message: '' } };
    });
    const session = { key: 'buyer', wallet: buyer } as const;
    const confirmed = await market.handle(session, 'testnet', { type: 'receipt', id, hash });
    expect(confirmed.settlement?.status).toBe('confirmed');
    expect(confirmed.state).toMatchObject({ balanceBlock: 102, balances: { WIND: '90', GLASS: '9.327819' } });

    const reopened = await market.handle(session, 'testnet', { type: 'snapshot' });
    expect(reopened.state.balanceBlock).toBe(102);
    rpc.publicClient.getBlockNumber.mockResolvedValue(105n);
    expect((await market.handle(session, 'testnet', { type: 'snapshot' })).state.balanceBlock).toBe(105);
    const balanceReads = rpc.publicClient.readContract.mock.calls
      .filter(([call]) => Object.values(rpc.tokens).includes(call.address));
    expect(balanceReads.map(([call]) => call.blockNumber)).toEqual([102n, 102n, 102n, 102n, 105n, 105n]);
  });

  it('records the checkout block for both wallets while still granting the item once', async () => {
    vi.spyOn(bank, 'verifyCheckout').mockResolvedValue({ hash, url, blockNumber: 102n });
    const id = store.change('testnet', (book) => {
      const sale = offerSale(book, buyer, 'windscar', seller);
      sale.phase = 'issued';
      book.operations[sale.id] = { owner: buyer, settlement: { id: sale.id, kind: 'checkout', status: 'pending', message: '' } };
      return sale.id;
    });
    const session = { key: 'buyer', wallet: buyer } as const;
    for (const attempt of [1, 2]) {
      const paid = await market.handle(session, 'testnet', { type: 'receipt', id, hash });
      expect(paid.state.bag['salt-crate'], `receipt attempt ${attempt}`).toBe(1);
      expect(paid.state.balanceBlock).toBe(102);
    }
    const sellerState = await market.handle({ key: 'seller', wallet: seller }, 'testnet', { type: 'snapshot' });
    expect(sellerState.state.balanceBlock).toBe(102);
    expect(bank.verifyCheckout).toHaveBeenCalledTimes(1);
  });
});
