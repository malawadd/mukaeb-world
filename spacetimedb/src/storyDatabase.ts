import { schema, table, t } from 'spacetimedb/server';
import { storyEnvironment } from './storyDeployment';

export const playerProfiles = table({ public: false }, {
  identity: t.identity().primaryKey(),
  appearanceJson: t.string(),
});

const playerOrigins = table({ public: false }, {
  identity: t.identity().primaryKey(),
  stage: t.string(),
});

const storySlots = table({ public: false }, {
  key: t.string().primaryKey(),
  slot: t.u8(),
  saveId: t.string(),
  appearanceJson: t.string(),
  stage: t.string(),
  operationId: t.option(t.string()),
});

const sealPreviewCharacters = table({ public: false }, {
  key: t.string().primaryKey(),
  owner: t.identity().index(),
  id: t.string(),
  appearanceJson: t.string(),
  operationId: t.string(),
});

const storyIdentityOutbox = table({ public: false }, {
  operationId: t.string().primaryKey(),
  slotKey: t.string(),
  nameKey: t.string().unique(),
  displayName: t.string(),
  label: t.string(),
  fullName: t.string(),
  sealId: t.string(),
  publicSeal: t.string(),
  network: t.string(),
  parent: t.string(),
  termsVersion: t.string(),
  termsDigest: t.string(),
  documentVersion: t.string(),
  documentDigest: t.string(),
  signedAt: t.string(),
  status: t.string().index(),
  txHash: t.option(t.string()),
  error: t.option(t.string()),
});

const verifiedStorySeals = table({ public: true }, {
  nameKey: t.string().primaryKey(),
  fullName: t.string(),
  network: t.string(),
  publicSeal: t.string(),
});

const spacetime = schema({ playerProfiles, playerOrigins, storySlots, sealPreviewCharacters, storyIdentityOutbox, verifiedStorySeals },
  { env: storyEnvironment });
export type StoryReducerContext = Parameters<Parameters<typeof spacetime.reducer>[1]>[0];
export default spacetime;
