import { setTimeout as delay } from 'node:timers/promises';
import { decodeFunctionResult, encodeFunctionData, getAddress, isAddress, isHex, parseAbi, type Address } from 'viem';
import type { Receipt } from '../../src/integrations/contracts';
import { OperationPending, ProviderFailure } from '../integrations/provider';

const mirror = 'https://testnet.mirrornode.hedera.com/api/v1';
export const saucerRouter = '0.0.19264';
export const sauceToken = '0.0.1183558';
export const gasLimit = 230_000;
export const swapFeeLimit = 50_000_000;
export const associationFeeLimit = 300_000_000;
export const operatingReserve = 10_000_000;
export const lotSauce = 250_000n;

export function accountAddress(account: string): Address {
  const id = /^0\.0\.([1-9]\d{0,17})$/.exec(account);
  if (!id) throw new ProviderFailure('The worker account is invalid.', 'denied');
  return getAddress(`0x${BigInt(id[1]).toString(16).padStart(40, '0')}`);
}

const path = [accountAddress('0.0.15058'), accountAddress(sauceToken)] as const;
const abi = parseAbi([
  'function getAmountsOut(uint256 amountIn, address[] path) view returns (uint256[] amounts)',
  'function swapExactETHForTokens(uint256 amountOutMin, address[] path, address to, uint256 deadline) payable returns (uint256[] amounts)',
]);

export type SaucerOrder = {
  account: string; recipient: Address; inputTinybars: number; minimumSauce: string; deadline: number;
};

export function swapCalldata(order: SaucerOrder) {
  return encodeFunctionData({ abi, functionName: 'swapExactETHForTokens',
    args: [BigInt(order.minimumSauce), path, order.recipient, BigInt(order.deadline)] });
}

export async function readHederaMirror<T>(route: string, data?: object): Promise<T | null> {
  const response = await fetch(`${mirror}/${route}`, {
    signal: AbortSignal.timeout(6500), redirect: 'error',
    ...(data ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) } : {}),
  });
  return response.ok ? await response.json() as T : null;
}

export async function quoteSauce(input: number) {
  const data = encodeFunctionData({ abi, functionName: 'getAmountsOut', args: [BigInt(input), path] });
  try {
    const quote = await readHederaMirror<{ result?: string }>('contracts/call', {
      block: 'latest', data, to: accountAddress(saucerRouter), estimate: false,
    });
    if (quote?.result && isHex(quote.result)) {
      const [amount, output] = decodeFunctionResult({ abi, functionName: 'getAmountsOut', data: quote.result });
      if (amount === BigInt(input) && output > 0n && output <= BigInt(Number.MAX_SAFE_INTEGER)) return output;
    }
  } catch { /* Missing or invalid quotes never authorize a swap. */ }
  throw new ProviderFailure('SaucerSwap did not return a usable testnet quote.');
}

export type WorkerAccount = { account: string; recipient: Address; balance: number; publicKey: string; associated: boolean };

export async function workerAccount(account: string): Promise<WorkerAccount> {
  const address = accountAddress(account);
  const [record, token] = await Promise.all([
    readHederaMirror<{ account?: string; evm_address?: string; balance?: { balance?: number }; key?: { key?: string } }>(`accounts/${account}`),
    readHederaMirror<{ tokens?: { token_id: string }[] }>(`accounts/${account}/tokens?token.id=${sauceToken}`),
  ]).catch(() => [null, null] as const);
  const balance = record?.balance?.balance;
  const publicKey = record?.key?.key;
  const recipient = record?.evm_address ? getWorkerAddress(record.evm_address) : address;
  if (record?.account !== account || typeof balance !== 'number' || !Number.isSafeInteger(balance) || balance < 0 ||
      !publicKey || !/^[\da-f]{64,66}$/i.test(publicKey) || !Array.isArray(token?.tokens) || !recipient) {
    throw new ProviderFailure('Could not verify the Hedera worker account on testnet.');
  }
  return { account, recipient, balance, publicKey, associated: token.tokens.some((entry) => entry.token_id === sauceToken) };
}

function getWorkerAddress(value: string) {
  return isAddress(value) ? getAddress(value) : undefined;
}

export type MirrorTransaction = {
  transaction_id: string; nonce: number; name: string; result: string; entity_id: string | null;
  charged_tx_fee: number; consensus_timestamp?: string;
  token_transfers?: { account: string; token_id: string; amount: number }[];
};
export type MirrorContract = {
  contract_id: string; amount: number; from: string; gas_used: number;
  result: string; function_parameters: string; call_result: string;
};

export function transactionProof(reference: string): Receipt {
  return { kind: 'transaction', reference, url: `https://hashscan.io/testnet/transaction/${reference}` };
}

export class HederaConsensusRejection extends ProviderFailure {
  constructor(reference: string, readonly consensusResult: string) {
    super(`Hedera rejected the worker’s swap at consensus (${consensusResult}).`, 'failed');
    this.receipt = transactionProof(reference);
  }

  readonly receipt: Receipt;
}

function readReference(reference: string, account: string) {
  if (!/^0\.0\.[1-9]\d{0,17}-\d+-\d{9}$/.test(reference) || !reference.startsWith(`${account}-`)) {
    throw new ProviderFailure('The saved Hedera transaction does not belong to the worker.', 'failed');
  }
}

function parentTransaction(rows: MirrorTransaction[], reference: string) {
  return rows.find((row) => row.transaction_id === reference && row.nonce === 0 && row.result !== 'DUPLICATE_TRANSACTION');
}

