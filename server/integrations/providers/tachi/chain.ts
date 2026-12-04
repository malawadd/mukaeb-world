import { setTimeout as delay } from 'node:timers/promises';
import {
  TachiClient, buildCallTx, buildDeployTx, evmTxHash, maxGasFeeSats, signEVMTx,
  type EVMReceipt, type VTXOItem,
} from '@tachibtc/tachi-sdk-ts';
import type { Address, Hex } from 'viem';
import type { Receipt } from '../../../../src/integrations/contracts';
import { OperationPending, ProviderFailure, type ProviderContext } from '../../provider';
import type { SignetSigner } from './signing';

const signetChain = 'tachi-signet-1';
const minimumGasPrice = 1n;
const maximumGasLimit = 1_000_000n;
const rpc = 'https://rpc-signet.tachibtc.com';
export const signet = new TachiClient({ baseUrl: rpc, timeoutMs: 7500, maxResponseBytes: 2 * 1024 * 1024 });

export async function signetTime() {
  try {
    const info = await signet.getNodeInfo();
    if (info.chain_id === signetChain && Number.isSafeInteger(info.latest_block_time)) return info.latest_block_time;
  } catch { /* Only allow a positively identified Signet response. */ }
  throw new ProviderFailure('Could not verify the official Tachi Signet endpoint.');
}

type Call = { to?: Address; data: Hex };

export async function call(signer: Address, operation: Call) {
  try { return await signet.evmCall({ from: signer, ...operation }); }
  catch { throw new ProviderFailure('Tachi Signet did not answer the contract simulation.'); }
}

export function selectVtxos(vtxos: VTXOItem[], pubKey: string, minFee: bigint) {
  const available = vtxos.filter((coin) => !coin.spent && !coin.locked && coin.owner.replace(/^0x/, '').toLowerCase() === pubKey
    && Number.isSafeInteger(coin.amount) && coin.amount > 0)
    .sort((first, second) => second.amount - first.amount);
  let total = 0n;
  const inputs: string[] = [];
  for (const coin of available.slice(0, 12)) {
    total += BigInt(coin.amount);
    inputs.push(coin.id);
    if (total >= minFee) return { inputs, change: total - minFee };
  }
  throw new ProviderFailure('Fund the Tachi Signet role with spendable faucet VTXOs to cover test gas.');
}

async function prepare(signer: SignetSigner, operation: Call) {
  await signetTime();
  const simulation = await call(signer.address, operation);
  if (simulation.status !== 1 || !Number.isSafeInteger(simulation.gas_used) || simulation.gas_used <= 0) {
    throw new ProviderFailure('The Tachi contract call was refused in Signet simulation.', 'denied');
  }
  const gasLimit = BigInt(Math.ceil(simulation.gas_used * 1.25));
  if (gasLimit > maximumGasLimit) throw new ProviderFailure('The Tachi operation exceeds the Lab gas limit.', 'denied');
  const maxFee = maxGasFeeSats({ gasLimit, gasPrice: minimumGasPrice });
  const { vtxos } = await signet.getAddressVtxos(signer.pubKey);
  const { inputs, change } = selectVtxos(vtxos, signer.pubKey, maxFee);
  const nonce = await signet.getEvmNonce(signer.pubKey);
  const common = {
    inputs, outputs: change ? [{ owner: signer.pubKey, amount: change }] : [], pubKey: signer.pubKey,
    nonce, gasLimit, gasPrice: minimumGasPrice,
  };
  const unsigned = operation.to ? buildCallTx({ ...common, to: operation.to, data: operation.data })
    : buildDeployTx({ ...common, initCode: operation.data });
  return signEVMTx(unsigned, signer.sign);
}

async function getReceipt(hash: string) {
  if (!/^[0-9a-f]{64}$/i.test(hash)) throw new ProviderFailure('Invalid Tachi Signet transaction reference.', 'failed');
  for (let attempt = 0; attempt < 5; attempt++) {
    try { return await signet.getEvmReceipt(hash); }
    catch { if (attempt < 4) await delay(900); }
  }
  throw new OperationPending('Tachi Signet has not indexed the transaction yet. Retry this operation to reconcile it.');
}

const signerQueue = new Map<string, Promise<void>>();

export async function submit(context: ProviderContext, key: string, signer: SignetSigner, operation: Call) {
  const prior = signerQueue.get(signer.pubKey) ?? Promise.resolve();
  let release: () => void = () => undefined;
  const lock = new Promise<void>((resolve) => { release = resolve; });
  signerQueue.set(signer.pubKey, lock);
  await prior;
  try { return await runStep(context, key, signer, operation); }
  finally {
    release();
    if (signerQueue.get(signer.pubKey) === lock) signerQueue.delete(signer.pubKey);
  }
}

async function runStep(context: ProviderContext, key: string, signer: SignetSigner, operation: Call) {
  const existing = context.stepState(key);
  let hash = (existing?.receipt ?? context.stepState(`${key}-prepared`)?.receipt)?.reference;
  if (!existing?.inflight && !existing?.receipt) {
    const signed = await prepare(signer, operation);
    const prepared = await context.step(key, async () => {
      const reference = await evmTxHash(signed);
      await context.step(`${key}-prepared`, async () => ({ kind: 'simulation', reference }));
      let result;
      try { result = (await signet.sendEvmTx(signed)).result as { code?: number } | null; }
      catch { throw new OperationPending('A Tachi submission may have reached Signet. Retry this operation to reconcile it.'); }
      if (!result || typeof result.code !== 'number') throw new OperationPending('Tachi did not return a definite broadcast status.');
      if (result.code !== 0) return { kind: 'simulation', reference: `rejected:${reference}` };
      return { kind: 'read', reference };
    });
    hash = prepared.reference;
  }
  if (!hash) throw new OperationPending('Tachi transaction preparation was interrupted before a reference was recorded.');
  if (hash.startsWith('rejected:')) throw new ProviderFailure('Tachi Signet refused the transaction before execution.', 'failed');
  const result: EVMReceipt = await getReceipt(hash);
  const receipt: Receipt = { kind: 'transaction', reference: hash, url: `https://signet.tachibtcscan.com/tx/${hash}` };
  context.reconcileStep(key, receipt);
  if (result.status !== 1) throw new ProviderFailure('Tachi Signet reported a reverted transaction.', 'failed');
  return { receipt, result };
}
