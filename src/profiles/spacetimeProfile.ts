import { useEffect, useRef, useState } from 'react';
import { isAppearance, type MukaebAppearance } from '../character/appearance';
import type { DbConnection } from '../module_bindings';
import { guestTokenKey, readGuestToken, saveGuestToken } from './guestToken';
import { isStoryStage, type StoryMilestone } from './storyProgress';
import type { Profile, ProfileState } from './types';

const storageWarning = 'Browser storage is unavailable. Your guest profile is available until you reload this page.';
const connectionError = 'Could not connect to SpacetimeDB. Start the local database and retry.';
const initialState: ProfileState = { appearance: null, story: null, ready: false, error: null, storageWarning: null };

function readStoryProfile(connection: DbConnection): Pick<ProfileState, 'appearance' | 'story'> {
  const row = connection.db.myStory.iter().next().value;
  if (!row) return { appearance: null, story: null };

  const appearance: unknown = JSON.parse(row.appearanceJson);
  if (!isAppearance(appearance) || (row.stage !== 'legacy' && !isStoryStage(row.stage))) throw new Error('Invalid stored profile.');
  return { appearance, story: row.stage };
}

export function useSpacetimeProfile(): Profile {
  const [state, setState] = useState(initialState);
  const [attempt, setAttempt] = useState(0);
  const usableConnection = useRef<DbConnection | null>(null);

  useEffect(() => {
    let stopped = false;
    let connection: DbConnection | undefined;
    let timeout: ReturnType<typeof setTimeout> | undefined;

    function fail(message: string) {
      if (stopped) return;
      clearTimeout(timeout);
      usableConnection.current = null;
      setState((current) => ({ ...current, ready: false, error: message }));
    }

    function stop() {
      stopped = true;
      clearTimeout(timeout);
      usableConnection.current = null;
      connection?.disconnect();
    }

    setState((current) => ({ ...current, ready: false, error: null }));

    async function connect() {
      const host = import.meta.env.VITE_SPACETIME_HOST?.trim();
      const database = import.meta.env.VITE_SPACETIME_DATABASE?.trim();
      if (!host || !database) {
        fail('Set the SpacetimeDB host and database name, then retry.');
        return;
      }

      const key = guestTokenKey(host, database);
      let token: string | undefined;
      try {
        token = readGuestToken(key);
      } catch {
        setState((current) => ({ ...current, storageWarning }));
      }

      const { DbConnection, tables } = await import('../module_bindings');
      if (stopped) return;

      function rememberToken(newToken: string) {
        let warning = null;
        try {
          saveGuestToken(key, newToken);
        } catch {
          warning = storageWarning;
        }
        setState((current) => ({ ...current, storageWarning: warning }));
      }

      timeout = setTimeout(() => fail('SpacetimeDB is taking too long to respond. Retry the connection.'), 10_000);
      connection = DbConnection.builder()
        .withUri(host)
        .withDatabaseName(database)
        .withToken(token)
        .withConfirmedReads(true)
        .withAutomaticReconnect({ maxDelayMs: 8_000 })
        .onConnect((conn, _identity, newToken) => {
          if (stopped) return;
          rememberToken(newToken);

          function sync() {
            if (stopped || usableConnection.current !== conn) return;
            try {
              const saved = readStoryProfile(conn);
              setState((current) => ({ ...current, ...saved, ready: true, error: null }));
            } catch {
              fail('Could not read your saved Mukaeb appearance from SpacetimeDB.');
            }
          }

          conn.db.myStory.onInsert(sync);
          conn.db.myStory.onUpdate(sync);
          conn.db.myStory.onDelete(sync);
          conn.subscriptionBuilder()
            .onApplied(() => {
              if (stopped) return;
              clearTimeout(timeout);
              usableConnection.current = conn;
              sync();
            })
            .onError(() => fail('Could not load your Mukaeb profile from SpacetimeDB. Retry the connection.'))
            .subscribe(tables.myStory);
        })
        .onAutomaticReconnect((_conn, _identity, newToken) => {
          if (!stopped) rememberToken(newToken);
        })
        .onConnectError((_context, _error, nextAttempt) => {
          fail(nextAttempt === undefined ? connectionError : 'SpacetimeDB is offline. Reconnecting…');
        })
        .onDisconnect((_context, _error, nextAttempt) => {
          fail(nextAttempt === undefined ? connectionError : 'Lost connection to SpacetimeDB. Reconnecting…');
        })
        .build();
    }

    void connect().catch(() => fail(connectionError));
    return stop;
  }, [attempt]);

  async function save(appearance: MukaebAppearance) {
    if (!isAppearance(appearance)) throw new Error('This Mukaeb appearance is invalid.');
    const connection = usableConnection.current;
    if (!connection) throw new Error('Connect to SpacetimeDB before saving your Mukaeb.');

    try {
      await connection.reducers.saveAppearance({ appearanceJson: JSON.stringify(appearance) });
    } catch {
      throw new Error('SpacetimeDB could not confirm the save. Try saving your Mukaeb again.');
    }
  }

  async function advanceStory(milestone: StoryMilestone) {
    const connection = usableConnection.current;
    if (!connection) throw new Error('Reconnect to save your story progress.');
    try {
      if (milestone === 'childhood') await connection.reducers.finishOpening({});
      else await connection.reducers.finishChildhood({});
    } catch {
      throw new Error('SpacetimeDB could not save this story checkpoint.');
    }
  }

  function retry() {
    usableConnection.current = null;
    setAttempt((current) => current + 1);
  }

  return { ...state, mode: 'spacetime', save, advanceStory, retry };
}
