import { afterEach, expect, test, vi } from 'vitest';
import { defaultAppearance } from '../../src/character/appearance';
import { DbConnection, tables } from '../../src/module_bindings';
import { fixtureStoryCertificatePolicy } from '../../src/story/model';

const host = process.env.MUKAEB_DB_TEST_HOST ?? 'http://127.0.0.1:3000';
const database = process.env.MUKAEB_DB_TEST_DATABASE ?? 'mukaeb-world';
const expectedStoryMode = process.env.MUKAEB_DB_TEST_STORY_MODE;
const previewMode = process.env.MUKAEB_DB_TEST_SEAL_PREVIEW;
const connections = new Set<DbConnection>();

function connect(token?: string, includePreview = false) {
  return new Promise<{ conn: DbConnection; token: string; identity: string }>((resolve, reject) => {
    const conn = DbConnection.builder()
      .withUri(host)
      .withDatabaseName(database)
      .withToken(token)
      .withConfirmedReads(true)
      .onConnect((conn, identity, guestToken) => {
        const queries = [tables.myPlayer, tables.myStory, tables.myStorySlots, tables.storyCertificatePolicy, tables.storyIdentityJobs];
        conn.subscriptionBuilder()
          .onApplied(() => resolve({ conn, token: guestToken, identity: identity.toHexString() }))
          .onError(() => reject(new Error('The profile subscription failed.')))
          .subscribe(includePreview ? [...queries, tables.mySealPreviewCharacters, tables.sealPreviewEnabled] : queries);
      })
      .onConnectError((_context, error) => reject(error))
      .build();
    connections.add(conn);
  });
}

function appearances(conn: DbConnection) {
  return [...conn.db.myPlayer.iter()].map((row) => JSON.parse(row.appearanceJson));
}

function story(conn: DbConnection) {
  return conn.db.myStory.iter().next().value?.stage;
}

afterEach(() => {
  for (const conn of connections) conn.disconnect();
  connections.clear();
});

