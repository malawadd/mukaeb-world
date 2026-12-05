import { mkdtempSync, readFileSync, readdirSync, rmSync, rmdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { workerConfig } from './config';
import { issueStorySeal, validSealJob } from './issuer';
import { openStoryJournal } from './journal';
import { StorySealNameConflict, type SealDriver, type SealTransaction, type StorySealJob } from './types';

const key = Buffer.alloc(32, 19);
const transaction: SealTransaction = { hash: `0x${'a1'.repeat(32)}`, serialized: `0x${'fe'.repeat(150)}`, nonce: 3 };
const job: StorySealJob = { operationId: 'issue-one', fullName: 'mukaeb-one.story-test.eth', parent: 'story-test.eth',
  network: 'sepolia', publicSeal: 'seal-one', status: 'pending' };

function testDriver() {
  return {
    network: 'sepolia', parent: job.parent, issuerKey: '11155111:issuer',
    read: vi.fn<SealDriver['read']>().mockResolvedValue(null), prepare: vi.fn<SealDriver['prepare']>().mockResolvedValue(transaction),
    publish: vi.fn<SealDriver['publish']>().mockResolvedValue(undefined), receipt: vi.fn<SealDriver['receipt']>().mockResolvedValue(null),
    confirmedBlock: vi.fn<SealDriver['confirmedBlock']>().mockResolvedValue(40n),
    minedNonce: vi.fn<SealDriver['minedNonce']>().mockResolvedValue(3),
  } satisfies SealDriver;
}

const journals: ReturnType<typeof openStoryJournal>[] = [];
const open = (path = ':memory:') => {
  const journal = openStoryJournal(path, key);
  journals.push(journal);
  return journal;
};
function gateway() {
  return { submitted: vi.fn().mockResolvedValue(undefined), verified: vi.fn().mockResolvedValue(undefined), failed: vi.fn().mockResolvedValue(undefined) };
}
afterEach(() => { while (journals.length) journals.pop()?.close(); });

describe('story seal issuer', () => {
  it('replays the exact signed envelope across an abandoned send and verifies ENS readback at the receipt block', async () => {
    const path = mkdtempSync(join(tmpdir(), 'mukaeb-seal-'));
    const file = join(path, 'journal.sqlite');
    const driver = testDriver();
    const db = gateway();
    try {
      let journal = openStoryJournal(file, key);
      driver.publish.mockRejectedValueOnce(new Error('Lost RPC response'));
      await expect(issueStorySeal([job], driver, db, journal, 12)).rejects.toThrow('Lost RPC response');
      expect(db.submitted).toHaveBeenCalledExactlyOnceWith(job.operationId, transaction.hash);
      expect(journal.current(driver.issuerKey)).toBe(job.operationId);
      journal.close();
      expect(readFileSync(file).includes(transaction.serialized)).toBe(false);

      journal = open(file);
      const submitted = { ...job, status: 'submitted' as const, txHash: transaction.hash };
      await issueStorySeal([submitted], driver, db, journal, 12);
      expect(driver.prepare).toHaveBeenCalledTimes(1);
      expect(driver.publish.mock.calls).toEqual([[transaction, job], [transaction, submitted]]);
      expect(db.submitted).toHaveBeenCalledTimes(1);
      expect(db.verified).not.toHaveBeenCalled();

      driver.receipt.mockResolvedValue({ status: 'success', blockNumber: 39n });
      driver.read.mockResolvedValue(job.publicSeal);
      await issueStorySeal([submitted], driver, db, journal, 12);
      expect(driver.read).toHaveBeenLastCalledWith(submitted, 39n);
      expect(db.verified).toHaveBeenCalledExactlyOnceWith(job.operationId, transaction.hash);
      expect(journal.current(driver.issuerKey)).toBeUndefined();
    } finally {
      journals.pop()?.close();
      for (const name of readdirSync(path)) rmSync(join(path, name), { force: true });
      rmdirSync(path);
    }
  });

  it('leaves existing foreign seals intact and recognizes a seal already issued for this operation', async () => {
    const driver = testDriver();
    const journal = open();
    const db = gateway();
    driver.read.mockResolvedValueOnce('foreign-seal').mockResolvedValueOnce(job.publicSeal);
    await issueStorySeal([job], driver, db, journal, 12);
    expect(db.failed).toHaveBeenCalledExactlyOnceWith(job.operationId, 'name-conflict');
    await issueStorySeal([job], driver, db, journal, 12);
    expect(db.verified).toHaveBeenCalledExactlyOnceWith(job.operationId, undefined);
    expect(driver.prepare).not.toHaveBeenCalled();
  });

  it('does not pipeline a later nonce or exceed the hourly write budget', async () => {
    const driver = testDriver();
    const journal = open();
    const db = gateway();
    await issueStorySeal([job], driver, db, journal, 1);
    const second = { ...job, operationId: 'issue-two', fullName: 'mukaeb-two.story-test.eth', publicSeal: 'seal-two' };
    expect(await issueStorySeal([second], driver, db, journal, 1)).toBe(false);
    driver.receipt.mockResolvedValue({ status: 'reverted', blockNumber: 42n });
    await issueStorySeal([job], driver, db, journal, 1);
    expect(db.failed).toHaveBeenCalledExactlyOnceWith(job.operationId, 'transaction-reverted');
    await issueStorySeal([second], driver, db, journal, 1);
    expect(driver.prepare).toHaveBeenCalledTimes(1);
  });

  it('waits for receipt confirmations without assuming a consumed nonce is a conflict', async () => {
    const driver = testDriver();
    const journal = open();
    const db = gateway();
    await issueStorySeal([job], driver, db, journal, 12);
    driver.receipt.mockResolvedValue({ status: 'confirming', blockNumber: 42n });
    driver.minedNonce.mockResolvedValue(4);
    await issueStorySeal([job], driver, db, journal, 12);
    expect(db.failed).not.toHaveBeenCalled();
    expect(db.verified).not.toHaveBeenCalled();
    expect(driver.publish).toHaveBeenCalledTimes(1);
  });

  it('reconciles a consumed nonce and missing receipt using the exact confirmed seal', async () => {
    const driver = testDriver();
    const db = gateway();
    const journal = open();
    await issueStorySeal([job], driver, db, journal, 12);
    driver.minedNonce.mockResolvedValueOnce(4).mockResolvedValueOnce(3);
    await issueStorySeal([job], driver, db, journal, 12);
    expect(db.verified).not.toHaveBeenCalled();

    driver.minedNonce.mockResolvedValue(4);
    driver.read.mockResolvedValue(job.publicSeal);
    await issueStorySeal([job], driver, db, journal, 12);
    expect(driver.read).toHaveBeenLastCalledWith(job, 40n);
    expect(db.verified).toHaveBeenCalledExactlyOnceWith(job.operationId, transaction.hash);
    expect(driver.publish).toHaveBeenCalledTimes(1);
  });

  it('leaves a conflicting confirmed name eligible for a replacement handle', async () => {
    const driver = testDriver();
    const db = gateway();
    const journal = open();
    await issueStorySeal([job], driver, db, journal, 12);
    driver.receipt.mockResolvedValue({ status: 'success', blockNumber: 42n });
    driver.read.mockRejectedValue(new StorySealNameConflict());
    await issueStorySeal([job], driver, db, journal, 12);
    expect(db.failed).toHaveBeenCalledExactlyOnceWith(job.operationId, 'name-conflict');
  });

  it('waits for a journaled hash when the server reports submission and the envelope is missing', async () => {
    const driver = testDriver();
    const journal = open();
    const db = gateway();
    await issueStorySeal([{ ...job, status: 'submitted', txHash: transaction.hash }], driver, db, journal, 12);
    expect(driver.receipt).toHaveBeenCalledExactlyOnceWith(transaction.hash);
    expect(driver.prepare).not.toHaveBeenCalled();
    expect(driver.publish).not.toHaveBeenCalled();
  });

  it('uses one journal lease per issuer and rejects foreign parent names and invalid labels', async () => {
    const driver = testDriver();
    const journal = open();
    const lease = journal.acquire(driver.issuerKey);
    expect(lease).toBeDefined();
    expect(await issueStorySeal([job], driver, gateway(), journal, 12)).toBe(false);
    expect(driver.prepare).not.toHaveBeenCalled();
    lease?.release();
    expect(validSealJob({ ...job, fullName: 'hero.branch.story-test.eth' }, driver.network, driver.parent)).toBe(false);
    expect(validSealJob({ ...job, fullName: 'hero.story-test.eth', parent: 'other.eth' }, driver.network, driver.parent)).toBe(false);
    expect(validSealJob({ ...job, fullName: 'Hero.story-test.eth' }, driver.network, driver.parent)).toBe(false);
    expect(validSealJob(job, driver.network, driver.parent)).toBe(true);
  });

  it('rejects every worker network except explicit Sepolia', () => {
    expect(() => workerConfig({})).toThrow('requires STORY_ENS_NETWORK=sepolia');
    expect(() => workerConfig({ STORY_ENS_NETWORK: 'fixture' })).toThrow('requires STORY_ENS_NETWORK=sepolia');
    expect(() => workerConfig({ STORY_ENS_NETWORK: 'mainnet' })).toThrow('requires STORY_ENS_NETWORK=sepolia');
  });
});
