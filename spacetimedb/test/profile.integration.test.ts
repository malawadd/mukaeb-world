import { afterEach, expect, test, vi } from 'vitest';
import { defaultAppearance } from '../../src/character/appearance';
import { DbConnection, tables } from '../../src/module_bindings';

const host = process.env.MUKAEB_DB_TEST_HOST ?? 'http://127.0.0.1:3000';
const database = 'mukaeb-world';
const connections = new Set<DbConnection>();

function connect(token?: string) {
  return new Promise<{ conn: DbConnection; token: string; identity: string }>((resolve, reject) => {
    const conn = DbConnection.builder()
      .withUri(host)
      .withDatabaseName(database)
      .withToken(token)
      .withConfirmedReads(true)
      .onConnect((conn, identity, guestToken) => {
        conn.subscriptionBuilder()
          .onApplied(() => resolve({ conn, token: guestToken, identity: identity.toHexString() }))
          .onError(() => reject(new Error('The profile subscription failed.')))
          .subscribe(tables.myPlayer);
      })
      .onConnectError((_context, error) => reject(error))
      .build();
    connections.add(conn);
  });
}

function appearances(conn: DbConnection) {
  return [...conn.db.myPlayer.iter()].map((row) => JSON.parse(row.appearanceJson));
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

  const traveler = { ...defaultAppearance, outfitId: 'traveler', paletteId: 'sage' };
  const saveFirst = (appearanceJson: string) => first.conn.reducers.saveAppearance({ appearanceJson });
  await saveFirst(JSON.stringify(traveler));
  await vi.waitFor(() => expect(appearances(first.conn)).toEqual([traveler]));

  const onUpdate = vi.fn();
  first.conn.db.myPlayer.onUpdate(onUpdate);
  await saveFirst(JSON.stringify(Object.fromEntries(Object.entries(traveler).reverse())));
  expect(onUpdate).not.toHaveBeenCalled();
  expect(appearances(first.conn)).toEqual([traveler]);
  expect(appearances(second.conn)).toEqual([]);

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

  const privateQuery = await fetch(`${host}/v1/database/${database}/sql`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${second.token}`, 'Content-Type': 'text/plain' },
    body: 'SELECT * FROM player_profiles',
  });
  expect(privateQuery.ok).toBe(false);

  first.conn.disconnect();
  connections.delete(first.conn);
  const reconnected = await connect(first.token);
  expect(reconnected.identity).toBe(first.identity);
  expect(appearances(reconnected.conn)).toEqual([traveler]);

  await reconnected.conn.reducers.saveAppearance({ appearanceJson: JSON.stringify(defaultAppearance) });
  await vi.waitFor(() => expect(appearances(reconnected.conn)).toEqual([defaultAppearance]));
}, 15_000);
