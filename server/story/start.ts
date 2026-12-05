import { setTimeout as wait } from 'node:timers/promises';
import { workerConfig } from './config';
import { makeEnsDriver } from './ens';
import { issueStorySeal } from './issuer';
import { openStoryJournal } from './journal';
import { connectStoryQueue, type StoryQueue } from './queue';
import type { SealDriver } from './types';

await run(workerConfig(process.env));

async function run(settings: ReturnType<typeof workerConfig>) {
  const controller = new AbortController();
  const { signal } = controller;
  const stop = () => controller.abort();
  process.once('SIGINT', stop);
  process.once('SIGTERM', stop);
  const journal = openStoryJournal(settings.journalPath, settings.journalKey);
  let queue: StoryQueue | undefined;
  let driver: SealDriver | undefined;
  let consecutiveFailures = 0;
  console.log(`Story ENS worker started for ${settings.network}.`);
  try {
    while (!signal.aborted) {
      try {
        driver ??= await makeEnsDriver(settings.ens);
        if (!queue?.ready()) {
          queue?.close();
          queue = await connectStoryQueue(settings.queue);
          console.log('Sepolia seal issuer and SpacetimeDB queue are ready.');
        }
        if (!signal.aborted) await issueStorySeal(queue.jobs(), driver, queue, journal, settings.hourlyBudget);
        consecutiveFailures = 0;
      } catch {
        if (!consecutiveFailures) console.warn('Story seal issuance is waiting to retry. Check runtime health and the configured ENS issuer.');
        consecutiveFailures++;
      }
      const delay = Math.min(30_000, 5_000 * Math.max(1, consecutiveFailures));
      await wait(delay, undefined, { signal }).catch(() => {});
    }
  } finally {
    queue?.close();
    journal.close();
    process.off('SIGINT', stop);
    process.off('SIGTERM', stop);
  }
}
