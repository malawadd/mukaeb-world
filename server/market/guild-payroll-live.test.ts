import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { decodeFunctionData, erc20Abi, type TransactionReceipt } from 'viem';
import { expect, it, vi } from 'vitest';
import { guildJournal, newShop } from './guild-book';
import type { guildChain } from './guild-chain';
import { completeSalary, prepareSalary } from './guild-payroll-live';
import { MarketStore } from './store';

const owner = '0x0000000000000000000000000000000000000010';
const signer = '0x0000000000000000000000000000000000000011';
const vault = '0x0000000000000000000000000000000000000012';
const wind = '0x0000000000000000000000000000000000000013';
const registrar = '0x0000000000000000000000000000000000000014';
const operator = '0x0000000000000000000000000000000000000015';
const reads = { registrar, settlementOperator: operator, owner, active: true, agent: signer };
const hash = `0x${'aa'.repeat(32)}` as const;
const connection = async () => ({ registrar, baseRegistrar: registrar, operator, market: { tokens: { wind } }, publicClient: {
  readContract: vi.fn(async ({ functionName }: { functionName: keyof typeof reads }) => reads[functionName]),
  getBlockNumber: vi.fn(async () => 20n),
} }) as unknown as Awaited<ReturnType<typeof guildChain>>;
const receipt = (status: 'success' | 'reverted', block = 21n) => ({ status, blockNumber: block, transactionHash: hash }) as TransactionReceipt;
const pay = () => ({ type: 'hire-clerk', period: 1, id: randomUUID() }) as const;

it('reopens the same wallet salary ticket and grants one paid shift after verified settlement', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'guild-payroll-'));
  const path = join(directory, 'market.sqlite');
  let store = new MarketStore(path, 'payroll');
  const current = () => store.read('testnet', (book) => book.guild!.shops.stall.payroll);
  try {
    store.change('testnet', (book) => {
      const guild = guildJournal(book, 'testnet');
      guild.shops.stall = newShop({ id: 'stall', owner, signer, vault, pitch: 1, slug: 'stall', name: 'Workshop',
        agent: 'Clerk', location: 'Pitch 1', status: 'active' });
    });
    const first = pay();
    const ticket = await prepareSalary(store, owner, first, connection);
    expect(ticket.status).toBe('ready');
    const transfer = ticket.transactions![0];
    expect(transfer.to).toBe(wind);
    expect(decodeFunctionData({ abi: erc20Abi, data: transfer.data })).toEqual({ functionName: 'transfer', args: [signer, 1_000_000n] });
    expect(current()).toEqual({ paused: false, pending: first.id, totalPaid: 0 });
    await expect(prepareSalary(store, owner, pay(), connection)).rejects.toThrow(/existing salary/);
    store.close();
    store = new MarketStore(path, 'payroll');
    await expect(prepareSalary(store, owner, first, connection)).resolves.toEqual(ticket);
    expect(() => completeSalary(store, owner, first, receipt('success', 20n))).toThrow(/after opening/);
    expect(completeSalary(store, owner, first, receipt('reverted')).status).toBe('failed');
    expect(current()?.pending).toBeUndefined();
    const retry = pay();
    await prepareSalary(store, owner, retry, connection);
    expect(() => completeSalary(store, owner, retry, receipt('success'))).toThrow(/already settled/);
    const mined = { ...receipt('success'), transactionHash: `0x${'bb'.repeat(32)}` as const };
    store.change('testnet', (book) => { book.guild!.shops.stall.packed = true; });
    const settled = completeSalary(store, owner, retry, mined);
    expect(completeSalary(store, owner, retry, mined)).toEqual(settled);
    expect(current()).toMatchObject({ totalPaid: 1, paused: true, last: { period: 1, id: retry.id, receipt: { reference: mined.transactionHash } } });
  } finally {
    store.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
