import { PrivateKey, TransferTransaction } from '@hiero-ledger/sdk';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { assessBudget } from './index';
import { mirrorTransactionId, verifyTransfer } from './mirror';
import { buildTransfer, testTransferFeeCap, tinybarsPerCredit, transfer } from './signing';
import type { ProviderContext } from '../../provider';

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

const reference = '0.0.101-1700000000-000000001';
const accounts = { treasury: '0.0.101', npc: '0.0.202', supplier: '0.0.303' };

function mirrorRecord(recipientAmount: number) {
  return Response.json({ transactions: [{
    transaction_id: reference, nonce: 0, result: 'SUCCESS', name: 'CRYPTOTRANSFER',
    transfers: [{ account: accounts.treasury, amount: -11 }, { account: accounts.npc, amount: recipientAmount }],
  }] });
}

describe('Hedera survey policy and receipts', () => {
  it('bounds a model recommendation to affordable authored choices', () => {
    expect(assessBudget(8, 11, 'full')).toEqual({ choice: 'cheap', income: 8, expense: 6, margin: 2 });
    expect(assessBudget(3, 11, 'cheap')).toEqual({ choice: 'defer', income: 0, expense: 0, margin: 0 });
    expect(assessBudget(14, 11, 'defer').choice).toBe('defer');
    expect(() => assessBudget(30.5, 1)).toThrow();
  });

  it('builds only the configured two-party transfer with a bounded fee', () => {
    const tx = buildTransfer(accounts.treasury, accounts.npc, 3 * tinybarsPerCredit);
    expect(tx).toBeInstanceOf(TransferTransaction);
    const transfer = tx as TransferTransaction;
    expect(transfer.hbarTransfers.get(accounts.treasury)?.toTinybars().toString()).toBe('-300000');
    expect(transfer.hbarTransfers.get(accounts.npc)?.toTinybars().toString()).toBe('300000');
    expect(transfer.maxTransactionFee?.toTinybars().toString()).toBe(String(testTransferFeeCap));
    expect(() => buildTransfer(accounts.treasury, accounts.npc, Number.MAX_SAFE_INTEGER)).toThrow();
  });

  it('proves recipient and amount against the precise testnet Mirror Node record', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(mirrorRecord(10)).mockResolvedValueOnce(mirrorRecord(9));
    vi.stubGlobal('fetch', fetch);
    expect(mirrorTransactionId('0.0.101@1700000000.1')).toBe(reference);
    await expect(verifyTransfer(reference, accounts.treasury, accounts.npc, 10)).resolves.toMatchObject({ kind: 'transaction', reference });
    expect(fetch.mock.calls[0][0]).toContain('testnet.mirrornode.hedera.com');
    await expect(verifyTransfer(reference, accounts.treasury, accounts.npc, 10)).rejects.toThrow(/mismatched/);
  });

  it('signs the frozen Agent Kit transaction before attempting submission', async () => {
    vi.stubEnv('MUKAEB_HEDERA_TREASURY_KEY', PrivateKey.generateECDSA().toStringDer());
    const halt = new Error('Stop at the submission checkpoint');
    const step = vi.fn().mockRejectedValue(halt);
    const context: ProviderContext = {
      previous: () => undefined, step, stepState: () => undefined,
      reconcileStep: vi.fn(), recommend: async () => ({}),
    };
    await expect(transfer(context, accounts, 'income', tinybarsPerCredit)).rejects.toBe(halt);
    expect(step).toHaveBeenCalledOnce();
    expect(step).toHaveBeenCalledWith('hedera-income', expect.any(Function));
  });

  it('reconciles a prepared receipt without creating another transaction', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(mirrorRecord(10)));
    const checkpoint = { kind: 'simulation', reference } as const;
    const context: ProviderContext = {
      previous: () => undefined,
      step: vi.fn(),
      stepState: (key) => key.endsWith('-prepared') ? { inflight: false, receipt: checkpoint } : { inflight: true },
      reconcileStep: vi.fn(), recommend: async () => ({}),
    };
    await expect(transfer(context, accounts, 'income', 10)).resolves.toMatchObject({ kind: 'transaction', reference });
    expect(context.step).not.toHaveBeenCalled();
    expect(context.reconcileStep).toHaveBeenCalledWith('hedera-income', expect.objectContaining({ reference }));
  });
});
