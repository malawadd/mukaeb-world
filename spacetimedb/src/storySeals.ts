import { SenderError, t } from 'spacetimedb/server';
import { checkpointAfterCertificate } from '../../src/story/model';
import { enqueueStoryCertificate, sameCertificateSignature } from './storyCertificateRecords';
import spacetime, { type StoryReducerContext } from './storyDatabase';
import { isStoryWorker, storyDeployment } from './storyDeployment';
import { readOwnedSlot } from './storySlots';

const certificatePolicyType = t.object('StoryCertificateTermsRecord', {
  network: t.string(), parent: t.string(), termsVersion: t.string(), termsDigest: t.string(), termsText: t.string(),
});

export const storyCertificatePolicy = spacetime.view({ name: 'story_certificate_policy', public: true }, t.option(certificatePolicyType), (ctx) =>
  storyDeployment(ctx.env));

export const signStoryCertificate = spacetime.reducer({
  slot: t.u8(), displayName: t.string(), label: t.string(), termsVersion: t.string(), termsDigest: t.string(),
}, (ctx, input) => {
  const current = readOwnedSlot(ctx, input.slot);
  const existing = current.operationId ? ctx.db.storyIdentityOutbox.operationId.find(current.operationId) : undefined;
  if (existing && sameCertificateSignature(existing, input)) return;

  const policy = storyDeployment(ctx.env);
  if (!policy) throw new SenderError('The birth certificate service is unavailable. Your story is saved at this checkpoint.');
  if (existing && existing.status !== 'conflict') throw new SenderError('This slot already has a signed birth certificate.');
  if (!existing && current.stage !== 'birth-certificate' && current.stage !== 'childhood' && current.stage !== 'complete') {
    throw new SenderError('The birth certificate is unavailable at this checkpoint.');
  }
  const operationId = ctx.newUuidV4().toString();
  enqueueStoryCertificate(ctx, input, policy, current.key, operationId, existing?.sealId);
  ctx.db.storySlots.key.update({ ...current, operationId, stage: checkpointAfterCertificate(current.stage) });
});

const identityJobType = t.object('StoryIdentityJob', {
  operationId: t.string(), fullName: t.string(), parent: t.string(), network: t.string(), publicSeal: t.string(),
  status: t.string(), txHash: t.option(t.string()),
});

export const storyIdentityJobs = spacetime.view({ name: 'story_identity_jobs', public: true }, t.array(identityJobType), (ctx) => {
  if (!isStoryWorker(ctx.env, ctx.sender.toHexString())) return [];
  return ['pending', 'submitted'].flatMap((status) =>
    [...ctx.db.storyIdentityOutbox.status.filter(status)].map((job) => ({
      operationId: job.operationId, fullName: job.fullName, parent: job.parent, network: job.network,
      publicSeal: job.publicSeal, status: job.status, txHash: job.txHash,
    })));
});

function readWorkerJob(ctx: StoryReducerContext, operationId: string) {
  if (!isStoryWorker(ctx.env, ctx.sender.toHexString())) throw new SenderError('The story seal issuer is not authorized.');
  const job = operationId.length <= 40 ? ctx.db.storyIdentityOutbox.operationId.find(operationId) : undefined;
  if (!job) throw new SenderError('The seal job is unavailable.');
  return job;
}

function validateTransaction(existing?: string, incoming?: string) {
  if (incoming !== undefined && !/^0x[0-9a-f]{64}$/i.test(incoming)) throw new SenderError('Invalid seal transaction hash.');
  const hash = incoming?.toLowerCase();
  if (existing && hash && existing !== hash) throw new SenderError('The seal job has a different transaction hash.');
  return hash ?? existing;
}

export const markStoryIdentitySubmitted = spacetime.reducer({ operationId: t.string(), txHash: t.string() }, (ctx, input) => {
  const job = readWorkerJob(ctx, input.operationId);
  const txHash = validateTransaction(job.txHash, input.txHash);
  if (job.status === 'submitted' || job.status === 'confirmed') return;
  if (job.status !== 'pending') throw new SenderError('The seal job has already finished.');
  ctx.db.storyIdentityOutbox.operationId.update({ ...job, status: 'submitted', txHash });
});

export const confirmStoryIdentity = spacetime.reducer({ operationId: t.string(), txHash: t.option(t.string()) }, (ctx, input) => {
  const job = readWorkerJob(ctx, input.operationId);
  const txHash = validateTransaction(job.txHash, input.txHash);
  if (job.status === 'confirmed' || job.status === 'simulated') return;
  if (job.status !== 'pending' && job.status !== 'submitted') throw new SenderError('The seal job has already finished.');
  const status = job.network === 'fixture' ? 'simulated' : 'confirmed';
  ctx.db.storyIdentityOutbox.operationId.update({ ...job, status, txHash });
  if (status === 'confirmed') ctx.db.verifiedStorySeals.insert({ nameKey: job.nameKey, fullName: job.fullName,
    network: job.network, publicSeal: job.publicSeal });
});

const failureCodes = ['name-conflict', 'transaction-reverted', 'nonce-conflict', 'resolver-conflict'];

export const failStoryIdentity = spacetime.reducer({ operationId: t.string(), code: t.string() }, (ctx, { operationId, code }) => {
  const job = readWorkerJob(ctx, operationId);
  if (!failureCodes.includes(code)) throw new SenderError('Invalid seal issuance failure.');
  const status = code === 'name-conflict' ? 'conflict' : 'failed';
  if (job.status === status && job.error === code) return;
  if (job.status !== 'pending' && job.status !== 'submitted') throw new SenderError('The seal job has already finished.');
  ctx.db.storyIdentityOutbox.operationId.update({ ...job, status, error: code });
});
