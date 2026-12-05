import { SenderError, t } from 'spacetimedb/server';
import {
  certificateDetails, normalizeCertificateLabel, normalizeCertificateName, storySigningMetadata,
  type StoryCertificateInput, type StoryCertificatePolicy,
} from '../../src/story/model';
import type { StoryReducerContext } from './storyDatabase';

export const storyCertificateRecord = t.object('StoryCertificateRecord', {
  displayName: t.string(), label: t.string(), fullName: t.string(), sealId: t.string(),
  status: t.string(), network: t.string(), parent: t.string(),
  txHash: t.option(t.string()), error: t.option(t.string()), signedAt: t.string(),
  documentVersion: t.string(), documentDigest: t.string(), termsVersion: t.string(), termsDigest: t.string(),
});

type CertificateJob = NonNullable<ReturnType<StoryReducerContext['db']['storyIdentityOutbox']['operationId']['find']>>;

export function certificateReceipt(job: CertificateJob) {
  const { displayName, label, fullName, sealId, network, parent, status, txHash, error, signedAt,
    documentVersion, documentDigest, termsVersion, termsDigest } = job;
  return { displayName, label, fullName, sealId, network, parent, status, txHash, error, signedAt,
    documentVersion, documentDigest, termsVersion, termsDigest };
}

export function sameCertificateSignature(job: CertificateJob, input: StoryCertificateInput) {
  return job.displayName === normalizeCertificateName(input.displayName)
    && job.label === normalizeCertificateLabel(input.label) && job.termsVersion === input.termsVersion
    && job.termsDigest === input.termsDigest;
}

export function enqueueStoryCertificate(ctx: StoryReducerContext, input: StoryCertificateInput, policy: StoryCertificatePolicy,
  slotKey: string, operationId: string, sealId = ctx.newUuidV4().toString()) {
  let details;
  try { details = certificateDetails(input, policy); }
  catch (error) { throw new SenderError(error instanceof Error ? error.message : 'Could not sign the birth certificate.'); }

  const nameKey = `${details.network}:${details.fullName}`;
  if (ctx.db.storyIdentityOutbox.nameKey.find(nameKey)) throw new SenderError('That ENS handle is in use. Choose a different one.');
  ctx.db.storyIdentityOutbox.insert({
    ...details, ...storySigningMetadata(details, policy), operationId, nameKey, slotKey, sealId, publicSeal: `mukaeb:seal:v1:${sealId}`,
    signedAt: ctx.timestamp.toDate().toISOString(), status: details.network === 'fixture' ? 'simulated' : 'pending',
    txHash: undefined, error: undefined,
  });
}
