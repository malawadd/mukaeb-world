import { AgentMode, HederaBuilder, ReturnBytesStrategy } from '@hashgraph/hedera-agent-kit';
import { Client, FeeEstimateMode, Hbar, PrivateKey, Transaction } from '@hiero-ledger/sdk';
import { hexToBytes } from 'viem';
import { OperationPending, ProviderFailure, type ProviderContext } from '../integrations/provider';
import { mirrorTransactionId, verifyTransfer } from '../integrations/providers/hedera/mirror';
import { associationFeeLimit, gasLimit, operatingReserve, readHederaMirror, sauceToken, saucerRouter, swapCalldata, swapFeeLimit,
  type SaucerOrder, type WorkerAccount } from './hedera-chain';

export type MarketHederaWorker = { account: string; signer: PrivateKey };

export function marketHederaWorker(): MarketHederaWorker | undefined {
  const custom = Boolean(process.env.MUKAEB_MARKET_HEDERA_WORKER_ID || process.env.MUKAEB_MARKET_HEDERA_WORKER_KEY);
  const account = (custom ? process.env.MUKAEB_MARKET_HEDERA_WORKER_ID : process.env.MUKAEB_HEDERA_NPC_ID)?.trim();
  const secret = (custom ? process.env.MUKAEB_MARKET_HEDERA_WORKER_KEY : process.env.MUKAEB_HEDERA_NPC_KEY)?.trim();
  if (!account || !/^0\.0\.[1-9]\d{0,17}$/.test(account) || !secret) return;
  try { return { account, signer: PrivateKey.fromStringDer(secret.replace(/^0x/i, '')) }; }
  catch { return; }
}

export function requireMarketHederaWorker() {
  const worker = marketHederaWorker();
  if (!worker) throw new ProviderFailure('Configure a dedicated Hedera testnet worker account and DER key.');
  return worker;
}

export function verifyWorkerKey(worker: MarketHederaWorker, row: WorkerAccount) {
  if (worker.account !== row.account || worker.signer.publicKey.toStringRaw().toLowerCase() !== row.publicKey.toLowerCase()) {
    throw new ProviderFailure('The configured Hedera signing key does not match the worker’s testnet account.', 'denied');
  }
}

export function pendingHederaReference(context: ProviderContext, step: string) {
  const state = context.stepState(step);
  if (!state) return undefined;
  const reference = state.receipt?.reference ?? context.stepState(`${step}-prepared`)?.receipt?.reference;
  if (!reference) throw new OperationPending('An interrupted Hedera submission could not be identified. The worker will not send it again.');
  return reference;
}

async function submit(context: ProviderContext, step: string, payer: MarketHederaWorker, transaction: Transaction,
  maxFee: number, cosigner?: PrivateKey) {
  const known = pendingHederaReference(context, step);
  if (known) return known;
  const client = Client.forTestnet().setMaxAttempts(1).setGrpcDeadline(8500).setRequestTimeout(9000);
  try {
    client.setOperator(payer.account, payer.signer);
    const frozen = await new ReturnBytesStrategy().handle(
      transaction.setMaxTransactionFee(Hbar.fromTinybars(maxFee)).setRegenerateTransactionId(false),
      client, { mode: AgentMode.RETURN_BYTES, accountId: payer.account },
    );
    const prepared = Transaction.fromBytes(frozen.bytes);
    if (prepared.transactionId?.toString() !== frozen.transactionId) {
      throw new ProviderFailure('Hedera Agent Kit returned a mismatched transaction reference.', 'failed');
    }
    const reference = mirrorTransactionId(frozen.transactionId);
    if (!reference.startsWith(`${payer.account}-`)) throw new ProviderFailure('Hedera Agent Kit assigned a different payer.', 'failed');
    const signed = await prepared.sign(payer.signer);
    if (cosigner) {
      await signed.sign(cosigner);
      await verifyAssociationFee(signed, client, maxFee);
    }
    return (await context.step(step, async () => {
      await context.step(`${step}-prepared`, async () => ({ kind: 'read', reference }));
      try { await signed.execute(client); }
      catch { throw new OperationPending('The swap submission may have reached testnet. Reconcile this action before sending another.'); }
      return { kind: 'read', reference };
    })).reference;
  } finally { client.close(); }
}

export const swapStep = 'market-hedera-swap';
export const associationStep = 'market-hedera-sponsored-association';
export const legacyAssociationStep = 'market-hedera-association';
const topUpStep = 'market-hedera-worker-top-up';
const topUpTinybars = 100_000_000;
const topUpFee = 1_000_000;