const indeterminateStatuses = new Set(['SUCCESS', 'UNKNOWN', 'OK', 'BUSY', 'PLATFORM_NOT_ACTIVE',
  'RECEIPT_NOT_FOUND', 'RECORD_NOT_FOUND']);

function indexedRejection(parent: MirrorTransaction, reference: string) {
  if (parent.name !== 'CONTRACTCALL' || (parent.entity_id !== saucerRouter && parent.entity_id !== null)
    || !/^\d+\.\d{9}$/.test(parent.consensus_timestamp ?? '')
    || !/^[A-Z][A-Z_0-9]{1,100}$/.test(parent.result) || indeterminateStatuses.has(parent.result)) return;
  return new HederaConsensusRejection(reference, parent.result);
}

export function verifySwapRows(reference: string, order: SaucerOrder, rows: MirrorTransaction[], contract: MirrorContract) {
  const parent = parentTransaction(rows, reference);
  if (!parent) throw new OperationPending('The Hedera swap has not indexed.');
  if (parent.result !== 'SUCCESS') {
    throw indexedRejection(parent, reference) ?? new OperationPending('The Hedera swap has no definitive consensus result yet.');
  }
  const payerAddresses = [accountAddress(order.account).toLowerCase(), order.recipient.toLowerCase()];
  const mismatch = 'Hedera returned incomplete or mismatched swap evidence. The worker will not repeat the swap.';
  if (parent.entity_id !== saucerRouter || parent.name !== 'CONTRACTCALL' || !Number.isSafeInteger(parent.charged_tx_fee)
      || parent.charged_tx_fee < 0 || parent.charged_tx_fee > swapFeeLimit || contract.result !== 'SUCCESS'
      || contract.contract_id !== saucerRouter || contract.amount !== order.inputTinybars
      || !Number.isSafeInteger(contract.gas_used) || contract.gas_used <= 0 || contract.gas_used > gasLimit
      || !payerAddresses.includes(contract.from?.toLowerCase())
      || contract.function_parameters?.toLowerCase() !== swapCalldata(order).toLowerCase()
      || !isHex(contract.call_result)) throw new OperationPending(mismatch);
  let amounts: readonly bigint[];
  try { amounts = decodeFunctionResult({ abi, functionName: 'swapExactETHForTokens', data: contract.call_result }); }
  catch { throw new OperationPending(mismatch); }
  const transfers = rows.filter((row) => row.transaction_id === reference && row.nonce > 0 && row.result === 'SUCCESS')
    .flatMap((row) => row.token_transfers ?? []).filter((entry) => entry.account === order.account && entry.token_id === sauceToken);
  if (transfers.some((entry) => !Number.isSafeInteger(entry.amount))) throw new OperationPending(mismatch);
  const received = transfers.reduce((total, entry) => total + BigInt(entry.amount), 0n);
  if (amounts.length !== 2 || amounts[0] !== BigInt(order.inputTinybars) || amounts[1] < BigInt(order.minimumSauce) ||
      amounts[1] !== received) throw new OperationPending(mismatch);
  return { outputSauceBaseUnits: received.toString(), feeTinybars: parent.charged_tx_fee, receipt: transactionProof(reference) };
}

async function transactionRows(reference: string) {
  const response = await readHederaMirror<{ transactions?: MirrorTransaction[] }>(`transactions/${reference}`).catch(() => null);
  return Array.isArray(response?.transactions) ? response.transactions : [];
}

export async function verifySaucerSwap(reference: string, order: SaucerOrder) {
  readReference(reference, order.account);
  for (let attempt = 0; attempt < 4; attempt++) {
    const [rows, contract] = await Promise.all([
      transactionRows(reference),
      readHederaMirror<MirrorContract>(`contracts/results/${reference}`).catch(() => null),
    ]);
    const parent = parentTransaction(rows, reference);
    const rejection = parent ? indexedRejection(parent, reference) : undefined;
    if (rejection) throw rejection;
    if (contract && parent) {
      try { return verifySwapRows(reference, order, rows, contract); }
      catch (error) { if (!(error instanceof OperationPending) || attempt === 3) throw error; }
    }
    if (attempt < 3) await delay(900);
  }
  throw new OperationPending('Hedera has not indexed the swap yet. Reconcile this restock to continue.');
}

export async function legacyAssociationFailedOnFee(reference: string, account: string) {
  readReference(reference, account);
  return parentTransaction(await transactionRows(reference), reference)?.result === 'INSUFFICIENT_TX_FEE';
}

export async function verifySauceAssociation(reference: string, account: string, payer = account) {
  readReference(reference, payer);
  for (let attempt = 0; attempt < 4; attempt++) {
    const parent = parentTransaction(await transactionRows(reference), reference);
    if (parent) {
      if (parent.result !== 'SUCCESS') throw new ProviderFailure('Hedera rejected the worker’s SAUCE association.', 'failed');
      if (parent.name !== 'TOKENASSOCIATE' || parent.entity_id !== account || !Number.isSafeInteger(parent.charged_tx_fee)
        || parent.charged_tx_fee < 0 || parent.charged_tx_fee > associationFeeLimit) {
        throw new OperationPending('Hedera returned mismatched association evidence.');
      }
      if ((await workerAccount(account).catch(() => null))?.associated) return transactionProof(reference);
    }
    if (attempt < 3) await delay(900);
  }
  throw new OperationPending('Hedera has not indexed the SAUCE association yet.');
}
