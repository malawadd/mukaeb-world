import type { StoryCertificate } from './model';

export type IdentityKind = 'player' | 'npc' | 'agent';
export type SealClaim = Pick<StoryCertificate, 'sealId' | 'fullName'>;
export type CharacterIdentity = {
  id: string; kind: IdentityKind; displayName: string;
  seal: SealClaim & { status: StoryCertificate['status']; source: 'ens' | 'fixture' };
};

export function resolveSealIdentity(directory: readonly CharacterIdentity[], claim: SealClaim) {
  return directory.find(({ seal }) => seal.fullName === claim.fullName && seal.sealId === claim.sealId);
}

export function verifySealPresentation(directory: readonly CharacterIdentity[], expectedId: string, claim: SealClaim) {
  const subject = resolveSealIdentity(directory, claim);
  if (!subject || subject.id !== expectedId) return 'mismatch' as const;
  const { status, source } = subject.seal;
  if (status === 'failed' || status === 'conflict') return 'unavailable' as const;
  if (status !== 'confirmed' && status !== 'simulated') return 'pending' as const;
  if (source === 'fixture') return 'simulated' as const;
  return status === 'confirmed' ? 'verified' as const : 'unavailable' as const;
}
