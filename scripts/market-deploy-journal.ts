import { mkdir, open, readFile, rename, unlink, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import type { Address } from 'viem';
import type { Receipt } from '../src/integrations/contracts';
import type { ProviderContext } from '../server/integrations/provider';

type Progress = NonNullable<ReturnType<ProviderContext['stepState']>>;
type Journal = { chainId: number; owner: Address; inputs: string; steps: Record<string, Progress> };

export async function writeMarketJson(path: string, value: unknown) {
  await mkdir(dirname(path), { recursive: true });
  const temporary = `${path}.tmp-${process.pid}`;
  await writeFile(temporary, JSON.stringify(value, null, 2) + '\n', { flush: true });
  await rename(temporary, path);
}

export async function openDeploymentJournal(path: string, identity: Omit<Journal, 'steps'>) {
  await mkdir(dirname(path), { recursive: true });
  const lockPath = `${path}.lock`;
  const handle = await open(lockPath, 'wx').catch(() => {
    throw new Error(`Deployment journal is locked. If its process ended, inspect and remove only ${lockPath} before reconciling.`);
  });
  const close = async () => { await handle.close(); await unlink(lockPath); };
  try {
    await handle.writeFile(String(process.pid), 'utf8');
    let journal: Journal;
    try { journal = JSON.parse(await readFile(path, 'utf8')) as Journal; }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
      journal = { ...identity, steps: {} };
    }
    if (journal.chainId !== identity.chainId || journal.owner !== identity.owner || journal.inputs !== identity.inputs) {
      throw new Error('The existing deployment journal belongs to different market inputs.');
    }
    const persist = () => writeMarketJson(path, journal);
    const context: ProviderContext = {
      previous: () => undefined,
      recommend: async () => ({}),
      stepState: (name) => journal.steps[name],
      reconcileStep: (name, receipt) => { journal.steps[name] = { inflight: false, receipt }; },
      async step(name, run) {
        if (journal.steps[name]?.receipt) return journal.steps[name].receipt as Receipt;
        if (journal.steps[name]?.inflight) throw new Error(`Reconcile ${name} by its recorded hash.`);
        journal.steps[name] = { inflight: true };
        await persist();
        const receipt = await run();
        journal.steps[name] = { inflight: false, receipt };
        await persist();
        return receipt;
      },
    };
    const confirmed = () => Object.fromEntries(Object.entries(journal.steps)
      .filter(([, step]) => !step.inflight && step.receipt?.kind === 'transaction')
      .map(([key, step]) => [key, step.receipt!.reference]));
    return { context, close, persist, confirmed };
  } catch (error) { await close(); throw error; }
}
