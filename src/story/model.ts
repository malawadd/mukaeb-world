import { sha256, stringToHex } from 'viem/utils';
import type { MukaebAppearance } from '../character/appearance';

export const storySlotIds = [1, 2, 3] as const;
export type StorySlotId = typeof storySlotIds[number];

export const storyManifest = {
  version: 2,
  steps: [
    { id: 'creation', chapter: 'origin', kind: 'creation', next: 'opening' },
    { id: 'opening', chapter: 'origin', kind: 'cinematic', next: 'birth-certificate' },
    { id: 'birth-certificate', chapter: 'origin', kind: 'certificate', next: 'years-later' },
    { id: 'years-later', chapter: 'origin', kind: 'cinematic', next: 'prologue-ready' },
    { id: 'prologue-ready', chapter: 'prologue', kind: 'tutorial', next: 'sword-trained' },
    { id: 'sword-trained', chapter: 'prologue', kind: 'tutorial', next: 'tutorial-complete' },
    { id: 'tutorial-complete', chapter: 'prologue', kind: 'market-tour', next: 'open-world' },
    { id: 'open-world', chapter: 'windscar', kind: 'free-roam', next: null },
  ],
} as const;
const legacyCheckpoints = ['childhood', 'complete'] as const;
type StoryStepId = typeof storyManifest.steps[number]['id'];
export type StoryCheckpoint = Exclude<StoryStepId, 'creation'> | typeof legacyCheckpoints[number];
export const storyCheckpoints = [
  ...storyManifest.steps.map(({ id }) => id).filter((id) => id !== 'creation'),
  ...legacyCheckpoints,
] as const;
export type StoryNetwork = 'fixture' | 'sepolia' | 'mainnet';
export type StoryCertificateStatus = 'pending' | 'submitted' | 'confirmed' | 'conflict' | 'failed' | 'simulated';
export type StoryCertificatePolicy = {
  network: StoryNetwork;
  parent: string;
  termsVersion: string;
  termsDigest: string;
  termsText: string;
};
export type StoryCertificateInput = Pick<StoryCertificatePolicy, 'termsVersion' | 'termsDigest'> & {
  displayName: string;
  label: string;
};
export type StorySigningMetadata = Pick<StoryCertificatePolicy, 'termsVersion' | 'termsDigest'> & {
  documentVersion: string;
  documentDigest: string;
};
export type StoryCertificate = StorySigningMetadata & {
  displayName: string;
  label: string;
  fullName: string;
  sealId: string;
  status: StoryCertificateStatus;
  network: StoryNetwork;
  parent: string;
  txHash?: string;
  error?: string;
  signedAt: string;
};
export type StorySlot = {
  slot: StorySlotId;
  saveId: string;
  appearance: MukaebAppearance;
  stage: StoryCheckpoint;
  certificate?: StoryCertificate;
};

export const fixtureStoryCertificatePolicy: StoryCertificatePolicy = {
  network: 'fixture',
  parent: 'mukaeb-preview.eth',
  termsVersion: 'preview-1',
  termsDigest: '0x4d9c97646e844e76cefb1c105c4692ae4f263e6ae5b1a9312631845f1a3f285e',
  termsText: 'This is a development preview with a simulated registry. Use a fictional character name.',
};

export function isStorySlotId(value: unknown): value is StorySlotId {
  return storySlotIds.some((slot) => slot === value);
}

export function isStoryCheckpoint(value: unknown): value is StoryCheckpoint {
  return storyCheckpoints.some((checkpoint) => checkpoint === value);
}

export function advanceSlotCheckpoint(current: StoryCheckpoint, target: StoryCheckpoint): StoryCheckpoint {
  if (current === target) return current;
  if ((current === 'tutorial-complete' || current === 'open-world') && target === 'sword-trained') return current;
  if (current === 'open-world' && target === 'tutorial-complete') return current;
  const step = storyManifest.steps.find(({ id }) => id === current);
  if ((step && step.kind !== 'certificate' && step.next === target) || (current === 'childhood' && target === 'complete')) return target;
  throw new Error('This story checkpoint is unavailable.');
}

export function checkpointRequiresCertificate(stage: StoryCheckpoint) {
  return stage === 'prologue-ready' || stage === 'sword-trained' || stage === 'tutorial-complete' || stage === 'open-world' || stage === 'complete';
}

export function checkpointAfterCertificate(current: StoryCheckpoint): StoryCheckpoint {
  const step = storyManifest.steps.find(({ id }) => id === current);
  return step?.kind === 'certificate' ? step.next : current;
}

export function normalizeCertificateName(value: string): string | null {
  if (value.length > 128) return null;
  const name = value.trim().normalize('NFC').replace(/ +/g, ' ');
  return [...name].length <= 40 && /^[\p{L}\p{N}][\p{L}\p{M}\p{N} '’\-]*$/u.test(name) ? name : null;
}

export function normalizeCertificateLabel(value: string): string | null {
  if (value.length > 64) return null;
  const label = value.trim().toLowerCase();
  return label.length >= 3 && label.length <= 24 && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(label) ? label : null;
}

export function certificateDetails(input: StoryCertificateInput, policy: StoryCertificatePolicy) {
  const displayName = normalizeCertificateName(input.displayName);
  if (!displayName) throw new Error('Enter a fictional character name of up to 40 characters.');
  const label = normalizeCertificateLabel(input.label);
  if (!label) throw new Error('Use 3 to 24 letters, numbers, and single hyphens for the ENS handle.');
  if (input.termsVersion !== policy.termsVersion || input.termsDigest !== policy.termsDigest) {
    throw new Error('The terms have changed. Review the current version to sign.');
  }
  return { displayName, label, fullName: `${label}.${policy.parent}`, network: policy.network, parent: policy.parent };
}

export function storySigningMetadata(details: Pick<StoryCertificate, 'displayName' | 'fullName'>, policy: StoryCertificatePolicy): StorySigningMetadata {
  const documentVersion = 'mukaeb-birth-certificate-1';
  const { termsVersion, termsDigest } = policy;
  const text = JSON.stringify([documentVersion, 'Birth Certificate', 'Caravan Court', details.displayName, details.fullName, termsVersion, termsDigest]);
  return { documentVersion, documentDigest: sha256(stringToHex(text)), termsVersion, termsDigest };
}

export function createFixtureStoryCertificate(input: StoryCertificateInput): StoryCertificate {
  const details = certificateDetails(input, fixtureStoryCertificatePolicy);
  return { ...details, ...storySigningMetadata(details, fixtureStoryCertificatePolicy), sealId: `fixture-${details.label}`,
    status: 'simulated', signedAt: new Date().toISOString() };
}
