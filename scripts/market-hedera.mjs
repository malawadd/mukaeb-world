import { OperationStore } from '../server/integrations/store.ts';
import { prepareHederaMarketAccount } from '../server/market/hedera.ts';
import { associationFeeLimit, operatingReserve, quoteSauce, swapFeeLimit, workerAccount } from '../server/market/hedera-chain.ts';
import { marketHederaTreasury, requireMarketHederaWorker, topUpMarketWorker, verifyWorkerKey } from '../server/market/hedera-signing.ts';

const minimumSwapBalance = 1_000_000 + swapFeeLimit + operatingReserve;
const journalPath = '.integration-lab/market-hedera-setup.sqlite';
const args = process.argv.slice(2);

async function apply(worker, current) {
  const treasury = marketHederaTreasury();
  const store = new OperationStore(journalPath);
  const id = `hedera-market-setup:${treasury.account}:${worker.account}`;
  const context = {
    previous: () => undefined,
    recommend: async () => ({}),
    step: (key, task) => store.step(id, key, task),
    stepState: (key) => store.stepState(id, key),
    reconcileStep: (key, receipt) => store.reconcileStep(id, key, receipt),
  };
  try {
    const receipts = [];
    if (context.stepState('market-hedera-worker-top-up') || current.balance < minimumSwapBalance) {
      receipts.push(await topUpMarketWorker(context, treasury, await workerAccount(treasury.account), worker));
    }
    receipts.push(...await prepareHederaMarketAccount(context));
    return receipts;
  } finally { store.close(); }
}

async function main() {
  const applyRequested = args[0] === '--apply' && args[1] === '--worker' && args.length === 3;
  if (args.length > 0 && !applyRequested) throw Error('Run without arguments to plan, or explicitly pass --apply --worker ACCOUNT_ID.');
  process.loadEnvFile('.env.integrations.local');
  const worker = requireMarketHederaWorker();
  if (applyRequested && args[2] !== worker.account) throw Error('The approved worker ID differs from the configured account.');
  const before = await workerAccount(worker.account);
  verifyWorkerKey(worker, before);
  if (!applyRequested) {
    const treasury = marketHederaTreasury();
    const [small, standard, funds] = await Promise.all([quoteSauce(500_000), quoteSauce(1_000_000), workerAccount(treasury.account)]);
    verifyWorkerKey(treasury, funds);
    return { network: 'Hedera testnet', worker: worker.account, workerTinybars: before.balance, associated: before.associated,
      treasury: treasury.account, treasuryTinybars: funds.balance, maxTopUpTinybars: 100_000_000,
      associationMaxFeeTinybars: associationFeeLimit, expectedSmallSauceUnits: small.toString(),
      expectedStandardSauceUnits: standard.toString() };
  }
  const receipts = await apply(worker, before);
  const after = await workerAccount(worker.account);
  return { network: 'Hedera testnet', worker: worker.account, workerTinybars: after.balance, associated: after.associated, receipts };
}

try { console.log(JSON.stringify(await main(), null, 2)); }
catch (error) {
  console.error(error instanceof Error ? error.message : 'Hedera testnet setup failed.');
  process.exitCode = 1;
}
