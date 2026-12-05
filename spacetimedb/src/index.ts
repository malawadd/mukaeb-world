import { SenderError, t } from 'spacetimedb/server';
import { advanceStory, isStoryStage, type StoryMilestone } from '../../src/profiles/storyProgress';
import { appearanceFromJson } from './savedAppearance';
import spacetimedb, { playerProfiles } from './storyDatabase';

export default spacetimedb;
export { createSealPreviewCharacter, mySealPreviewCharacters, renameSealPreviewCharacter, sealPreviewEnabled } from './sealPreview';
export { advanceStorySlot, myStorySlots, prepareStorySlots, saveStoryAppearance } from './storySlots';
export { confirmStoryIdentity, failStoryIdentity, markStoryIdentitySubmitted, signStoryCertificate,
  storyCertificatePolicy, storyIdentityJobs } from './storySeals';

export const myPlayer = spacetimedb.view(
  { name: 'my_player', public: true },
  t.option(playerProfiles.rowType),
  (ctx) => ctx.db.playerProfiles.identity.find(ctx.sender) ?? undefined,
);

const storyProfile = t.object('StoryProfile', { appearanceJson: t.string(), stage: t.string() });

export const myStory = spacetimedb.view(
  { name: 'my_story', public: true },
  t.option(storyProfile),
  (ctx) => {
    const profile = ctx.db.playerProfiles.identity.find(ctx.sender);
    if (!profile) return undefined;
    const origin = ctx.db.playerOrigins.identity.find(ctx.sender);
    return { appearanceJson: profile.appearanceJson, stage: origin?.stage ?? 'legacy' };
  },
);

export const saveAppearance = spacetimedb.reducer(
  { appearanceJson: t.string() },
  (ctx, args) => {
    const appearanceJson = appearanceFromJson(args.appearanceJson);
    const current = ctx.db.playerProfiles.identity.find(ctx.sender);
    const row = { identity: ctx.sender, appearanceJson };
    if (!current) {
      ctx.db.playerProfiles.insert(row);
      ctx.db.playerOrigins.insert({ identity: ctx.sender, stage: 'opening' });
    }
    else if (current.appearanceJson !== appearanceJson) ctx.db.playerProfiles.identity.update(row);
  },
);

function reachMilestone(ctx: Parameters<Parameters<typeof spacetimedb.reducer>[1]>[0], milestone: StoryMilestone) {
  const origin = ctx.db.playerOrigins.identity.find(ctx.sender);
  if (!origin || !isStoryStage(origin.stage)) throw new SenderError('This story checkpoint is unavailable.');
  let stage;
  try {
    stage = advanceStory(origin.stage, milestone);
  } catch {
    throw new SenderError('This story checkpoint is unavailable.');
  }
  if (stage !== origin.stage) ctx.db.playerOrigins.identity.update({ ...origin, stage });
}

export const finishOpening = spacetimedb.reducer((ctx) => reachMilestone(ctx, 'childhood'));
export const finishChildhood = spacetimedb.reducer((ctx) => reachMilestone(ctx, 'complete'));
