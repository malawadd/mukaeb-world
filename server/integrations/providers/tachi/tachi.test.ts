import type { VTXOItem } from '@tachibtc/tachi-sdk-ts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProviderContext } from '../../provider';
import { selectVtxos, signet, signetTime, submit } from './chain';
import { jobKey, sealProof } from './escrow';
import type { SignetSigner } from './signing';

const hash = '18'.repeat(32);
const pubKey = '25'.repeat(32);
const address = '0x1111111111111111111111111111111111111111';
const signer: SignetSigner = { address, pubKey, sign: vi.fn() };
const vtxo = (id: string, amount: number, overrides: Partial<VTXOItem> = {}): VTXOItem => ({
  id, owner: pubKey, amount, script: '', height: 10, locked: false, spent: false, ...overrides,
});

afterEach(() => { vi.restoreAllMocks(); });

describe('Tachi Signet signer and evidence', () => {
  it('sets aside gas from a minimal number of unlocked and owned VTXOs', () => {
    expect(selectVtxos([vtxo('larger', 70), vtxo('smaller', 40), vtxo('foreign', 1_000, { owner: 'aa' }),
      vtxo('spent', 1_000, { spent: true }), vtxo('locked', 1_000, { locked: true })], pubKey, 80n))
      .toEqual({ inputs: ['larger', 'smaller'], change: 30n });
    expect(() => selectVtxos([], pubKey, 1n)).toThrow(/spendable VTXOs on Tachi Signet/);
  });

  it('refuses a network ID other than the supported Signet deployment', async () => {
    vi.spyOn(signet, 'getNodeInfo').mockResolvedValue({ chain_id: 'tachi-mainnet-1', latest_block_time: 100 } as never);
    await expect(signetTime()).rejects.toThrow(/Signet endpoint/);
  });

  it('polls an existing hash for an interrupted send without calling the signer or broadcaster', async () => {
    vi.spyOn(signet, 'getEvmReceipt').mockResolvedValue({ status: 1, gas_used: 20_000, logs: [] });
    const broadcast = vi.spyOn(signet, 'sendEvmTx');
    const context: ProviderContext = {
      previous: () => undefined,
      step: vi.fn(),
      stepState: (key) => key.endsWith('-prepared') ? { inflight: false, receipt: { kind: 'simulation', reference: hash } } : { inflight: true },
      reconcileStep: vi.fn(), recommend: async () => ({}),
    };
    await expect(submit(context, 'tachi-release', signer, { to: address, data: '0x01' }))
      .resolves.toMatchObject({ receipt: { kind: 'transaction', reference: hash } });
    expect(signer.sign).not.toHaveBeenCalled();
    expect(broadcast).not.toHaveBeenCalled();
    expect(context.step).not.toHaveBeenCalled();
  });

  it('separates the job ID and its seal proof and binds both to the issued survey', () => {
    expect(jobKey('survey')).not.toBe(sealProof('survey'));
    expect(sealProof('survey')).not.toBe(sealProof('another-survey'));
  });
});
