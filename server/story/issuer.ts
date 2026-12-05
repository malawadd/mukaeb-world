import { isHash, type Hex } from 'viem';
import { normalize } from 'viem/ens';
import { normalizeCertificateLabel } from '../../src/story/model';
import type { StoryJournal } from './journal';
import { StorySealNameConflict, type SealDriver, type SealTransaction, type StorySealFailure, type StorySealGateway, type StorySealJob } from './types';

export function validSealJob(job: StorySealJob, network: StorySealJob['network'], parent: string) {
  if (job.network !== network || job.parent !== parent || !job.fullName.endsWith(`.${parent}`)
    || !/^[A-Za-z0-9:_-]{1,128}$/.test(job.operationId) || !/^[A-Za-z0-9:_-]{8,128}$/.test(job.publicSeal)
    || (job.status !== 'pending' && job.status !== 'submitted') || (!!job.txHash && !isHash(job.txHash))) return false;
  const label = job.fullName.slice(0, -parent.length - 1);
  if (normalizeCertificateLabel(label) !== label) return false;
  try { return normalize(job.fullName) === job.fullName; }
  catch { return false; }
}

async function lookupSeal(driver: SealDriver, job: StorySealJob, blockNumber?: bigint) {
  try { return await driver.read(job, blockNumber); }
  catch (error) {
    if (!(error instanceof StorySealNameConflict)) throw error;
    return undefined;
  }
}

async function handleJob(job: StorySealJob, driver: SealDriver, gateway: StorySealGateway,
  journal: StoryJournal, budget: number, guard: () => void) {
  const { issuerKey } = driver;
  const fail = async (code: StorySealFailure) => {
    guard();
    journal.resolve(issuerKey, job.operationId);
    await gateway.failed(job.operationId, code);
  };
  const verify = async (hash?: Hex) => {
    guard();
    journal.resolve(issuerKey, job.operationId);
    await gateway.verified(job.operationId, hash);
  };

  let transaction = journal.read(issuerKey, job);
  if (transaction && job.txHash && transaction.hash !== job.txHash) {
    throw new Error('The save and journal disagree on the ENS transaction.');
  }
  const previousHash = transaction?.hash ?? job.txHash as Hex | undefined;
  if (previousHash) {
    const confirmation = await driver.receipt(previousHash);
    if (confirmation?.status === 'confirming') return;
    if (confirmation?.status === 'reverted') { await fail('transaction-reverted'); return; }
    if (confirmation) {
      const found = await lookupSeal(driver, job, confirmation.blockNumber);
      if (found === job.publicSeal) await verify(previousHash);
      else await fail(found === null ? 'resolver-conflict' : 'name-conflict');
      return;
    }
    if (!transaction) return;
    if (await driver.minedNonce() > transaction.nonce) {
      if (await driver.receipt(previousHash)) return;
      const block = await driver.confirmedBlock();
      if (await driver.minedNonce(block) <= transaction.nonce) return;
      const found = await lookupSeal(driver, job, block);
      if (found === job.publicSeal) await verify(previousHash);
      else await fail(found === null ? 'nonce-conflict' : 'name-conflict');
      return;
    }
  } else {
    const found = await lookupSeal(driver, job);
    if (found === job.publicSeal) { await verify(); return; }
    if (found !== null) { await fail('name-conflict'); return; }
    if (!journal.withinBudget(issuerKey, budget)) return;
    transaction = await driver.prepare(job);
    guard();
    journal.store(issuerKey, job, transaction);
  }
  if (transaction) await submit(job, transaction, driver, gateway, guard);
}

async function submit(job: StorySealJob, transaction: SealTransaction, driver: SealDriver, gateway: StorySealGateway, guard: () => void) {
  guard();
  if (job.status !== 'submitted' || job.txHash !== transaction.hash) await gateway.submitted(job.operationId, transaction.hash);
  guard();
  await driver.publish(transaction, job);
}

export async function issueStorySeal(jobs: readonly StorySealJob[], driver: SealDriver, gateway: StorySealGateway,
  journal: StoryJournal, hourlyBudget: number) {
  const lease = journal.acquire(driver.issuerKey);
  if (!lease) return false;
  const heartbeat = setInterval(lease.renew, 5_000);
  try {
    const pending = jobs.filter((job) => validSealJob(job, driver.network, driver.parent));
    const current = journal.current(driver.issuerKey);
    const job = current ? pending.find(({ operationId }) => operationId === current)
      : pending.find(({ status, txHash }) => status === 'submitted' || !!txHash) ?? pending[0];
    if (!job) return false;
    const guard = () => { if (!lease.renew()) throw new Error('The ENS issuer lease expired.'); };
    try {
      await handleJob(job, driver, gateway, journal, hourlyBudget, guard);
    } catch (error) {
      if (!(error instanceof StorySealNameConflict) || job.txHash || journal.current(driver.issuerKey)) throw error;
      guard();
      await gateway.failed(job.operationId, 'name-conflict');
    }
    return true;
  } finally {
    clearInterval(heartbeat);
    lease.release();
  }
}
