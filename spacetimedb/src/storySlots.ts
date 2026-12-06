import { SenderError, t } from 'spacetimedb/server';
import { advanceSlotCheckpoint, checkpointRequiresCertificate, isStoryCheckpoint, isStorySlotId, storySlotIds } from '../../src/story/model';
import { appearanceFromJson } from './savedAppearance';
import { certificateReceipt, storyCertificateRecord } from './storyCertificateRecords';
import spacetime, { type StoryReducerContext } from './storyDatabase';

export function storySlotKey(owner: string, slot: number) {
  return `${owner}:${slot}`;
}

function importLegacy(ctx: StoryReducerContext) {
  const key = storySlotKey(ctx.sender.toHexString(), 1);
  if (ctx.db.storySlots.key.find(key)) return;
  const previous = ctx.db.playerProfiles.identity.find(ctx.sender);
  if (!previous) return;
  const stage = ctx.db.playerOrigins.identity.find(ctx.sender)?.stage;
  ctx.db.storySlots.insert({ key, slot: 1, saveId: ctx.newUuidV4().toString(), appearanceJson: previous.appearanceJson,
    stage: stage === 'opening' || stage === 'childhood' ? stage : 'complete', operationId: undefined });
}

export const prepareStorySlots = spacetime.reducer((ctx) => { importLegacy(ctx); });

export const saveStoryAppearance = spacetime.reducer({ slot: t.u8(), appearanceJson: t.string() }, (ctx, { slot, appearanceJson }) => {
  if (!isStorySlotId(slot)) throw new SenderError('Choose story slot 1, 2, or 3.');
  const appearance = appearanceFromJson(appearanceJson);
  importLegacy(ctx);
  const key = storySlotKey(ctx.sender.toHexString(), slot);
  const current = ctx.db.storySlots.key.find(key);
  if (current) {
    if (current.appearanceJson !== appearance) throw new SenderError('This story slot already has a saved character.');
    return;
  }
  ctx.db.storySlots.insert({ key, slot, saveId: ctx.newUuidV4().toString(), appearanceJson: appearance,
    stage: 'opening', operationId: undefined });
});

export function readOwnedSlot(ctx: StoryReducerContext, slot: number) {
  if (!isStorySlotId(slot)) throw new SenderError('Choose story slot 1, 2, or 3.');
  const current = ctx.db.storySlots.key.find(storySlotKey(ctx.sender.toHexString(), slot));
  if (!current || !isStoryCheckpoint(current.stage)) throw new SenderError('This story slot is unavailable.');
  return { ...current, stage: current.stage };
}

export const advanceStorySlot = spacetime.reducer({ slot: t.u8(), targetStage: t.string() }, (ctx, { slot, targetStage }) => {
  const current = readOwnedSlot(ctx, slot);
  if (!isStoryCheckpoint(targetStage)) throw new SenderError('This story checkpoint is unavailable.');
  let stage;
  try { stage = advanceSlotCheckpoint(current.stage, targetStage); }
  catch { throw new SenderError('This story checkpoint is unavailable.'); }
  if (stage !== current.stage && checkpointRequiresCertificate(stage) && !current.operationId) {
    throw new SenderError('Sign the birth certificate before completing this chapter.');
  }
  if (stage !== current.stage) ctx.db.storySlots.key.update({ ...current, stage });
});

const storySlot = t.object('StorySaveSlot', {
  slot: t.u8(), saveId: t.string(), stage: t.string(), appearanceJson: t.string(), certificate: t.option(storyCertificateRecord),
});

export const myStorySlots = spacetime.view({ name: 'my_story_slots', public: true }, t.array(storySlot), (ctx) => {
  const owner = ctx.sender.toHexString();
  return storySlotIds.flatMap((slot) => {
    const row = ctx.db.storySlots.key.find(storySlotKey(owner, slot));
    if (!row) return [];
    const job = row.operationId ? ctx.db.storyIdentityOutbox.operationId.find(row.operationId) : undefined;
    return [{ slot, saveId: row.saveId, stage: row.stage, appearanceJson: row.appearanceJson,
      certificate: job ? certificateReceipt(job) : undefined }];
  });
});
