import { mkdtempSync, rmdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { encodeAbiParameters, encodeEventTopics, erc20Abi, parseAbiItem, type Hex, type TransactionReceipt } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OperationPending } from '../integrations/provider';
import { newBook } from './book';
import { recordShift } from './guild-payroll';
import { day, guildJournal, newShop } from './guild-book';
import { exactFreightReceipt, freightRead, settleFreightPayment, signFreightAuthorization, validFreightSignature } from './guild-freight-chain';
import { decodeFreightHeader, freightCatalog, freightEstimate, freightListing, freightQuotePath, freightUsdc,
  makeFreightPayment, parseFreightPayment, paymentRequired, validateFreightListing, type FreightAuthorization } from './guild-freight-protocol';
import { buyGuildFreightQuote, practiceFreightQuote } from './guild-freight';
import { MarketStore } from './store';

vi.mock('./guild-freight-chain', async (importOriginal) => ({
  ...await importOriginal<typeof import('./guild-freight-chain')>(),
  freightRead: vi.fn(), freightBudget: vi.fn(), settleFreightPayment: vi.fn(),
}));

const origin = 'http://127.0.0.1:6580';
const payerKey: Hex = `0x${'23'.repeat(32)}`;
const payer = privateKeyToAccount(payerKey);
const seller = privateKeyToAccount(`0x${'19'.repeat(32)}`).address;
const owner = privateKeyToAccount(`0x${'31'.repeat(32)}`).address;
const transfer = `0x${'44'.repeat(32)}` as const;
const authorization: FreightAuthorization = { from: payer.address, to: seller, value: '10000', validAfter: '111', validBefore: '291',
  nonce: `0x${'ab'.repeat(32)}` };

function createShop(book: ReturnType<typeof newBook>, mode: 'fixture' | 'testnet') {
  const guild = guildJournal(book, mode);
  const shop = newShop({ id: 'sandbox-shop', owner, name: 'Sandbox', slug: 'sandbox', agent: 'Clerk', pitch: 1,
    location: 'Pitch 1', status: 'active' });
  shop.mandate.paused = false;
  recordShift(shop, { type: 'hire-clerk', period: 1, id: 'first-shift' }, mode === 'fixture' ? 50 : Date.now());
  guild.shops[shop.id] = shop;
  return shop;
}

afterEach(() => {
  vi.resetAllMocks();
  vi.unstubAllEnvs();
});