export function marketHederaTreasury(): MarketHederaWorker {
  const account = process.env.MUKAEB_HEDERA_TREASURY_ID?.trim();
  const secret = process.env.MUKAEB_HEDERA_TREASURY_KEY?.trim();
  if (account && /^0\.0\.[1-9]\d{0,17}$/.test(account) && secret) {
    try { return { account, signer: PrivateKey.fromStringDer(secret.replace(/^0x/i, '')) }; }
    catch { /* Keep key material out of errors. */ }
  }
  throw new ProviderFailure('Configure a dedicated Hedera testnet treasury.');
}

export async function topUpMarketWorker(context: ProviderContext, treasury: MarketHederaWorker, funds: WorkerAccount, worker: MarketHederaWorker) {
  if (treasury.account === worker.account) throw new ProviderFailure('The Hedera treasury and worker must be distinct accounts.', 'denied');
  let reference = pendingHederaReference(context, topUpStep);
  if (!reference) {
    verifyWorkerKey(treasury, funds);
    if (funds.balance < topUpTinybars + topUpFee + operatingReserve) {
      throw new ProviderFailure('The testnet treasury cannot fund the worker without drawing down its reserve.', 'denied');
    }
    const transaction = HederaBuilder.transferHbar({
      hbarTransfers: [
        { accountId: treasury.account, amount: Hbar.fromTinybars(-topUpTinybars) },
        { accountId: worker.account, amount: Hbar.fromTinybars(topUpTinybars) },
      ],
    });
    reference = await submit(context, topUpStep, treasury, transaction, topUpFee);
  }
  const receipt = await verifyTransfer(reference, treasury.account, worker.account, topUpTinybars);
  context.reconcileStep(topUpStep, receipt);
  return receipt;
}

export function submitSaucerSwap(context: ProviderContext, worker: MarketHederaWorker, order: SaucerOrder) {
  if (order.account !== worker.account || ![500_000, 1_000_000].includes(order.inputTinybars)
    || !/^\d{1,16}$/.test(order.minimumSauce) || BigInt(order.minimumSauce) < 250_000n
    || order.deadline * 1000 <= Date.now()) throw new ProviderFailure('The saved worker trade exceeds its authorization.', 'denied');
  const transaction = HederaBuilder.executeTransaction({
    contractId: saucerRouter, functionParameters: hexToBytes(swapCalldata(order)),
    gas: gasLimit, payableAmount: order.inputTinybars,
  });
  return submit(context, swapStep, worker, transaction, swapFeeLimit);
}

async function verifyAssociationFee(transaction: Transaction, client: Client, cap: number) {
  const [estimated, rates] = await Promise.all([
    transaction.estimateFee().setMode(FeeEstimateMode.STATE).execute(client, 8_000).catch(() => null),
    readHederaMirror<{ current_rate?: { hbar_equivalent: number; cent_equivalent: number } }>('network/exchangerate').catch(() => null),
  ]);
  const rate = rates?.current_rate;
  if (!estimated || !rate || !Number.isSafeInteger(rate.hbar_equivalent) || !Number.isSafeInteger(rate.cent_equivalent)
    || rate.hbar_equivalent <= 0 || rate.cent_equivalent <= 0) {
    throw new ProviderFailure('The Hedera testnet fee estimator is unavailable. No association was sent.');
  }
  const centEquivalent = BigInt(rate.cent_equivalent);
  const tinybars = (BigInt(estimated.total.toString()) * BigInt(rate.hbar_equivalent) + centEquivalent - 1n) / centEquivalent;
  if (tinybars <= 0n || tinybars * 5n > BigInt(cap) * 4n) {
    throw new ProviderFailure('The estimated SAUCE association fee plus its safety margin exceeds the testnet ceiling.', 'denied');
  }
}

export function submitSauceAssociation(context: ProviderContext, worker: MarketHederaWorker, account: WorkerAccount,
  treasury: MarketHederaWorker, funds: WorkerAccount) {
  verifyWorkerKey(worker, account);
  verifyWorkerKey(treasury, funds);
  if (worker.account === treasury.account) throw new ProviderFailure('The sponsor must be distinct from the worker.', 'denied');
  if (funds.balance < associationFeeLimit + operatingReserve) {
    throw new ProviderFailure('Fund the Hedera testnet treasury before sponsoring the SAUCE association.', 'denied');
  }
  return submit(context, associationStep, treasury,
    HederaBuilder.associateToken({ accountId: worker.account, tokenIds: [sauceToken] }), associationFeeLimit, worker.signer);
}
