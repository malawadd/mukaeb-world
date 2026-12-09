import { useCallback, useEffect, useRef, useState } from 'react';
import { isAppearance, type MukaebAppearance } from '../character/appearance';
import type { DbConnection } from '../module_bindings';
import type { StoryCertificateInput, StoryCheckpoint, StorySlotId } from '../story/model';
import { guestTokenKey, readGuestToken, saveGuestToken } from './guestToken';
import { liveSealPreview } from '../story/runtime';
import { emptySealPreview, readSpacetimeSealPreview } from './spacetimeSealPreview';
import { readSpacetimeStorySlots } from './spacetimeStorySlots';
import { isStoryStage, type StoryMilestone } from './storyProgress';
import type { Profile, ProfileState } from './types';

const storageWarning = 'Browser storage is unavailable. Your guest profile is available until you reload this page.';
const publicStoryOrigin = import.meta.env.VITE_SPACETIME_PUBLIC_ORIGIN?.trim();
const usePublicEndpoint = !import.meta.env.DEV && !!publicStoryOrigin && window.location.origin === publicStoryOrigin;
const connectionError = usePublicEndpoint ? 'Could not connect to the game server. Try again in a moment.'
  : 'Could not connect to SpacetimeDB. Start the local database and retry.';
const initialState: ProfileState & Pick<Profile, 'storySlots' | 'certificatePolicy'> & { previewState: typeof emptySealPreview } = {
  appearance: null, story: null, ready: false, error: null, storageWarning: null, storySlots: [], certificatePolicy: null,
  previewState: emptySealPreview,
};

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

    function sync(conn: DbConnection) {
      if (stopped || usableConnection.current !== conn) return;
      try {
        const previewState = liveSealPreview ? readSpacetimeSealPreview(conn) : emptySealPreview;
        const saved = { ...readStoryProfile(conn), ...readSpacetimeStorySlots(conn), previewState };
        setState((current) => ({ ...current, ...saved, ready: true, error: null }));
      } catch {
        fail('Could not read your saved Mukaeb profile from SpacetimeDB.');
      }
    }

    setState((current) => ({ ...current, ready: false, error: null }));

    async function connect() {
      const localHost = import.meta.env.VITE_SPACETIME_HOST?.trim();
      const host = usePublicEndpoint ? window.location.origin : localHost;
      const database = import.meta.env.VITE_SPACETIME_DATABASE?.trim();
      if (!host || !database) {
        fail('Set the SpacetimeDB host and database name, then retry.');
        return;
      }

      const key = guestTokenKey(host, database);
      let token: string | undefined;
      try {
        token = readGuestToken(key);
        if (!token && usePublicEndpoint && localHost && localHost !== host) {
          token = readGuestToken(guestTokenKey(localHost, database));
        }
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

          const refresh = () => sync(conn);
          conn.db.myStory.onInsert(refresh);
          conn.db.myStory.onUpdate(refresh);
          conn.db.myStory.onDelete(refresh);
          conn.db.myStorySlots.onInsert(refresh);
          conn.db.myStorySlots.onUpdate(refresh);
          conn.db.myStorySlots.onDelete(refresh);
          conn.db.storyCertificatePolicy.onInsert(refresh);
          conn.db.storyCertificatePolicy.onUpdate(refresh);
          conn.db.storyCertificatePolicy.onDelete(refresh);
          if (liveSealPreview) {
            conn.db.mySealPreviewCharacters.onInsert(refresh);
            conn.db.mySealPreviewCharacters.onUpdate(refresh);
            conn.db.mySealPreviewCharacters.onDelete(refresh);
            conn.db.sealPreviewEnabled.onInsert(refresh);
            conn.db.sealPreviewEnabled.onUpdate(refresh);
            conn.db.sealPreviewEnabled.onDelete(refresh);
          }
          conn.subscriptionBuilder()
            .onApplied(() => {
              if (stopped) return;
              clearTimeout(timeout);
              usableConnection.current = conn;
              sync(conn);
            })
            .onError(() => fail('Could not load your Mukaeb profile from SpacetimeDB. Retry the connection.'))
            .subscribe([tables.myStory, tables.myStorySlots, tables.storyCertificatePolicy,
              ...(liveSealPreview ? [tables.mySealPreviewCharacters, tables.sealPreviewEnabled] : [])]);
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

  const storyConnection = useCallback(() => {
    if (!usableConnection.current) throw new Error('Reconnect to SpacetimeDB to save your story.');
    return usableConnection.current;
  }, []);

  const prepareSlots = useCallback(async () => {
    await storyConnection().reducers.prepareStorySlots({});
  }, [storyConnection]);

  async function saveSlot(slot: StorySlotId, appearance: MukaebAppearance) {
    await storyConnection().reducers.saveStoryAppearance({ slot, appearanceJson: JSON.stringify(appearance) });
  }

  async function advanceSlot(slot: StorySlotId, target: StoryCheckpoint) {
    await storyConnection().reducers.advanceStorySlot({ slot, targetStage: target });
  }

  async function signCertificate(slot: StorySlotId, input: StoryCertificateInput) {
    await storyConnection().reducers.signStoryCertificate({ slot, ...input });
  }

  const { previewState, ...profile } = state;
  const sealPreview: Profile['sealPreview'] = liveSealPreview ? {
    ...previewState,
    async create(requestId, appearance, input) {
      await storyConnection().reducers.createSealPreviewCharacter({ requestId, appearanceJson: JSON.stringify(appearance), ...input });
    },
    async rename(id, requestId, { label, termsVersion, termsDigest }) {
      await storyConnection().reducers.renameSealPreviewCharacter({ id, requestId, label, termsVersion, termsDigest });
    },
  } : undefined;
  return { ...profile, mode: 'spacetime', save, advanceStory, retry, prepareSlots, saveSlot, advanceSlot, signCertificate, sealPreview };
}
