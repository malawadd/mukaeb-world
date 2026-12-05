import { getAddress, parseGwei, type Hex } from 'viem';
import { normalize } from 'viem/ens';
import type { makeEnsDriver } from './ens';
import type { StoryQueueConfig } from './queue';

type WorkerConfig = {
  network: 'sepolia';
  hourlyBudget: number;
  queue: StoryQueueConfig;
  ens: Parameters<typeof makeEnsDriver>[0];
  journalPath: string;
  journalKey: Buffer;
};

function required(environment: NodeJS.ProcessEnv, key: string) {
  const value = environment[key]?.trim();
  if (!value) throw new Error(`Set ${key} for the story ENS worker.`);
  return value;
}

function rpcEndpoint(raw: string) {
  const url = new URL(raw);
  const local = url.hostname === '127.0.0.1' || url.hostname === 'localhost';
  if (url.protocol !== 'https:' && !(local && url.protocol === 'http:')) throw new Error('Set an HTTPS story ENS RPC endpoint.');
  return url.href;
}

export function workerConfig(environment: NodeJS.ProcessEnv): WorkerConfig {
  const network = environment.STORY_ENS_NETWORK;
  if (network !== 'sepolia') throw new Error('The story ENS worker requires STORY_ENS_NETWORK=sepolia.');

  const parent = normalize(required(environment, 'STORY_ENS_PARENT'));
  if (!parent.endsWith('.eth') || parent === 'eth') throw new Error('Set a controlled ENS parent under .eth.');
  const signer = required(environment, 'STORY_ENS_SIGNER_KEY');
  const journalKey = required(environment, 'STORY_ENS_JOURNAL_KEY');
  const identity = required(environment, 'STORY_DB_WORKER_IDENTITY');
  if (!/^0x[0-9a-f]{64}$/i.test(signer)) throw new Error('STORY_ENS_SIGNER_KEY must be a hex private key.');
  if (!/^[0-9a-f]{64}$/i.test(journalKey)) throw new Error('STORY_ENS_JOURNAL_KEY must contain 32 hex bytes.');
  if (signer.slice(2).toLowerCase() === journalKey.toLowerCase()) throw new Error('The ENS signer and journal need separate keys.');
  if (!/^(?:0x)?[0-9a-f]{64}$/i.test(identity)) throw new Error('STORY_DB_WORKER_IDENTITY must be a SpacetimeDB identity.');

  const hourlyBudget = Number(environment.STORY_ENS_HOURLY_LIMIT ?? '12');
  if (!Number.isInteger(hourlyBudget) || hourlyBudget < 1 || hourlyBudget > 240) throw new Error('Choose a story ENS hourly limit from 1–240.');
  const feeGwei = environment.STORY_ENS_FEE_CAP_GWEI ?? '25';
  if (!/^[0-9]+(?:\.[0-9]{1,9})?$/.test(feeGwei) || Number(feeGwei) <= 0 || Number(feeGwei) > 250) {
    throw new Error('Choose a story ENS fee cap up to 250 gwei.');
  }

  const queue: StoryQueueConfig = {
    databaseUrl: required(environment, 'STORY_DB_URL'), database: required(environment, 'STORY_DB_NAME'),
    token: required(environment, 'STORY_DB_WORKER_TOKEN'), identity, network, parent,
  };
  const ens: Parameters<typeof makeEnsDriver>[0] = {
    network, parent, signer: signer as Hex, resolver: getAddress(required(environment, 'STORY_ENS_RESOLVER')),
    rpcUrl: rpcEndpoint(required(environment, 'STORY_ENS_RPC_URL')), maxFeePerGas: parseGwei(feeGwei),
  };
  return { network, hourlyBudget, queue, ens, journalPath: environment.STORY_ENS_JOURNAL_PATH || '.story-worker/journal.sqlite',
    journalKey: Buffer.from(journalKey, 'hex') };
}
