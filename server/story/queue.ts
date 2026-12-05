import { Identity } from 'spacetimedb';
import { DbConnection, tables } from '../../src/module_bindings';
import type { StorySealGateway, StorySealJob } from './types';

export type StoryQueueConfig = {
  databaseUrl: string;
  database: string;
  token: string;
  identity: string;
  network: 'sepolia';
  parent: string;
};

export type StoryQueue = StorySealGateway & {
  ready(): boolean;
  jobs(): StorySealJob[];
  close(): void;
};

export function connectStoryQueue(config: StoryQueueConfig): Promise<StoryQueue> {
  return new Promise((resolve, reject) => {
    const expected = new Identity(config.identity);
    let connection: DbConnection | undefined;
    const timeout = setTimeout(() => failed('SpacetimeDB did not return the story queue in time.'), 12_000);

    function failed(message: string) {
      clearTimeout(timeout);
      connection?.disconnect();
      reject(new Error(message));
    }

    connection = DbConnection.builder().withUri(config.databaseUrl).withDatabaseName(config.database)
      .withToken(config.token).withConfirmedReads(true)
      .onConnect((conn, identity) => {
        if (!identity.isEqual(expected)) { failed('The story worker token belongs to a different identity.'); return; }
        conn.subscriptionBuilder().onError(() => failed('SpacetimeDB rejected the story queue subscription.'))
          .onApplied(() => {
            const policy = conn.db.storyCertificatePolicy.iter().next().value;
            if (policy?.network !== config.network || policy.parent !== config.parent) {
              failed('The story database certificate policy differs from the issuer configuration.');
              return;
            }
            clearTimeout(timeout);
            resolve({
              ready: () => conn.isActive,
              close: () => conn.disconnect(),
              jobs: () => [...conn.db.storyIdentityJobs.iter()].flatMap((row) => {
                const { status, network } = row;
                if (network !== 'sepolia' || (status !== 'pending' && status !== 'submitted')) return [];
                return [{ ...row, status, network }];
              }),
              submitted: (operationId, txHash) => conn.reducers.markStoryIdentitySubmitted({ operationId, txHash }),
              verified: (operationId, txHash) => conn.reducers.confirmStoryIdentity({ operationId, txHash }),
              failed: (operationId, code) => conn.reducers.failStoryIdentity({ operationId, code }),
            });
          }).subscribe([tables.storyIdentityJobs, tables.storyCertificatePolicy]);
      })
      .onConnectError(() => failed('The story worker could not connect to SpacetimeDB.'))
      .onDisconnect(() => { clearTimeout(timeout); reject(new Error('The story queue disconnected before loading.')); })
      .build();
  });
}
