import { SenderError, t } from 'spacetimedb/server';
import { sha256, stringToHex } from 'viem/utils';
import { appearanceFromJson } from './savedAppearance';
import { certificateReceipt, enqueueStoryCertificate, sameCertificateSignature, storyCertificateRecord } from './storyCertificateRecords';
import spacetime, { type StoryReducerContext } from './storyDatabase';
import { sealPreviewPolicy } from './storyDeployment';

function previewId(value: string) {
  if (value.length !== 36 || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)) {
    throw new SenderError('This preview request is invalid.');
  }
  return value.toLowerCase();
}

function requirePreviewPolicy(ctx: StoryReducerContext) {
  const policy = sealPreviewPolicy(ctx.env);
  if (!policy) throw new SenderError('Sepolia preview signing is unavailable on this server.');
  return policy;
}

function previewOperationId(owner: string, action: 'create' | 'rename', requestId: string) {
  const digest = sha256(stringToHex(`${owner}:${action}:${requestId}`));
  return `preview-${digest.slice(2, 34)}`;
}

const capability = t.object('SealPreviewCapability', { enabled: t.bool() });
export const sealPreviewEnabled = spacetime.view({ name: 'seal_preview_enabled', public: true }, t.option(capability), (ctx) =>
  sealPreviewPolicy(ctx.env) ? { enabled: true } : undefined);

const previewCharacter = t.object('SealPreviewCharacterRecord', {
  id: t.string(), appearanceJson: t.string(), certificate: storyCertificateRecord,
});
export const mySealPreviewCharacters = spacetime.view({ name: 'my_seal_preview_characters', public: true }, t.array(previewCharacter), (ctx) =>
  [...ctx.db.sealPreviewCharacters.owner.filter(ctx.sender)].flatMap(({ id, appearanceJson, operationId }) => {
    const job = ctx.db.storyIdentityOutbox.operationId.find(operationId);
    return job ? [{ id, appearanceJson, certificate: certificateReceipt(job) }] : [];
  }));

export const createSealPreviewCharacter = spacetime.reducer({
  requestId: t.string(), appearanceJson: t.string(), displayName: t.string(), label: t.string(),
  termsVersion: t.string(), termsDigest: t.string(),
}, (ctx, input) => {
  const policy = requirePreviewPolicy(ctx);
  const id = previewId(input.requestId);
  const appearanceJson = appearanceFromJson(input.appearanceJson);
  const owner = ctx.sender.toHexString();
  const key = `preview:${owner}:${id}`;
  const operationId = previewOperationId(owner, 'create', id);
  const existing = ctx.db.sealPreviewCharacters.key.find(key);
  if (existing) {
    const original = ctx.db.storyIdentityOutbox.operationId.find(operationId);
    if (original && sameCertificateSignature(original, input) && existing.appearanceJson === appearanceJson) return;
    throw new SenderError('This preview request already belongs to another signature.');
  }

  enqueueStoryCertificate(ctx, input, policy, key, operationId);
  ctx.db.sealPreviewCharacters.insert({ key, owner: ctx.sender, id, appearanceJson, operationId });
});

export const renameSealPreviewCharacter = spacetime.reducer({
  id: t.string(), requestId: t.string(), label: t.string(), termsVersion: t.string(), termsDigest: t.string(),
}, (ctx, input) => {
  const policy = requirePreviewPolicy(ctx);
  const owner = ctx.sender.toHexString();
  const key = `preview:${owner}:${previewId(input.id)}`;
  const character = ctx.db.sealPreviewCharacters.key.find(key);
  if (!character) throw new SenderError('This preview character is unavailable.');
  const current = ctx.db.storyIdentityOutbox.operationId.find(character.operationId);
  if (!current) throw new SenderError('This preview certificate is unavailable.');

  const operationId = previewOperationId(owner, 'rename', previewId(input.requestId));
  const signature = { ...input, displayName: current.displayName };
  const existing = ctx.db.storyIdentityOutbox.operationId.find(operationId);
  if (existing) {
    if (existing.slotKey === key && sameCertificateSignature(existing, signature)) return;
    throw new SenderError('This preview request already belongs to another signature.');
  }
  if (current.status !== 'conflict') throw new SenderError('A confirmed or pending preview certificate keeps its ENS handle.');

  enqueueStoryCertificate(ctx, signature, policy, key, operationId, current.sealId);
  ctx.db.sealPreviewCharacters.key.update({ ...character, operationId });
});
