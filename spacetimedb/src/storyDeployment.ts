import { t, type Environment } from 'spacetimedb/server';
import { sha256, stringToHex } from 'viem/utils';
import { fixtureStoryCertificatePolicy, type StoryCertificatePolicy } from '../../src/story/model';

export const storyEnvironment = {
  MUKAEB_STORY_DB_MODE: t.option(t.enum('StoryDeploymentMode', { fixture: t.unit(), sepolia: t.unit() })),
  MUKAEB_STORY_DB_PARENT: t.option(t.string()),
  MUKAEB_STORY_DB_WORKER_IDENTITY: t.option(t.string()),
  MUKAEB_STORY_DB_TERMS_VERSION: t.option(t.string()),
  MUKAEB_STORY_DB_TERMS_TEXT: t.option(t.string()),
  MUKAEB_STORY_DB_SEAL_PREVIEW: t.option(t.string()),
};

type StoryEnvironment = Environment<typeof storyEnvironment>;

function normalizeIdentity(identity?: string) {
  const hex = identity?.replace(/^0x/i, '').toLowerCase();
  return hex && /^[0-9a-f]{64}$/.test(hex) && !/^0+$/.test(hex) ? hex : undefined;
}

export function storyDeployment(env: StoryEnvironment): StoryCertificatePolicy | undefined {
  if (env.MUKAEB_STORY_DB_MODE === 'fixture') return fixtureStoryCertificatePolicy;
  if (env.MUKAEB_STORY_DB_MODE !== 'sepolia' || !normalizeIdentity(env.MUKAEB_STORY_DB_WORKER_IDENTITY)) return;
  const parent = env.MUKAEB_STORY_DB_PARENT?.trim().toLowerCase();
  const termsVersion = env.MUKAEB_STORY_DB_TERMS_VERSION?.trim();
  const termsText = env.MUKAEB_STORY_DB_TERMS_TEXT?.trim();
  if (!parent || parent.length > 253 || !/^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z0-9]+(?:-[a-z0-9]+)*)*\.eth$/.test(parent)
      || !termsVersion || termsVersion.length > 80 || !termsText) return;
  return { network: 'sepolia', parent, termsVersion, termsText, termsDigest: sha256(stringToHex(termsText)) };
}

export function isStoryWorker(env: StoryEnvironment, sender: string) {
  const workerIdentity = normalizeIdentity(env.MUKAEB_STORY_DB_WORKER_IDENTITY);
  return env.MUKAEB_STORY_DB_MODE === 'sepolia' && workerIdentity !== undefined && workerIdentity === normalizeIdentity(sender);
}

export function sealPreviewPolicy(env: StoryEnvironment) {
  if (env.MUKAEB_STORY_DB_SEAL_PREVIEW !== '1') return;
  const policy = storyDeployment(env);
  if (policy?.network === 'sepolia') return policy;
}