describe('Guild freight service', () => {
  it('publishes a single Bazaar listing and restricts the x402 challenge to known testnet terms', () => {
    expect(freightCatalog(origin, seller).items).toHaveLength(1);
    const response = paymentRequired(origin, seller);
    expect(response.status).toBe(402);
    const listing = validateFreightListing(decodeFreightHeader(response.headers.get('payment-required')), origin, seller);
    expect(listing.resource.url).toBe(`${origin}${freightQuotePath}`);
    expect(listing.extensions.bazaar.info.input).toEqual({ type: 'http', method: 'GET' });
    expect(listing.accepts[0]).toMatchObject({ network: 'eip155:84532', asset: freightUsdc, amount: '10000', payTo: seller });
    for (const changed of [{ network: 'eip155:8453' }, { amount: '10001' }, { asset: owner }, { payTo: owner }]) {
      expect(() => validateFreightListing({ ...listing, accepts: [{ ...listing.accepts[0], ...changed }] }, origin, seller)).toThrow();
    }
    expect(() => validateFreightListing({ ...listing, resource: { url: 'https://other-market.example/offer' } }, origin, seller)).toThrow();
  });

  it('requires the exact amount, nonce, recipient, and signed Base Sepolia authorization', async () => {
    const signature = await signFreightAuthorization({ payer, payTo: seller }, authorization);
    const listing = freightListing(origin, seller);
    const payment = makeFreightPayment(listing, authorization, signature);
    const exact = parseFreightPayment(payment, listing, authorization);
    await expect(validFreightSignature(exact.payload)).resolves.toBeUndefined();
    await expect(validFreightSignature({ ...exact.payload, authorization: { ...authorization, from: owner } })).rejects.toThrow('signature');
    expect(() => parseFreightPayment(payment, listing, { ...authorization, value: '10001' })).toThrow('journaled quote');
    expect(() => parseFreightPayment(payment, listing, { ...authorization, nonce: transfer })).toThrow('journaled quote');
  });

  it('verifies the USDC transfer and the used authorization in the same receipt', () => {
    const nonceTopics = encodeEventTopics({ abi: [parseAbiItem('event AuthorizationUsed(address indexed authorizer, bytes32 indexed nonce)')],
      eventName: 'AuthorizationUsed', args: { authorizer: payer.address, nonce: authorization.nonce } });
    const transferTopics = encodeEventTopics({ abi: erc20Abi, eventName: 'Transfer', args: { from: payer.address, to: seller } });
    const logs = [{ address: freightUsdc, topics: nonceTopics, data: '0x' }, { address: freightUsdc, topics: transferTopics,
      data: encodeAbiParameters([{ type: 'uint256' }], [10_000n]) }];
    const receipt = { status: 'success', logs } as unknown as TransactionReceipt;
    expect(exactFreightReceipt(receipt, authorization)).toBe(true);
    expect(exactFreightReceipt(receipt, { ...authorization, nonce: transfer })).toBe(false);
    expect(exactFreightReceipt(receipt, { ...authorization, to: owner })).toBe(false);
    expect(exactFreightReceipt(receipt, { ...authorization, value: '2' })).toBe(false);
    expect(exactFreightReceipt({ ...receipt, status: 'reverted' }, authorization)).toBe(false);
  });

  it('returns the same fixture quote for one day and keeps it apart from market fills', () => {
    const book = newBook();
    const shop = createShop(book, 'fixture');
    const first = practiceFreightQuote(book, owner, 'first', 50);
    expect(first).toEqual({ id: 'first', at: 50, total: '0.01 test USDC', estimate: freightEstimate });
    expect(practiceFreightQuote(book, owner, 'second', 50 + day - 1)).toEqual(first);
    shop.mandate.paused = true;
    recordShift(shop, { type: 'hire-clerk', period: 2, id: 'second-shift' }, 50 + day);
    expect(() => practiceFreightQuote(book, owner, 'paused', 50 + day)).toThrow('Resume');
    shop.mandate.paused = false;
    expect(practiceFreightQuote(book, owner, 'next-day', 50 + day).id).toBe('next-day');
    expect(Object.values(guildJournal(book, 'fixture').fills)).toEqual([]);
  });

  it('recovers a pending request after a restart, retains its original signed nonce, and charges once', async () => {
    vi.stubEnv('GUILD_FREIGHT_PAYER_KEY', payerKey);
    vi.stubEnv('GUILD_FREIGHT_RECIPIENT', seller);
    const readStub = { getBlock: async () => ({ timestamp: 300n, number: 25n }) };
    vi.mocked(freightRead).mockResolvedValue(readStub as Awaited<ReturnType<typeof freightRead>>);
    vi.mocked(settleFreightPayment).mockRejectedValueOnce(new OperationPending('Unavailable'))
      .mockResolvedValueOnce({ hash: transfer, expired: false });
    const path = mkdtempSync(join(tmpdir(), 'guild-freight-'));
    const filename = join(path, 'market.sqlite');
    let store = new MarketStore(filename, 'freight-test');
    try {
      store.change('testnet', (book) => createShop(book, 'testnet'));
      await expect(buyGuildFreightQuote(store, owner, 'first-call', origin)).rejects.toThrow('Unavailable');
      store.close();
      store = new MarketStore(filename, 'freight-test');
      const receipt = await buyGuildFreightQuote(store, owner, 'new-id-after-reload', origin);
      expect(receipt.id).toBe('first-call');
      expect(receipt.receipt?.reference).toBe(transfer);
      expect(await buyGuildFreightQuote(store, owner, 'next-call-same-day', origin)).toEqual(receipt);
      expect(vi.mocked(settleFreightPayment).mock.calls[0][1]).toEqual(vi.mocked(settleFreightPayment).mock.calls[1][1]);
      expect(settleFreightPayment).toHaveBeenCalledTimes(2);
    } finally {
      store.close();
      rmSync(filename, { force: true });
      rmdirSync(path);
    }
  });
});
