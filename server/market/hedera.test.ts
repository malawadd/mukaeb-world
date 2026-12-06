import { PrivateKey } from '@hiero-ledger/sdk';
import { encodeAbiParameters } from 'viem';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProviderContext } from '../integrations/provider';
import { parseMarketDecision, runMarketRestock } from './hedera';
import { accountAddress, gasLimit, HederaConsensusRejection, sauceToken, saucerRouter, swapCalldata, verifySwapRows,
  type MirrorContract, type MirrorTransaction, type SaucerOrder } from './hedera-chain';
import { submitSaucerSwap, swapStep } from './hedera-signing';

const account = '0.0.101';
const reference = `${account}-1700000000-000000001`;
const order: SaucerOrder = { account, recipient: accountAddress(account), inputTinybars: 500_000,
  minimumSauce: '270000', deadline: 1_700_000_500 };
const output = 277_000;

function rows(credit = output): MirrorTransaction[] {
  return [
    { transaction_id: reference, nonce: 0, name: 'CONTRACTCALL', result: 'SUCCESS', entity_id: saucerRouter, charged_tx_fee: 24_747_188 },
    { transaction_id: reference, nonce: 3, name: 'CRYPTOTRANSFER', result: 'SUCCESS', entity_id: null, charged_tx_fee: 0,
      token_transfers: [{ token_id: sauceToken, account, amount: credit }, { token_id: sauceToken, account: '0.0.9812', amount: -credit }] },
  ];
}

const receipt: MirrorContract = {
  contract_id: saucerRouter, result: 'SUCCESS', amount: order.inputTinybars, from: order.recipient,
  gas_used: 143_879, function_parameters: swapCalldata(order),
  call_result: encodeAbiParameters([{ type: 'uint256[]' }], [[BigInt(order.inputTinybars), BigInt(output)]]),
};

function journal(): ProviderContext {
  return { previous: () => undefined, step: vi.fn(), stepState: vi.fn(),
    reconcileStep: vi.fn(), recommend: async () => ({}) };
}

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });

describe('Hedera market restocks', () => {
  it('accepts only choices from the bounded offer list', () => {
    expect(parseMarketDecision({ choice: 'small', reason: 'Protect the reserve.' }, ['small'])).toEqual({
      choice: 'small', reason: 'Protect the reserve.',
    });
    expect(parseMarketDecision({ choice: 'standard', reason: 'Use the whole balance.' }, ['small'])).toBeUndefined();
    expect(parseMarketDecision({ choice: 'small', reason: 'Test', recipient: 'foreign' }, ['small'])).toBeUndefined();
    expect(parseMarketDecision({ choice: 'hold', reason: 'Wait\nfor a better price.' }, [])?.reason).toBe('Wait for a better price.');
  });

  it('holds without asking the network when live inference is disabled', async () => {
    vi.stubEnv('MUKAEB_LAB_CODEX', '0');
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    await expect(runMarketRestock(journal(), { stock: 0, demand: 2 })).resolves.toMatchObject({
      choice: 'hold', units: 0, source: 'policy', receipts: [],
    });
    expect(fetch).not.toHaveBeenCalled();
  });

  it('requires matching calldata, gas, and the actual child SAUCE credit', () => {
    expect(verifySwapRows(reference, order, rows(), receipt)).toEqual({
      outputSauceBaseUnits: '277000', feeTinybars: 24_747_188,
      receipt: { kind: 'transaction', reference, url: `https://hashscan.io/testnet/transaction/${reference}` },
    });
    expect(() => verifySwapRows(reference, order, rows(output - 1), receipt)).toThrow(/mismatched swap evidence/);
    expect(() => verifySwapRows(reference, order, rows(), { ...receipt, function_parameters: '0x' })).toThrow(/mismatched/);
    expect(() => verifySwapRows(reference, order, rows(), { ...receipt, gas_used: gasLimit + 1 })).toThrow(/mismatched/);
    const failure = { ...rows()[0], result: 'CONTRACT_REVERT_EXECUTED', consensus_timestamp: '1700000000.000000002' };
    expect(() => verifySwapRows(reference, order, [failure], receipt)).toThrow(HederaConsensusRejection);
    expect(() => verifySwapRows(reference, order, [{ ...failure, consensus_timestamp: undefined }], receipt)).toThrow(/no definitive/);
  });

  it('reconciles the original trade even after its deadline and with inference disabled', async () => {
    vi.stubEnv('MUKAEB_LAB_CODEX', '0');
    const plan = { choice: 'small', reason: 'One lot covers the shortfall.', order,
      minimumSauce: order.minimumSauce, expectedSauce: '277000', expiresAt: order.deadline * 1000 };
    const context = { ...journal(), stepState: (name: string) => {
      if (name === 'market-hedera-plan') return { inflight: false, receipt: { kind: 'simulation', reference: JSON.stringify(plan) } } as const;
      if (name === swapStep) return { inflight: true } as const;
      if (name === `${swapStep}-prepared`) return { inflight: false, receipt: { kind: 'read', reference } } as const;
    } };
    vi.stubGlobal('fetch', vi.fn().mockImplementation((url: string) => Promise.resolve(
      Response.json(url.includes('/transactions/') ? { transactions: rows() } : receipt))));
    await expect(runMarketRestock(context, { stock: 2, demand: 2 })).resolves.toMatchObject({
      choice: 'small', units: 1, source: 'codex', outputSauceBaseUnits: '277000',
    });
    expect(context.step).not.toHaveBeenCalled();
    expect(context.reconcileStep).toHaveBeenCalledWith(swapStep, expect.objectContaining({ reference }));
  });

  it('allows only bounded router calls and freezes before requesting a durable submission', async () => {
    const context = journal();
    const worker = { account, signer: PrivateKey.generateECDSA() };
    expect(() => submitSaucerSwap(context, worker, { ...order, inputTinybars: 500_001 })).toThrow(/authorization/);
    const stop = new Error('Stop at journal boundary');
    context.step = vi.fn().mockRejectedValue(stop);
    await expect(submitSaucerSwap(context, worker, { ...order, deadline: Math.floor(Date.now() / 1000) + 10 })).rejects.toBe(stop);
    expect(context.step).toHaveBeenCalledWith(swapStep, expect.any(Function));
  });
});