test('validates a private, idempotent profile across guest identities and reconnects', async () => {
  const first = await connect();
  const second = await connect();
  expect(first.identity).not.toBe(second.identity);
  expect(appearances(first.conn)).toEqual([]);
  expect(appearances(second.conn)).toEqual([]);
  expect(story(second.conn)).toBeUndefined();

  const traveler = { ...defaultAppearance, outfitId: 'traveler', paletteId: 'sage' };
  const saveFirst = (appearanceJson: string) => first.conn.reducers.saveAppearance({ appearanceJson });
  await saveFirst(JSON.stringify(traveler));
  await vi.waitFor(() => expect(appearances(first.conn)).toEqual([traveler]));
  expect(story(first.conn)).toBe('opening');
  await expect(first.conn.reducers.finishChildhood({})).rejects.toThrow(/checkpoint is unavailable/);
  await expect(second.conn.reducers.finishOpening({})).rejects.toThrow(/checkpoint is unavailable/);
  await first.conn.reducers.finishOpening({});
  await first.conn.reducers.finishOpening({});
  await vi.waitFor(() => expect(story(first.conn)).toBe('childhood'));

  const onUpdate = vi.fn();
  first.conn.db.myPlayer.onUpdate(onUpdate);
  await saveFirst(JSON.stringify(Object.fromEntries(Object.entries(traveler).reverse())));
  expect(onUpdate).not.toHaveBeenCalled();
  expect(appearances(first.conn)).toEqual([traveler]);
  expect(appearances(second.conn)).toEqual([]);
  expect(story(first.conn)).toBe('childhood');

  for (const invalid of [
    JSON.stringify({ ...traveler, version: 2 }),
    JSON.stringify({ ...traveler, eyeStyleId: 'missing' }),
    JSON.stringify({ ...traveler, owner: second.identity }),
    JSON.stringify({ ...traveler, markingId: undefined }),
    '{',
    ' '.repeat(1025),
  ]) {
    await expect(saveFirst(invalid)).rejects.toThrow(/Invalid version 1 Mukaeb appearance/);
  }
  expect(appearances(first.conn)).toEqual([traveler]);

  await second.conn.reducers.saveAppearance({ appearanceJson: JSON.stringify(defaultAppearance) });
  await vi.waitFor(() => expect(appearances(second.conn)).toEqual([defaultAppearance]));
  expect(appearances(first.conn)).toEqual([traveler]);
  expect(story(second.conn)).toBe('opening');

  const privateQuery = await fetch(`${host}/v1/database/${database}/sql`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${second.token}`, 'Content-Type': 'text/plain' },
    body: 'SELECT * FROM player_profiles',
  });
  expect(privateQuery.ok).toBe(false);
  const privateStoryQuery = await fetch(`${host}/v1/database/${database}/sql`, {
    method: 'POST', headers: { Authorization: `Bearer ${second.token}`, 'Content-Type': 'text/plain' },
    body: 'SELECT * FROM player_origins',
  });
  expect(privateStoryQuery.ok).toBe(false);

  first.conn.disconnect();
  connections.delete(first.conn);
  const reconnected = await connect(first.token);
  expect(reconnected.identity).toBe(first.identity);
  expect(appearances(reconnected.conn)).toEqual([traveler]);
  expect(story(reconnected.conn)).toBe('childhood');
  await reconnected.conn.reducers.finishChildhood({});
  await reconnected.conn.reducers.finishChildhood({});
  await reconnected.conn.reducers.finishOpening({});

  await reconnected.conn.reducers.saveAppearance({ appearanceJson: JSON.stringify(defaultAppearance) });
  await vi.waitFor(() => expect(appearances(reconnected.conn)).toEqual([defaultAppearance]));
  expect(story(reconnected.conn)).toBe('complete');
  expect(story(second.conn)).toBe('opening');
}, 15_000);

function slots(conn: DbConnection) {
  return [...conn.db.myStorySlots.iter()].sort((a, b) => a.slot - b.slot);
}

test('isolates story slots and blocks skipped checkpoints with the deployed signing policy', async () => {
  const first = await connect();
  const second = await connect();
  const defaultActor = JSON.stringify(defaultAppearance);
  const traveler = JSON.stringify({ ...defaultAppearance, outfitId: 'traveler' });
  expect(slots(first.conn)).toEqual([]);
  const policy = first.conn.db.storyCertificatePolicy.iter().next().value;
  if (expectedStoryMode) expect(policy?.network ?? 'disabled').toBe(expectedStoryMode);

  await expect(first.conn.reducers.saveStoryAppearance({ slot: 4, appearanceJson: defaultActor })).rejects.toThrow(/slot 1, 2, or 3/);
  await expect(first.conn.reducers.saveStoryAppearance({ slot: 2, appearanceJson: '{}' })).rejects.toThrow(/Invalid version 1/);
  await first.conn.reducers.saveStoryAppearance({ slot: 2, appearanceJson: defaultActor });
  await first.conn.reducers.saveStoryAppearance({ slot: 2, appearanceJson: defaultActor });
  await expect(first.conn.reducers.saveStoryAppearance({ slot: 2, appearanceJson: traveler })).rejects.toThrow(/already has/);
  await first.conn.reducers.saveStoryAppearance({ slot: 3, appearanceJson: traveler });
  await vi.waitFor(() => expect(slots(first.conn).map(({ slot }) => slot)).toEqual([2, 3]));
  expect(slots(second.conn)).toEqual([]);
  await expect(second.conn.reducers.advanceStorySlot({ slot: 2, targetStage: 'birth-certificate' })).rejects.toThrow(/unavailable/);
  await expect(first.conn.reducers.advanceStorySlot({ slot: 2, targetStage: 'years-later' })).rejects.toThrow(/checkpoint/);

  const label = `caravan-${crypto.randomUUID().slice(0, 8)}`;
  const { termsVersion, termsDigest } = fixtureStoryCertificatePolicy;
  const input = { slot: 2, displayName: 'Seela of the Court', label, termsVersion, termsDigest };
  await expect(first.conn.reducers.signStoryCertificate(input)).rejects.toThrow(/checkpoint|service is unavailable/);
  await first.conn.reducers.advanceStorySlot({ slot: 2, targetStage: 'birth-certificate' });
  if (!policy || policy.network !== 'fixture') {
    expect(policy?.network).not.toBe('mainnet');
    await expect(first.conn.reducers.signStoryCertificate(input)).rejects.toThrow(/terms have changed|service is unavailable/);
    await vi.waitFor(() => expect(slots(first.conn)[0]).toMatchObject({ stage: 'birth-certificate', certificate: undefined }));
    return;
  }
  expect(policy).toEqual(fixtureStoryCertificatePolicy);
  await expect(first.conn.reducers.signStoryCertificate({ ...input, termsDigest: 'stale' })).rejects.toThrow(/terms have changed/);
  await expect(first.conn.reducers.signStoryCertificate({ ...input, label: 'another.eth' })).rejects.toThrow(/ENS handle/);
  await first.conn.reducers.signStoryCertificate(input);
  await first.conn.reducers.signStoryCertificate({ ...input, label: label.toUpperCase() });
  await vi.waitFor(() => expect(slots(first.conn)[0]).toMatchObject({
    stage: 'years-later', certificate: { label, fullName: `${label}.${policy?.parent}`, status: 'simulated', network: 'fixture',
      documentVersion: 'mukaeb-birth-certificate-1', documentDigest: expect.stringMatching(/^0x[0-9a-f]{64}$/), termsVersion, termsDigest },
  }));
  expect(slots(first.conn)[1].stage).toBe('opening');
  const signed = slots(first.conn)[0];
  await expect(first.conn.reducers.signStoryCertificate({ ...input, label: 'new-player-name' })).rejects.toThrow(/already has a signed/);

  await second.conn.reducers.saveStoryAppearance({ slot: 2, appearanceJson: traveler });
  await second.conn.reducers.advanceStorySlot({ slot: 2, targetStage: 'birth-certificate' });
  await expect(second.conn.reducers.signStoryCertificate(input)).rejects.toThrow(/handle is in use/);
  expect([...second.conn.db.storyIdentityJobs.iter()]).toEqual([]);
  await expect(second.conn.reducers.confirmStoryIdentity({ operationId: signed.saveId, txHash: undefined })).rejects.toThrow(/authorized/);
  await expect(second.conn.reducers.markStoryIdentitySubmitted({ operationId: signed.saveId, txHash: 'fake' })).rejects.toThrow(/authorized/);
  await expect(second.conn.reducers.failStoryIdentity({ operationId: signed.saveId, code: 'name-conflict' })).rejects.toThrow(/authorized/);

  await first.conn.reducers.advanceStorySlot({ slot: 2, targetStage: 'prologue-ready' });
  const reconnected = await connect(first.token);
  expect(slots(reconnected.conn)[0]).toEqual({ ...signed, stage: 'prologue-ready' });
  await expect(reconnected.conn.reducers.advanceStorySlot({ slot: 2, targetStage: 'tutorial-complete' })).rejects.toThrow(/checkpoint/);
  await expect(reconnected.conn.reducers.advanceStorySlot({ slot: 2, targetStage: 'open-world' })).rejects.toThrow(/checkpoint/);
  await expect(second.conn.reducers.advanceStorySlot({ slot: 2, targetStage: 'sword-trained' })).rejects.toThrow(/checkpoint/);
  await reconnected.conn.reducers.advanceStorySlot({ slot: 2, targetStage: 'sword-trained' });
  await vi.waitFor(() => expect(slots(first.conn)[0]).toEqual({ ...signed, stage: 'sword-trained' }));
  await reconnected.conn.reducers.advanceStorySlot({ slot: 2, targetStage: 'tutorial-complete' });
  await reconnected.conn.reducers.advanceStorySlot({ slot: 2, targetStage: 'sword-trained' });
  await vi.waitFor(() => expect(slots(first.conn)[0]).toEqual({ ...signed, stage: 'tutorial-complete' }));
  for (const targetStage of ['open-world', 'open-world', 'tutorial-complete', 'sword-trained']) {
    await reconnected.conn.reducers.advanceStorySlot({ slot: 2, targetStage });
  }
  const finished = await connect(first.token);
  expect(slots(finished.conn)[0]).toEqual({ ...signed, stage: 'open-world' });
  expect(slots(finished.conn)[1].stage).toBe('opening');
  expect(slots(second.conn)[0]).toMatchObject({ stage: 'birth-certificate', certificate: undefined });
}, 15_000);

test('imports the legacy save once with its current story checkpoint', async () => {
  const { conn } = await connect();
  const appearanceJson = JSON.stringify(defaultAppearance);
  await conn.reducers.saveAppearance({ appearanceJson });
  await conn.reducers.finishOpening({});
  await conn.reducers.prepareStorySlots({});
  await vi.waitFor(() => expect(slots(conn)[0]).toMatchObject({ slot: 1, appearanceJson, stage: 'childhood' }));
  const migrated = slots(conn)[0];
  await conn.reducers.finishChildhood({});
  await conn.reducers.prepareStorySlots({});
  expect(slots(conn)).toEqual([migrated]);
  if (conn.db.storyCertificatePolicy.iter().next().value?.network !== 'fixture') {
    await expect(conn.reducers.advanceStorySlot({ slot: 1, targetStage: 'complete' })).rejects.toThrow(/birth certificate/);
    return;
  }
  const { termsVersion, termsDigest } = fixtureStoryCertificatePolicy;
  await conn.reducers.signStoryCertificate({ slot: 1, displayName: 'Older Traveler', label: `older-${crypto.randomUUID().slice(0, 8)}`, termsVersion, termsDigest });
  await vi.waitFor(() => expect(slots(conn)[0]).toMatchObject({ saveId: migrated.saveId, stage: 'childhood' }));
  await conn.reducers.advanceStorySlot({ slot: 1, targetStage: 'complete' });
  await vi.waitFor(() => expect(slots(conn)[0].stage).toBe('complete'));
}, 15_000);

test.runIf(!!previewMode)('signs private preview characters independently of story slots and validates retries', async () => {
  const first = await connect(undefined, true);
  const policy = first.conn.db.storyCertificatePolicy.iter().next().value;
  const enabled = first.conn.db.sealPreviewEnabled.iter().next().value?.enabled ?? false;
  expect(enabled).toBe(previewMode === 'write');
  const requestId = crypto.randomUUID();
  const input = { requestId, appearanceJson: JSON.stringify(defaultAppearance), displayName: 'Windscar Guide',
    label: `preview-${requestId.slice(0, 8)}`, termsVersion: policy?.termsVersion ?? '', termsDigest: policy?.termsDigest ?? '' };
  const create = first.conn.reducers.createSealPreviewCharacter;
  if (!enabled) {
    await expect(create(input)).rejects.toThrow(/Sepolia preview signing is unavailable/);
    expect([...first.conn.db.mySealPreviewCharacters.iter()]).toEqual([]);
    return;
  }
  expect(policy?.network).toBe('sepolia');
  await expect(create({ ...input, requestId: 'not-a-uuid' })).rejects.toThrow(/preview request is invalid/);
  await expect(create({ ...input, termsDigest: 'expired' })).rejects.toThrow(/terms have changed/);
  await expect(create({ ...input, appearanceJson: '{}' })).rejects.toThrow(/Invalid version 1/);
  await create(input);
  await create({ ...input, label: input.label.toUpperCase(), requestId: requestId.toUpperCase() });
  await expect(create({ ...input, displayName: 'Different Character' })).rejects.toThrow(/already belongs/);

  const second = await connect(undefined, true);
  await expect(second.conn.reducers.createSealPreviewCharacter(input)).rejects.toThrow(/ENS handle is in use/);
  await expect(second.conn.reducers.renameSealPreviewCharacter({ id: requestId, requestId: crypto.randomUUID(),
    label: 'replacement-guide', termsVersion: input.termsVersion, termsDigest: input.termsDigest })).rejects.toThrow(/character is unavailable/);
  const privateQuery = await fetch(`${host}/v1/database/${database}/sql`, {
    method: 'POST', headers: { Authorization: `Bearer ${second.token}`, 'Content-Type': 'text/plain' },
    body: 'SELECT * FROM seal_preview_characters',
  });
  expect(privateQuery.ok).toBe(false);
  expect([...second.conn.db.mySealPreviewCharacters.iter()]).toEqual([]);
  expect([...second.conn.db.storyIdentityJobs.iter()]).toEqual([]);

  for (let extra = 1; extra < 4; extra++) await create({ ...input, requestId: crypto.randomUUID(), label: `${input.label}-${extra}` });
  const resumed = await connect(first.token, true);
  expect([...resumed.conn.db.mySealPreviewCharacters.iter()]).toHaveLength(4);
  expect([...resumed.conn.db.mySealPreviewCharacters.iter()]).toContainEqual({ id: requestId, appearanceJson: input.appearanceJson,
    certificate: expect.objectContaining({ network: 'sepolia', status: 'pending', fullName: `${input.label}.${policy?.parent}` }) });
  expect(slots(resumed.conn)).toEqual([]);
  expect(story(resumed.conn)).toBeUndefined();

  const workerToken = process.env.MUKAEB_DB_TEST_SEAL_WORKER_TOKEN;
  if (!workerToken) return;
  const worker = await connect(workerToken);
  const job = [...worker.conn.db.storyIdentityJobs.iter()].find(({ fullName }) => fullName === `${input.label}.${policy?.parent}`);
  if (!job) throw new Error('The preview job is not visible to the test issuer.');
  const certificate = () => [...resumed.conn.db.mySealPreviewCharacters.iter()].find(({ id }) => id === requestId)?.certificate;
  const sealId = certificate()?.sealId;
  await worker.conn.reducers.failStoryIdentity({ operationId: job.operationId, code: 'name-conflict' });
  await vi.waitFor(() => expect(certificate()?.status).toBe('conflict'));
  const replacement = { id: requestId, requestId: crypto.randomUUID(), label: `${input.label}-new`,
    termsVersion: input.termsVersion, termsDigest: input.termsDigest };
  await resumed.conn.reducers.renameSealPreviewCharacter(replacement);
  await resumed.conn.reducers.renameSealPreviewCharacter(replacement);
  await resumed.conn.reducers.createSealPreviewCharacter(input);
  await vi.waitFor(() => expect(certificate()).toMatchObject({ status: 'pending', label: replacement.label, sealId }));
  expect([...resumed.conn.db.mySealPreviewCharacters.iter()]).toHaveLength(4);
}, 15_000);
